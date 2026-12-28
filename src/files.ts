import type { FileType, KnownFile, Tool } from './types.js';

const known = (pattern: RegExp, tool: Tool, type: FileType): { pattern: RegExp; file: KnownFile } => ({
  pattern,
  file: { tool, type },
});

/** Which files belong to which tool. The first match counts. */
const FILES = [
  known(/(?:^|\/)\.claude\/settings[^/]*\.json$/, 'Claude Code', 'settings'),
  known(/(?:^|\/)\.mcp\.json$/, 'Claude Code', 'servers'),
  known(/(?:^|\/)\.claude\.json$/, 'Claude Code', 'state'),
  known(/(?:^|\/)\.claude\/(?:commands|agents|skills|rules|output-styles)\/.+\.md$/, 'Claude Code', 'instructions'),
  known(/(?:^|\/)CLAUDE(?:\.local)?\.md$/, 'Claude Code', 'instructions'),
  known(/(?:^|\/)\.claude\/projects\/.+\.(?:jsonl|txt|json)$/, 'Claude Code', 'chat'),
  known(/(?:^|\/)\.claude\/(?:history\.jsonl|paste-cache\/.+)$/, 'Claude Code', 'chat'),

  known(/(?:^|\/)\.codex\/(?:[^/]+\.)?config\.toml$/, 'Codex', 'toml'),
  known(/(?:^|\/)\.codex\/rules\/[^/]+\.rules$/, 'Codex', 'rules'),
  known(/(?:^|\/)\.codex\/(?:AGENTS\.md|(?:prompts|skills)\/.+\.md)$/, 'Codex', 'instructions'),
  known(/(?:^|\/)\.codex\/(?:history\.jsonl|(?:archived_)?sessions\/.+\.jsonl)$/, 'Codex', 'chat'),

  known(/(?:^|\/)\.cursor\/mcp\.json$/, 'Cursor', 'servers'),
  known(/(?:^|\/)\.cursor\/(?:cli|cli-config|permissions)\.json$/, 'Cursor', 'settings'),
  known(/(?:^|\/)(?:\.cursorrules|\.cursor\/(?:rules|commands)\/.+\.mdc?)$/, 'Cursor', 'instructions'),
  known(/(?:^|\/)\.cursor\/projects\/[^/]+\/agent-transcripts\/.+\.(?:jsonl|txt|json)$/, 'Cursor', 'chat'),

  known(/(?:^|\/)\.gemini\/settings\.json$/, 'Gemini', 'settings'),
  known(/(?:^|\/)\.gemini\/policies\/[^/]+\.toml$/, 'Gemini', 'policy'),
  known(/(?:^|\/)(?:GEMINI\.md|\.gemini\/commands\/.+\.toml)$/, 'Gemini', 'instructions'),
  known(/(?:^|\/)\.gemini\/tmp\/.+\/(?:chats\/.+\.jsonl?|logs\.json|shell_history)$/, 'Gemini', 'chat'),

  known(/(?:^|\/)AGENTS(?:\.override)?\.md$/, 'Several tools', 'instructions'),
];

/** Tells which AI coding tool a file belongs to, from its path. */
export function knownFile(path: string): KnownFile | undefined {
  const p = path.replaceAll('\\', '/');
  return FILES.find((f) => f.pattern.test(p))?.file;
}
