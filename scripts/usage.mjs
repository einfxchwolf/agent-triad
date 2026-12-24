#!/usr/bin/env node
// Token report from Claude Code's local session transcripts. Reports only what was recorded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function projectDir(cwd = process.cwd(), configDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')) {
  return path.join(configDir, 'projects', path.resolve(cwd).replace(/[^a-zA-Z0-9]/g, '-'));
}

/** One usage record per API message: transcripts repeat a message once per content block. */
export function readUsage(file, agent, into = new Map()) {
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!raw.includes('"usage"')) continue;
    let entry;
    try { entry = JSON.parse(raw); } catch { continue; }
    const m = entry.type === 'assistant' && entry.message;
    if (!m?.usage || !m.id || !m.model || m.model === '<synthetic>') continue;
    into.set(m.id, { agent, model: m.model, usage: m.usage });
  }
  return into;
}

export function collectSession(dir, id) {
  const records = readUsage(path.join(dir, `${id}.jsonl`), 'main');
  const invocations = {};
  const walk = (folder) => {
    let items;
    try { items = fs.readdirSync(folder, { withFileTypes: true }); } catch { return; }
    for (const item of items) {
      const full = path.join(folder, item.name);
      if (item.isDirectory()) walk(full);
      else if (/^agent-.*\.jsonl$/.test(item.name)) {
        let agent = 'subagent';
        try {
          agent = JSON.parse(fs.readFileSync(full.replace(/\.jsonl$/, '.meta.json'), 'utf8')).agentType || agent;
        } catch { /* no metadata */ }
        invocations[agent] = (invocations[agent] || 0) + 1;
        readUsage(full, agent, records);
      }
    }
  };
  walk(path.join(dir, id, 'subagents'));
  return { records, invocations };
}

export function listSessions(dir) {
  try {
    return fs.readdirSync(dir)
      .filter((f) => f.endsWith('.jsonl'))
      .map((f) => ({ id: f.slice(0, -6), mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
  } catch { return []; }
}

/** Transcripts are keyed by the start folder, so also try the parents of the current one. */
export function findSessions(cwd, configDir) {
  for (let at = path.resolve(cwd); ; at = path.dirname(at)) {
    const dir = projectDir(at, configDir);
    const sessions = listSessions(dir);
    if (sessions.length) return { dir, sessions };
    if (path.dirname(at) === at) return { dir: projectDir(cwd, configDir), sessions: [] };
  }
}

const FIELDS = [
  ['input', 'input_tokens'], ['output', 'output_tokens'],
  ['cacheRead', 'cache_read_input_tokens'], ['cacheWrite', 'cache_creation_input_tokens'],
];

export function summarize(records, key) {
  const rows = new Map();
  for (const r of records) {
    const name = r[key];
    const row = rows.get(name) ?? { [key]: name, requests: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    row.requests += 1;
    for (const [col, field] of FIELDS) row[col] += r.usage[field] || 0;
    rows.set(name, row);
  }
  return [...rows.values()].sort((a, b) => b.output - a.output);
}

function table(rows) {
  const cols = Object.keys(rows[0]);
  const width = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
  const fmt = (vals) => vals.map((v, i) => (i ? String(v).padStart(width[i]) : String(v).padEnd(width[i]))).join('  ');
  return [fmt(cols), ...rows.map((r) => fmt(cols.map((c) => r[c])))].join('\n');
}

export function report({ cwd = process.cwd(), configDir, session, all = false, json = false } = {}) {
  const { dir, sessions } = findSessions(cwd, configDir);
  if (!sessions.length) return `No session transcripts found in ${dir}. Run this from the folder Claude Code was started in.`;
  const chosen = all ? sessions : [session ? sessions.find((s) => s.id === session) : sessions[0]];
  if (!chosen[0]) return `No session "${session}" in ${dir}`;
  const records = [];
  const invocations = {};
  for (const s of chosen) {
    const found = collectSession(dir, s.id);
    records.push(...found.records.values());
    for (const [k, v] of Object.entries(found.invocations)) invocations[k] = (invocations[k] || 0) + v;
  }
  if (!records.length) return 'No usage has been recorded yet.';
  const data = {
    sessions: chosen.length, byModel: summarize(records, 'model'),
    byAgent: summarize(records, 'agent'), agentInvocations: invocations,
  };
  if (json) return JSON.stringify(data);
  const agents = Object.entries(invocations).map(([k, v]) => `${k} x${v}`).join(', ') || 'none';
  return [
    `Sessions: ${data.sessions}${all ? '' : ` (${chosen[0].id})`}`, '', table(data.byModel), '', table(data.byAgent), '',
    `Agent invocations: ${agents}`,
    'Token counts come from local transcripts. Costs are not estimated; use /usage or /cost for billing figures.',
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--session');
  console.log(report({
    cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
    all: args.includes('--all'), json: args.includes('--json'),
    session: at >= 0 ? args[at + 1] : undefined,
  }));
}
