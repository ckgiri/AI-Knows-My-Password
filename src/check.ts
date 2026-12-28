import { findKnownSecrets, findSecrets, isSensitiveName, wholeSecret } from './detect.js';
import { knownFile } from './files.js';
import { cutItems, readJson, type JsonList, type JsonString } from './json.js';
import type { CleanOptions, CleanResult, Finding, Fix, KnownFile, Secret } from './types.js';

interface Edit {
  start: number;
  end: number;
  text: string;
}

/** A finding, with what is needed to clean it. */
interface Hit {
  finding: Finding;
  at: number;
  secret: Secret;
  /** Set when a value of a JSON file holds the secret. */
  json?: JsonString;
  /** Set when a whole block has to go, such as one saved Codex rule. */
  block?: { start: number; end: number };
}

function lineFinder(text: string): (at: number) => number {
  let line = 1;
  let from = 0;
  return (at) => {
    if (at < from) [line, from] = [1, 0];
    for (let i = text.indexOf('\n', from); i >= 0 && i < at; i = text.indexOf('\n', i + 1)) {
      line++;
      from = i + 1;
    }
    return line;
  };
}

const ALLOW_LIST = /(?:^|\/)(?:permissions\/allow|tools\/allowed|allowedTools|terminalAllowlist)\/\d+$/;

function jsonHits(
  text: string,
  file: KnownFile,
  strings: JsonString[],
): [Secret, number, Fix | undefined, JsonString][] {
  const hits: [Secret, number, Fix | undefined, JsonString][] = [];
  for (const s of strings) {
    const path = s.path.join('/');
    const inServer = s.path.includes('mcpServers');
    const allowed = ALLOW_LIST.test(path);
    // This file also holds the login and many numbers of the app. Only these parts come from the user.
    if (file.type === 'state' && !inServer && !allowed) continue;

    let secrets = findSecrets(s.value);
    const key = s.path.at(-1) ?? '';
    const before = s.list && s.index ? s.list.items[s.index - 1]?.value : undefined;
    const named = s.list ? /^--?[\w-]+$/.test(before ?? '') && isSensitiveName(before!) : isSensitiveName(key);
    if (!secrets.length && named) {
      const whole = wholeSecret(s.value);
      if (whole) secrets = [whole];
    }
    const fix = allowed ? 'remove' : inServer ? 'variable' : undefined;
    for (const secret of secrets) hits.push([secret, s.start, fix, s]);
  }
  return hits;
}

/** Finds the `prefix_rule(...)` calls in a Codex rules file. */
function ruleBlocks(text: string): { start: number; end: number; allow: boolean }[] {
  const blocks: { start: number; end: number; allow: boolean }[] = [];
  const token = /#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|prefix_rule\s*\(|[()]/g;
  let depth = 0;
  let start = -1;
  for (const m of text.matchAll(token)) {
    const t = m[0];
    if (t.endsWith('(')) {
      if (depth++ === 0) start = t.startsWith('prefix_rule') ? m.index : -1;
    } else if (t === ')' && depth > 0 && --depth === 0 && start >= 0) {
      let end = m.index + 1;
      const body = text.slice(start, end);
      if (text[end] === '\r') end++;
      if (text[end] === '\n') end++;
      blocks.push({ start, end, allow: !/decision\s*=\s*["'](?!allow["'])/.test(body) });
    }
  }
  return blocks;
}

/** Finds the `[[rule]]` blocks in a Gemini policy file. */
function policyBlocks(text: string): { start: number; end: number; allow: boolean }[] {
  const heads = [...text.matchAll(/^[ \t]*\[{1,2}[^\n]*\]{1,2}[ \t]*(?:#[^\n]*)?\r?$/gm)];
  return heads.flatMap((m, i) => {
    const start = m.index;
    const end = heads[i + 1]?.index ?? text.length;
    if (!/^\s*\[\[\s*rule\s*\]\]/.test(m[0])) return [];
    const body = text.slice(start, end);
    // Texts over several lines could hide the start of another block.
    const plain = !/"""|'''/.test(body);
    return [{ start, end, allow: plain && /^\s*decision\s*=\s*["']allow["']/m.test(body) }];
  });
}

/** Codex saves a command as a list: "--password", "secret". Joining the parts shows what belongs together. */
function listedSecrets(text: string): Secret[] {
  const found: Secret[] = [];
  const pair = /["'](--?[\w-]+)["']\s*,\s*(["'])([^"'\n]{4,})\2/dg;
  for (const m of text.matchAll(pair)) {
    const whole = isSensitiveName(m[1]!) ? wholeSecret(m[3]!) : undefined;
    const start = m.indices![3]![0];
    if (whole) found.push({ ...whole, start, end: start + m[3]!.length });
  }
  return found;
}

function findHits(text: string, file: KnownFile): Hit[] {
  const lineOf = lineFinder(text);
  const hit = (secret: Secret, at: number, fix: Fix | undefined, extra: Partial<Hit> = {}): Hit => ({
    finding: {
      tool: file.tool,
      type: file.type,
      id: secret.id,
      name: secret.name,
      masked: secret.masked,
      ...(secret.replaceAt ? { replaceAt: secret.replaceAt } : {}),
      line: lineOf(at),
      ...(fix ? { fix } : {}),
    },
    at,
    secret,
    ...extra,
  });

  if (file.type === 'chat') return findKnownSecrets(text).map((s) => hit(s, s.start, 'hide'));

  if (file.type === 'settings' || file.type === 'servers' || file.type === 'state') {
    let strings: JsonString[] | undefined;
    try {
      strings = readJson(text);
    } catch {
      // A broken file is still searched as plain text below, but never changed.
    }
    if (strings) return jsonHits(text, file, strings).map(([s, at, fix, json]) => hit(s, at, fix, { json }));
    return (file.type === 'state' ? findKnownSecrets(text) : findSecrets(text)).map((s) => hit(s, s.start, undefined));
  }

  const secrets = findSecrets(text);
  if (file.type === 'rules' || file.type === 'policy') {
    for (const s of listedSecrets(text)) {
      if (!secrets.some((k) => s.start < k.end && k.start < s.end)) secrets.push(s);
    }
    const blocks = file.type === 'rules' ? ruleBlocks(text) : policyBlocks(text);
    return secrets.map((s) => {
      const block = blocks.find((b) => b.allow && s.start >= b.start && s.end <= b.end);
      return hit(s, s.start, block ? 'remove' : undefined, block ? { block } : {});
    });
  }
  return secrets.map((s) => hit(s, s.start, undefined));
}

/**
 * Finds secrets in a file of an AI coding tool.
 *
 * `path` decides how the text is read. Files that belong to no known tool give an empty list.
 */
export function checkFile(path: string, text: string, file: KnownFile | undefined = knownFile(path)): Finding[] {
  return file ? findHits(text, file).map((h) => h.finding) : [];
}

const upper = (s: string): string =>
  s
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();

function variableName(json: JsonString, secret: string, used: Map<string, string>): string {
  const { path } = json;
  const server = path[path.lastIndexOf('mcpServers') + 1] ?? 'SERVER';
  const isEnv = path.at(-2) === 'env' && json.value === secret;
  let base = isEnv ? path.at(-1)! : `${upper(server)}_SECRET`;
  if (!/^[A-Za-z_]\w*$/.test(base)) base = `KEY_${upper(base)}`;
  // Two different secrets must not share one name.
  let name = base;
  for (let n = 2; used.has(name) && used.get(name) !== secret; n++) name = `${base}_${n}`;
  used.set(name, secret);
  return name;
}

/** Cleans a file. Only the parts chosen in `options` change, and the rest stays exactly as it was. */
export function cleanFile(
  path: string,
  text: string,
  options: CleanOptions,
  file: KnownFile | undefined = knownFile(path),
): CleanResult {
  const hits = file ? findHits(text, file) : [];
  const edits: Edit[] = [];
  const fixed: Finding[] = [];
  const lists = new Map<JsonList, Set<number>>();
  const values = new Map<JsonString, Secret[]>();
  const blocks = new Set<Hit['block']>();

  for (const h of hits) {
    const { fix } = h.finding;
    if (fix === 'remove' && options.commands) {
      if (h.json?.list) {
        const items = lists.get(h.json.list) ?? new Set<number>();
        lists.set(h.json.list, items.add(h.json.index!));
      } else blocks.add(h.block);
    } else if (fix === 'variable' && options.servers) {
      values.set(h.json!, [...(values.get(h.json!) ?? []), h.secret]);
    } else if (fix === 'hide' && options.chats) {
      edits.push({ start: h.secret.start, end: h.secret.end, text: '[removed]' });
    } else continue;
    fixed.push(h.finding);
  }

  for (const [list, items] of lists) for (const cut of cutItems(list, items)) edits.push({ ...cut, text: '' });
  for (const b of blocks) if (b) edits.push({ start: b.start, end: b.end, text: '' });

  const used = new Map<string, string>();
  for (const [json, secrets] of values) {
    let value = '';
    let at = 0;
    for (const s of secrets) {
      const name = variableName(json, json.value.slice(s.start, s.end), used);
      value += json.value.slice(at, s.start) + (file!.tool === 'Cursor' ? `\${env:${name}}` : `\${${name}}`);
      at = s.end;
    }
    edits.push({ start: json.start, end: json.end, text: JSON.stringify(value + json.value.slice(at)) });
  }

  edits.sort((a, b) => a.start - b.start);
  const parts: string[] = [];
  let at = 0;
  for (const e of edits) {
    parts.push(text.slice(at, e.start), e.text);
    at = e.end;
  }
  parts.push(text.slice(at));
  return { text: parts.join(''), fixed, variables: [...used.keys()] };
}
