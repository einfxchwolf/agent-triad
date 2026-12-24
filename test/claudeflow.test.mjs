import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEFAULTS, mergeConfig, loadConfig } from '../scripts/lib/core.mjs';
import { run, parseMemory, renderMemory } from '../scripts/state.mjs';
import { sessionStart, agentGuard } from '../scripts/hook.mjs';
import { report, projectDir } from '../scripts/usage.mjs';
import { inspect } from './live-check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const script = (name) => path.join(ROOT, 'scripts', name);
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

// A space in the path catches quoting mistakes, notably on Windows.
function project(t, config) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude flow '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, '.claudeflow'));
  if (config) fs.writeFileSync(path.join(dir, '.claudeflow', 'config.json'), JSON.stringify(config));
  return dir;
}

test('manifests parse and agree on the plugin name', () => {
  const plugin = JSON.parse(read('.claude-plugin', 'plugin.json'));
  const market = JSON.parse(read('.claude-plugin', 'marketplace.json'));
  assert.equal(plugin.name, 'claudeflow');
  assert.equal(market.plugins[0].name, plugin.name);
});

test('every configurable agent exists and its model matches the default', () => {
  const files = fs.readdirSync(path.join(ROOT, 'agents')).map((f) => f.replace(/\.md$/, '')).sort();
  assert.deepEqual(files, Object.keys(DEFAULTS.agents).sort());
  for (const [name, { model }] of Object.entries(DEFAULTS.agents)) {
    const front = read('agents', `${name}.md`).split('---')[1];
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'));
    assert.match(front, new RegExp(`^model: ${model}$`, 'm'));
    assert.doesNotMatch(front, /^tools:.*\bAgent\b/m, 'agents must not spawn agents');
  }
});

test('config merges, and rejects bad values without failing', () => {
  const { config, warnings } = mergeConfig({
    maxParallel: 99, quality: 'strict', agents: { worker: { model: 'gpt' } }, nonsense: 1, memory: null,
  });
  assert.equal(config.maxParallel, DEFAULTS.maxParallel);
  assert.equal(config.quality, 'strict');
  assert.equal(config.agents.worker.model, 'haiku');
  assert.equal(warnings.length, 4);
});

test('broken config.json falls back to defaults with a warning', (t) => {
  const dir = project(t);
  fs.writeFileSync(path.join(dir, '.claudeflow', 'config.json'), '{ nope');
  const { config, warnings } = loadConfig(dir);
  assert.equal(config.maxRetries, DEFAULTS.maxRetries);
  assert.equal(warnings.length, 1);
});

test('init does not overwrite an existing config', (t) => {
  const dir = project(t, { maxRetries: 4 });
  assert.match(run(['init'], dir), /Already initialised/);
  assert.equal(loadConfig(dir).config.maxRetries, 4);
});

test('memory updates in place, removes, and keeps hand-written lines', (t) => {
  const dir = project(t);
  assert.match(run(['memory', 'set', 'decisions', 'db', 'SQLite'], dir), /Added/);
  assert.match(run(['memory', 'set', 'decisions', 'db', 'Postgres'], dir), /Updated/);
  const shown = run(['memory', 'show'], dir);
  assert.equal(shown.match(/\*\*db\*\*/g).length, 1);
  assert.match(shown, /Postgres/);
  run(['memory', 'remove', 'decisions', 'db'], dir);
  assert.equal(run(['memory', 'show'], dir), 'No entries.');
  const manual = '## bugs\nfree text by a human\n';
  assert.match(renderMemory(parseMemory(manual)), /free text by a human/);
  const file = path.join(dir, '.claudeflow', 'memory.md');
  fs.writeFileSync(file, '# My notes\nintro by a human\n\n## bugs\nloose line\n');
  assert.match(run(['memory', 'show'], dir), /loose line/);
  run(['memory', 'set', 'status', 'a', 'x'], dir);
  run(['memory', 'set', 'status', 'b', 'y'], dir);
  const saved = fs.readFileSync(file, 'utf8');
  for (const text of [/# My notes/, /intro by a human/, /loose line/]) assert.match(saved, text);
  assert.equal(saved.match(/intro by a human/g).length, 1);
  assert.equal(saved.match(/# ClaudeFlow project memory/g).length, 1);
});

test('memory enforces limits', (t) => {
  const dir = project(t, { memory: { maxEntries: 1 } });
  run(['memory', 'set', 'status', 'a', 'x'], dir);
  assert.throws(() => run(['memory', 'set', 'status', 'b', 'y'], dir), /full/);
  assert.throws(() => run(['memory', 'set', 'status', 'a', 'z'.repeat(401)], dir), /under 400/);
  assert.throws(() => run(['memory', 'set', 'secrets', 'a', 'x'], dir), /Unknown section/);
});

test('tasks respect dependencies, parallel limit and retry limit', (t) => {
  const dir = project(t, { maxParallel: 1, maxRetries: 1 });
  run(['task', 'add', '--title', 'low', '--priority', 'low'], dir);
  run(['task', 'add', '--title', 'high', '--priority', 'high'], dir);
  run(['task', 'add', '--title', 'after', '--deps', '1,2'], dir);
  const ready = run(['task', 'ready'], dir);
  assert.match(ready.split('\n')[0], /high/);
  assert.match(ready, /1 more wait/);
  assert.doesNotMatch(ready, /after/);
  run(['task', 'set', '1', 'completed'], dir);
  run(['task', 'set', '2', 'completed'], dir);
  assert.match(run(['task', 'ready'], dir), /after/);
  assert.doesNotMatch(run(['task', 'set', '3', 'failed'], dir), /Retry limit/);
  assert.match(run(['task', 'set', '3', 'failed'], dir), /Retry limit/);
  assert.throws(() => run(['task', 'add', '--title', 'x', '--deps', '9'], dir), /Unknown dependency/);
});

test('concurrent writers lose no memory entries', async (t) => {
  const dir = project(t);
  const keys = Array.from({ length: 8 }, (_, i) => `k${i}`);
  await Promise.all(keys.map((key) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script('state.mjs'), 'memory', 'set', 'status', key, 'v'],
      { env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`))));
  })));
  assert.match(run(['memory', 'index'], dir), /status \(8\)/);
});

test('hooks stay silent without .claudeflow', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-none-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.equal(sessionStart(dir), null);
  assert.equal(agentGuard(dir, { subagent_type: 'claudeflow:worker' }), null);
});

test('agent guard denies disabled agents and applies configured models', (t) => {
  const dir = project(t, { agents: { specialist: { enabled: false }, worker: { model: 'sonnet' } } });
  const call = (input) => agentGuard(dir, input)?.hookSpecificOutput;
  assert.equal(call({ subagent_type: 'claudeflow:specialist' }).permissionDecision, 'deny');
  const changed = call({ subagent_type: 'claudeflow:worker', prompt: 'p', description: 'd' });
  assert.deepEqual(changed.updatedInput, { subagent_type: 'claudeflow:worker', prompt: 'p', description: 'd', model: 'sonnet' });
  assert.equal(changed.permissionDecision, undefined);
  assert.equal(call({ subagent_type: 'claudeflow:worker', model: 'haiku' }), undefined);
  assert.equal(call({ subagent_type: 'claudeflow:developer' }), undefined);
  assert.equal(call({ subagent_type: 'Explore' }), undefined);
});

test('hook runs as a process from a path with spaces', (t) => {
  const dir = project(t);
  const out = execFileSync(process.execPath, [script('hook.mjs'), 'session-start'], {
    input: JSON.stringify({ cwd: dir }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8',
  });
  assert.match(JSON.parse(out).hookSpecificOutput.additionalContext, /claudeflow:orchestrate/);
});

test('usage counts each message once and includes subagents', (t) => {
  const cwd = project(t);
  const configDir = path.join(cwd, 'cfg');
  const dir = projectDir(cwd, configDir);
  const subagents = path.join(dir, 's1', 'subagents');
  fs.mkdirSync(subagents, { recursive: true });
  const msg = (id, model, output) => JSON.stringify({
    type: 'assistant',
    message: { id, model, usage: { input_tokens: 1, output_tokens: output, cache_read_input_tokens: 10, cache_creation_input_tokens: 2 } },
  });
  // The same message is written once per content block.
  fs.writeFileSync(path.join(dir, 's1.jsonl'), [msg('a', 'm-main', 5), msg('a', 'm-main', 5), '{broken "usage"'].join('\n'));
  fs.writeFileSync(path.join(subagents, 'agent-1.jsonl'), msg('b', 'm-haiku', 7));
  fs.writeFileSync(path.join(subagents, 'agent-1.meta.json'), JSON.stringify({ agentType: 'claudeflow:worker' }));
  const data = JSON.parse(report({ cwd, configDir, json: true }));
  assert.deepEqual(data.agentInvocations, { 'claudeflow:worker': 1 });
  const main = data.byModel.find((r) => r.model === 'm-main');
  assert.deepEqual([main.requests, main.output, main.cacheRead], [1, 5, 10]);
  assert.equal(data.byAgent.find((r) => r.agent === 'claudeflow:worker').output, 7);
  assert.match(report({ cwd: path.join(cwd, 'sub'), configDir }), /claudeflow:worker x1/);
});

test('live check judges only the requested agent call', () => {
  const call = { type: 'assistant', message: { model: 'claude-sonnet', content: [{ type: 'tool_use', id: 't1', name: 'Agent', input: { subagent_type: 'claudeflow:worker' } }] } };
  const inside = (id, model) => ({ type: 'assistant', parent_tool_use_id: id, message: { model, content: [] } });
  const ran = inspect([call, inside('t1', 'claude-haiku'), inside('other', 'claude-opus')], 'worker');
  assert.deepEqual([ran.attempted, ran.models, ran.denied], [true, ['claude-haiku'], false]);
  const denial = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'claudeflow:worker is disabled in .claudeflow/config.json.' }] } };
  assert.equal(inspect([call, denial], 'worker').denied, true);
  assert.equal(inspect([call, denial], 'specialist').attempted, false);
});
