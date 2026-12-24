#!/usr/bin/env node
// Hook entry point. Silent unless the project has .claudeflow/. Never blocks a session on its own errors.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { STATE_DIR, DEFAULTS, findRoot, loadConfig } from './lib/core.mjs';
import { run } from './state.mjs';

const clip = (text, max) => (text.length > max ? `${text.slice(0, max)}...` : text);

export function sessionStart(root) {
  if (!fs.existsSync(path.join(root, STATE_DIR))) return null;
  const { config, warnings } = loadConfig(root);
  const parts = ['ClaudeFlow is set up here. For larger or multi-part work use the claudeflow:orchestrate skill.'];
  try {
    if (config.memory.enabled) parts.push(`Memory keys:\n${clip(run(['memory', 'index'], root), 800)}`);
    parts.push(`Open tasks:\n${clip(run(['task', 'list'], root), 800)}`);
  } catch (e) {
    parts.push(`ClaudeFlow state could not be read: ${e.message}`);
  }
  if (warnings.length) parts.push(`Config warnings: ${warnings.join('; ')}`);
  return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: parts.join('\n') } };
}

export function agentGuard(root, input = {}) {
  const name = /^claudeflow:(.+)$/.exec(input.subagent_type ?? '')?.[1];
  if (!name || !fs.existsSync(path.join(root, STATE_DIR))) return null;
  const agent = loadConfig(root).config.agents[name];
  if (!agent) return null;
  if (!agent.enabled) {
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse', permissionDecision: 'deny',
        permissionDecisionReason: `claudeflow:${name} is disabled in .claudeflow/config.json. Do the work yourself or use another enabled agent.`,
      },
    };
  }
  // A model named on the call is a deliberate override and wins over config.
  if (input.model || agent.model === DEFAULTS.agents[name].model) return null;
  // updatedInput replaces the whole input. No permissionDecision: this hook never grants permission.
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: { ...input, model: agent.model } } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  try {
    const payload = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
    const root = findRoot(process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd());
    const out = process.argv[2] === 'agent-guard' ? agentGuard(root, payload.tool_input) : sessionStart(root);
    if (out) console.log(JSON.stringify(out));
  } catch (e) {
    console.error(`ClaudeFlow hook: ${e.message}`);
  }
}
