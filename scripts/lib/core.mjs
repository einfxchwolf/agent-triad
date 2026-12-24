// Shared helpers for ClaudeFlow scripts. No dependencies.
import fs from 'node:fs';
import path from 'node:path';

export const STATE_DIR = '.claudeflow';

export const DEFAULTS = Object.freeze({
  agents: {
    worker: { enabled: true, model: 'haiku' },
    developer: { enabled: true, model: 'sonnet' },
    specialist: { enabled: true, model: 'opus' },
    reviewer: { enabled: true, model: 'opus' },
  },
  delegation: 'conservative',
  maxParallel: 3,
  maxRetries: 2,
  quality: 'standard',
  reportMaxLines: 30,
  memory: { enabled: true, maxEntries: 100 },
});

const ENUMS = {
  delegation: ['conservative', 'balanced'],
  quality: ['light', 'standard', 'strict'],
};
// The Agent tool's per-call `model` parameter accepts aliases only.
const MODELS = ['haiku', 'sonnet', 'opus', 'fable'];
const RANGES = { maxParallel: [1, 8], maxRetries: [0, 5], reportMaxLines: [5, 200] };

/** Nearest ancestor holding .claudeflow or .git, else the start directory. */
export function findRoot(start = process.env.CLAUDE_PROJECT_DIR || process.cwd()) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, STATE_DIR)) || fs.existsSync(path.join(dir, '.git'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start);
    dir = up;
  }
}

export function readJson(file, fallback) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}

/** Write via a temp file and rename, so readers never see half a file. */
export function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

/** Serialise writers across processes with an exclusive lock file. */
export function withLock(dir, fn, { timeoutMs = 5000, staleMs = 30000 } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const lock = path.join(dir, '.lock');
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      fs.closeSync(fs.openSync(lock, 'wx'));
      break;
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > staleMs) fs.rmSync(lock, { force: true });
      } catch { /* lock vanished: retry */ }
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${lock}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
  try {
    return fn();
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Merge user config over defaults. Invalid values are reported and ignored. */
export function mergeConfig(user, warnings = []) {
  const out = structuredClone(DEFAULTS);
  if (user === undefined) return { config: out, warnings };
  if (!isObject(user)) {
    warnings.push('config.json must contain a JSON object');
    return { config: out, warnings };
  }
  const walk = (target, source, prefix) => {
    for (const [key, value] of Object.entries(source)) {
      const name = prefix + key;
      if (!Object.hasOwn(target, key)) {
        warnings.push(`unknown key "${name}"`);
      } else if (isObject(target[key])) {
        if (isObject(value)) walk(target[key], value, `${name}.`);
        else warnings.push(`"${name}" must be an object`);
      } else if (valid(key, value, target[key])) {
        target[key] = value;
      } else {
        warnings.push(`invalid value for "${name}": ${JSON.stringify(value)}`);
      }
    }
  };
  walk(out, user, '');
  return { config: out, warnings };
}

function valid(key, value, current) {
  if (typeof value !== typeof current) return false;
  if (ENUMS[key]) return ENUMS[key].includes(value);
  if (key === 'model') return MODELS.includes(value);
  if (typeof value === 'number') {
    const [min, max] = RANGES[key] ?? [1, 10000];
    return Number.isInteger(value) && value >= min && value <= max;
  }
  return true;
}

export function loadConfig(root = findRoot()) {
  const file = path.join(root, STATE_DIR, 'config.json');
  try {
    return mergeConfig(readJson(file, undefined));
  } catch (e) {
    return mergeConfig(undefined, [`cannot read ${file}: ${e.message}`]);
  }
}
