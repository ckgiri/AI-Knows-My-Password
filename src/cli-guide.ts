import { run, type Io } from './cli-run.js';
import type { Finding } from './types.js';

export interface GuideIo extends Io {
  /** Shows a question and waits for the answer. */
  ask: (question: string) => Promise<string>;
}

interface Row extends Finding {
  path: string;
  inGit?: boolean;
}

interface Result {
  checked: number;
  found: Row[];
  fixed: Row[];
  variables: string[];
  problems: string[];
}

const PLACES: Record<string, string> = {
  remove: 'saved command',
  hide: 'saved chat',
  variable: 'tool settings',
};

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Checks this computer and asks before every change. Made for people who do not use a command line. */
export async function guide(io: GuideIo): Promise<number> {
  const check = (...args: string[]): Result => {
    let out = '';
    let err = '';
    run(['--json', ...args], { ...io, out: (t) => (out += t), err: (t) => (err += t) });
    if (!out) throw new Error(err);
    return JSON.parse(out) as Result;
  };

  io.out('AI KNOWS MY PASSWORD\n');
  io.out('This looks for passwords and keys that Claude Code, Codex, Cursor and Gemini saved on this computer.');
  io.out('Nothing is sent over the internet. Nothing changes before you say yes.\n');
  io.out('Checking now. This can take a minute...\n');

  const { found, checked } = check();
  if (!found.length) {
    io.out(`Good news: no passwords or keys found in ${count(checked, 'file')}.`);
    return 0;
  }

  // The same key is often saved many times. People want to know which keys, so each one is listed once.
  const keys = new Map<string, Row[]>();
  for (const r of found) {
    const key = r.masked.includes('...') ? `${r.name} ${r.masked}` : `${r.name}\0${r.path}`;
    keys.set(key, [...(keys.get(key) ?? []), r]);
  }
  io.out(
    `Found ${keys.size === 1 ? '1 password or key' : `${keys.size} passwords or keys`}, saved in ${count(found.length, 'place')}:\n`,
  );
  let shown = 0;
  for (const rows of keys.values()) {
    if (++shown > 20) break;
    const r = rows[0]!;
    const place = PLACES[r.fix ?? ''] ?? 'file';
    const more = rows.length > 1 ? `, and ${count(rows.length - 1, 'more place')}` : '';
    io.out(`  ${shown}. ${r.name} ${r.masked}`.trimEnd());
    io.out(`     ${r.tool}, ${place}${more}`);
    io.out(`     ${r.path}, line ${r.line}`);
    if (rows.some((x) => x.inGit)) io.out('     WARNING: this file is part of a project that may be shared online.');
  }
  if (keys.size > 20) io.out(`  ... and ${keys.size - 20} more.`);

  io.out('\nSTEP 1: Change these passwords and keys\n');
  io.out('Somebody may already have seen them, so removing them here is not enough.');
  io.out('Made-up keys from tests look real too. You can leave those as they are.');
  const pages = new Map(found.filter((r) => r.replaceAt).map((r) => [r.name, r.replaceAt!]));
  for (const [name, url] of pages) io.out(`  ${name}: ${url}`);

  io.out('\nSTEP 2: Remove them from this computer\n');
  const steps = [
    {
      fix: 'remove',
      option: '--fix',
      question: (n: number) =>
        `Delete ${count(n, 'saved command')} with a password? The AI tool will ask you again next time.`,
    },
    {
      fix: 'hide',
      option: '--fix-chats',
      question: (n: number) =>
        `Write [removed] over the passwords in ${count(n, 'place')} in your chats?\nClose your AI tools first. A changed chat may not open again in the AI tool.`,
    },
    {
      fix: 'variable',
      option: '--fix-servers',
      question: (n: number) =>
        `Take ${count(n, 'password')} out of tool settings (MCP)?\nThose tools stop working until you set the password as a variable. If you are not sure, say no.`,
    },
  ];
  let left = found.length;
  for (const step of steps) {
    const n = found.filter((r) => r.fix === step.fix).length;
    if (!n) continue;
    const answer = (await io.ask(`${step.question(n)}\nType yes or no: `)).trim();
    if (!/^y(?:es)?$/i.test(answer)) {
      io.out('Nothing changed.\n');
      continue;
    }
    // Only the search for chats takes long, so it is left out when it is not needed.
    const result = check(step.option, ...(step.fix === 'hide' ? [] : ['--no-chats']));
    left -= result.fixed.length;
    io.out(`Done. Cleaned ${count(result.fixed.length, 'place')}.`);
    if (result.variables.length) io.out(`Set these variables: ${result.variables.join(', ')}`);
    for (const p of result.problems) io.out(`Not cleaned: ${p}`);
    io.out('');
  }

  const byHand = new Set(found.filter((r) => !r.fix).map((r) => `  ${r.path}, line ${r.line}`));
  if (byHand.size) {
    io.out('Open these files and take the passwords out yourself:');
    for (const line of [...byHand].slice(0, 20)) io.out(line);
    io.out('');
  }
  io.out(left > 0 ? `${count(left, 'place')} still ${left === 1 ? 'has' : 'have'} a password or key.` : 'All clean.');
  return left > 0 ? 1 : 0;
}
