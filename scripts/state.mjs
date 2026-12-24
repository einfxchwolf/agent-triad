#!/usr/bin/env node
// Project memory, task list and configuration. See `state.mjs help`.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { STATE_DIR, DEFAULTS, findRoot, readJson, writeAtomic, withLock, loadConfig } from './lib/core.mjs';

export const SECTIONS = ['architecture', 'decisions', 'status', 'conventions', 'config', 'bugs', 'minecraft'];
export const STATUSES = ['pending', 'planning', 'in_progress', 'waiting', 'reviewing', 'completed', 'failed'];
const AGENTS = ['main', 'worker', 'developer', 'specialist', 'reviewer'];
const PRIORITIES = ['high', 'medium', 'low'];
const ENTRY_RE = /^- \*\*(.+?)\*\*: (.*)$/;
const MAX_VALUE = 400;

const HELP = `Usage: state.mjs <command>
  init                                   create .claudeflow/ with default config
  config                                 print the effective configuration
  memory index                           entry counts and keys per section
  memory show [section...]               print entries
  memory set <section> <key> <text>      add or update one entry
  memory remove <section> <key>
  task add --title T [--agent A] [--priority P] [--deps 1,2] [--output O] [--check C]
  task set <id> <status> [--note N]
  task list [--all]                      open tasks (--all includes completed)
  task ready                             pending tasks whose dependencies are completed
Sections: ${SECTIONS.join(', ')}
Statuses: ${STATUSES.join(', ')}`;

const fail = (msg) => { throw new Error(msg); };

const HEADER = ['# ClaudeFlow project memory', 'Project files are the source of truth; fix entries that disagree with them.'];

export function parseMemory(text) {
  const memory = new Map(SECTIONS.map((s) => [s, new Map()]));
  let section = null;
  // Text before the first section (other than our generated header) is kept under ''.
  const preamble = [];
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^## (.+?)\s*$/);
    if (heading) {
      section = heading[1].toLowerCase();
      if (!memory.has(section)) memory.set(section, new Map());
      continue;
    }
    if (section === null) {
      if (line.trim() && !HEADER.includes(line)) preamble.push(line);
      continue;
    }
    const entry = line.match(ENTRY_RE);
    if (entry) memory.get(section).set(entry[1], entry[2]);
    else if (line.trim()) {
      // Keep hand-written lines untouched.
      memory.get(section).set(Symbol('raw'), line);
    }
  }
  if (preamble.length) memory.set('', new Map(preamble.map((l) => [Symbol('raw'), l])));
  return memory;
}

export function renderMemory(memory) {
  const out = [...HEADER.slice(0, 1), '', ...HEADER.slice(1)];
  for (const value of memory.get('')?.values() ?? []) out.push('', value);
  for (const [section, entries] of memory) {
    if (!section || !entries.size) continue;
    out.push('', `## ${section}`);
    for (const [key, value] of entries) out.push(typeof key === 'symbol' ? value : `- **${key}**: ${value}`);
  }
  return out.join('\n') + '\n';
}

const count = (memory) => [...memory.values()]
  .reduce((n, m) => n + [...m.keys()].filter((k) => typeof k === 'string').length, 0);

function memoryCommand(root, [action, ...args], config) {
  const dir = path.join(root, STATE_DIR);
  const file = path.join(dir, 'memory.md');
  const read = () => parseMemory(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  const section = (name) => (SECTIONS.includes(name) ? name : fail(`Unknown section "${name}". Use: ${SECTIONS.join(', ')}`));

  if (action === 'index' || action === undefined) {
    const lines = [...read()]
      .map(([name, m]) => [name, [...m.keys()].filter((k) => typeof k === 'string')])
      .filter(([, keys]) => keys.length)
      .map(([name, keys]) => `${name} (${keys.length}): ${keys.join(', ')}`);
    return lines.join('\n') || 'Memory is empty.';
  }
  if (action === 'show') {
    const memory = read();
    const wanted = args.length ? args.map(section) : [...memory.keys()];
    const picked = new Map(wanted.map((s) => [s, memory.get(s)]));
    return [...picked.values()].some((m) => m.size) ? renderMemory(picked).trimEnd() : 'No entries.';
  }
  if (!config.memory.enabled) fail('Project memory is disabled in .claudeflow/config.json');
  if (action === 'set') {
    const [name, key, ...rest] = args;
    const value = rest.join(' ').replace(/\s+/g, ' ').trim();
    if (!key || !value) fail('Usage: memory set <section> <key> <text>');
    if (/[*\r\n]/.test(key)) fail('Keys must not contain "*" or line breaks');
    if (value.length > MAX_VALUE) fail(`Entry is ${value.length} characters; keep it under ${MAX_VALUE}.`);
    section(name);
    return withLock(dir, () => {
      const memory = read();
      const existed = memory.get(name).has(key);
      if (!existed && count(memory) >= config.memory.maxEntries) {
        fail(`Memory is full (${config.memory.maxEntries} entries). Remove stale entries first.`);
      }
      memory.get(name).set(key, value);
      writeAtomic(file, renderMemory(memory));
      return `${existed ? 'Updated' : 'Added'} ${name}/${key}`;
    });
  }
  if (action === 'remove') {
    const [name, key] = args;
    section(name);
    return withLock(dir, () => {
      const memory = read();
      if (!memory.get(name).delete(key)) fail(`No entry ${name}/${key}`);
      writeAtomic(file, renderMemory(memory));
      return `Removed ${name}/${key}`;
    });
  }
  return fail(`Unknown memory action "${action}"`);
}

function parseFlags(args) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) rest.push(args[i]);
    else if (args[i] === '--all') flags.all = true;
    else {
      const value = args[++i];
      if (value === undefined) fail(`Missing value for ${args[i - 1]}`);
      flags[args[i - 1].slice(2)] = value;
    }
  }
  return { flags, rest };
}

const line = (t) => `#${t.id} [${t.status}] ${t.priority} ${t.agent}: ${t.title}`
  + (t.deps.length ? ` (after ${t.deps.map((d) => `#${d}`).join(', ')})` : '')
  + (t.output ? ` | output: ${t.output}` : '')
  + (t.check ? ` | check: ${t.check}` : '')
  + (t.note ? ` | note: ${t.note}` : '')
  + (t.failures ? ` | failures: ${t.failures}` : '');

export function readyTasks(tasks) {
  const done = new Set(tasks.filter((t) => t.status === 'completed').map((t) => t.id));
  return tasks.filter((t) => t.status === 'pending' && t.deps.every((d) => done.has(d)));
}

function taskCommand(root, [action, ...args], config) {
  const dir = path.join(root, STATE_DIR);
  const file = path.join(dir, 'tasks.json');
  const read = () => readJson(file, { nextId: 1, tasks: [] });
  const save = (data) => writeAtomic(file, JSON.stringify(data, null, 2) + '\n');
  const { flags, rest } = parseFlags(args);
  const oneOf = (value, list, what) => (list.includes(value) ? value : fail(`Unknown ${what} "${value}". Use: ${list.join(', ')}`));

  if (action === 'add') {
    if (!flags.title) fail('Usage: task add --title T [--agent A] [--priority P] [--deps 1,2] [--output O] [--check C]');
    const agent = oneOf(flags.agent ?? 'main', AGENTS, 'agent');
    const priority = oneOf(flags.priority ?? 'medium', PRIORITIES, 'priority');
    return withLock(dir, () => {
      const data = read();
      const deps = (flags.deps ?? '').split(',').filter(Boolean).map((d) => Number(d.trim().replace('#', '')));
      for (const d of deps) if (!data.tasks.some((t) => t.id === d)) fail(`Unknown dependency #${d}`);
      const task = {
        id: data.nextId++, title: flags.title, agent, priority, deps,
        status: 'pending', output: flags.output ?? '', check: flags.check ?? '', note: '', failures: 0,
      };
      data.tasks.push(task);
      save(data);
      return line(task);
    });
  }
  if (action === 'set') {
    const id = Number(String(rest[0]).replace('#', ''));
    const status = oneOf(rest[1], STATUSES, 'status');
    return withLock(dir, () => {
      const data = read();
      const task = data.tasks.find((t) => t.id === id) ?? fail(`No task #${rest[0]}`);
      task.status = status;
      if (flags.note !== undefined) task.note = flags.note;
      if (status === 'failed') task.failures += 1;
      save(data);
      const exhausted = status === 'failed' && task.failures > config.maxRetries;
      return line(task) + (exhausted ? `\nRetry limit (${config.maxRetries}) exceeded: stop retrying and report to the user.` : '');
    });
  }
  if (action === 'list' || action === undefined) {
    const tasks = read().tasks.filter((t) => flags.all || t.status !== 'completed');
    return tasks.map(line).join('\n') || 'No open tasks.';
  }
  if (action === 'ready') {
    const order = (t) => PRIORITIES.indexOf(t.priority);
    const ready = readyTasks(read().tasks).sort((a, b) => order(a) - order(b) || a.id - b.id);
    if (!ready.length) return 'No tasks are ready.';
    return ready.slice(0, config.maxParallel).map(line).join('\n')
      + (ready.length > config.maxParallel ? `\n(${ready.length - config.maxParallel} more wait: maxParallel is ${config.maxParallel})` : '');
  }
  return fail(`Unknown task action "${action}"`);
}

export function run(argv, root = findRoot()) {
  const [command, ...args] = argv;
  const { config, warnings } = loadConfig(root);
  const note = warnings.length ? `\nConfig warnings: ${warnings.join('; ')}` : '';
  switch (command) {
    case 'init': {
      const file = path.join(root, STATE_DIR, 'config.json');
      if (fs.existsSync(file)) return `Already initialised: ${file}${note}`;
      writeAtomic(file, JSON.stringify(DEFAULTS, null, 2) + '\n');
      const ignore = path.join(root, STATE_DIR, '.gitignore');
      if (!fs.existsSync(ignore)) writeAtomic(ignore, '.lock\n*.tmp\ntasks.json\n');
      return `Created ${file}`;
    }
    case 'config':
      return JSON.stringify(config) + note;
    case 'memory':
      return memoryCommand(root, args, config);
    case 'task':
      return taskCommand(root, args, config);
    case 'help':
    case undefined:
      return HELP;
    default:
      return fail(`Unknown command "${command}"\n${HELP}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
