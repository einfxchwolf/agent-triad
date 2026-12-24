#!/usr/bin/env node
// End-to-end check against a signed-in Claude Code. Makes real (small) model calls.
// Usage: node test/live-check.mjs    (set CLAUDE_BIN if `claude` is not on PATH)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const plugin = fileURLToPath(new URL('..', import.meta.url));
const claude = process.env.CLAUDE_BIN || 'claude';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : ` - ${detail}`}`);
  if (!ok) failed++;
};

/** What the Agent calls of one stream-json session actually did. */
export function inspect(events, agent) {
  const content = (e) => (Array.isArray(e.message?.content) ? e.message.content : []);
  const calls = events.filter((e) => e.type === 'assistant' && !e.parent_tool_use_id).flatMap(content)
    .filter((c) => c.type === 'tool_use' && c.name === 'Agent' && c.input?.subagent_type === `claudeflow:${agent}`);
  const ids = new Set(calls.map((c) => c.id));
  return {
    attempted: calls.length > 0,
    // Only messages produced inside those calls: the session totals include background model use.
    models: [...new Set(events.filter((e) => e.type === 'assistant' && ids.has(e.parent_tool_use_id)).map((e) => e.message.model))],
    denied: events.filter((e) => e.type === 'user').flatMap(content)
      .some((c) => c.type === 'tool_result' && ids.has(c.tool_use_id)
        && JSON.stringify(c.content).includes('disabled in .claudeflow/config.json')),
    result: events.find((e) => e.type === 'result')?.result ?? '',
  };
}

function session(agent, config) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claudeflow-live-'));
  try {
    fs.mkdirSync(path.join(dir, '.claudeflow'));
    fs.writeFileSync(path.join(dir, '.claudeflow', 'config.json'), JSON.stringify(config));
    fs.writeFileSync(path.join(dir, 'config.js'), 'export const SECRET_WORD = "pineapple";\n');
    const prompt = `Use the claudeflow:${agent} agent (do not set a model) to find the value of SECRET_WORD in config.js. Reply with the value only.`;
    const run = spawnSync(claude, ['-p', '--plugin-dir', plugin, '--model', 'sonnet',
      '--output-format', 'stream-json', '--verbose', '--allowedTools', 'Agent,Read,Grep,Glob'],
    { cwd: dir, input: prompt, encoding: 'utf8', timeout: 240000, maxBuffer: 32 * 1024 * 1024 });
    if (run.error) throw new Error(`cannot run "${claude}": ${run.error.message}`);
    const events = run.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const result = events.find((e) => e.type === 'result');
    if (!result || result.is_error) throw new Error(result?.result || run.stderr || 'no result');
    return inspect(events, agent);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function ranOn(name, r, family) {
  check(name, r.models.some((m) => m.includes(family)),
    r.attempted ? `models inside the agent: ${r.models.join(', ') || 'none'}` : 'the agent was never called');
}

function main() {
  try {
    const worker = session('worker', {});
    check('worker agent answers', worker.attempted && /pineapple/i.test(worker.result), worker.result);
    ranOn('worker runs on Haiku', worker, 'haiku');

    ranOn('configured model override is applied', session('worker', { agents: { worker: { model: 'opus' } } }), 'opus');

    const off = session('worker', { agents: { worker: { enabled: false } } });
    if (!off.attempted) console.log('INCONCLUSIVE  disabled agent is denied - the model never tried to call it');
    else check('disabled agent is denied', off.denied && off.models.length === 0, `models: ${off.models.join(', ')}`);

    ranOn('specialist runs on Opus', session('specialist', {}), 'opus');
  } catch (e) {
    check('live session', false, e.message);
  }
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main();
