import { homedir } from 'node:os';
import { relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { checkFile, cleanFile } from './check.js';
import { homeFiles, knownProjects, projectFiles, readText, replaceFile, unique, type FoundFile } from './cli-files.js';
import { installHook, trackedFiles, oldVersions, stagedFiles } from './cli-git.js';
import { knownFile } from './files.js';
import type { Finding } from './types.js';
import { VERSION } from './version.js';

export interface Io {
  out: (text: string) => void;
  err: (text: string) => void;
  cwd?: string;
  home?: string;
  env?: NodeJS.ProcessEnv;
  now?: number;
  /** The command that git runs before a commit. */
  hookCommand?: string;
}

interface Row extends Finding {
  path: string;
  /** Git keeps the file, so it can reach GitHub. */
  inGit?: boolean;
  commit?: string;
  problem?: string;
}

const HELP = `Find and remove passwords, API keys and tokens saved by AI coding tools.

Usage
  ai-knows-my-password --guide       Check this computer and ask simple questions
  ai-knows-my-password [folder]      Check this computer and one project (default: this folder)

What to check
  --project          Only the project. Use this in CI
  --staged           Only files in the next git commit
  --history          Also old versions of these files in the project's git history
  --no-chats         Leave out saved chats, which can be large
  --skip <text>      Leave out files with this text in their path. Can be used many times

Clean up
  --fix              Delete saved commands that hold a secret
  --fix-servers      Replace secrets in tool server settings with a variable
  --fix-chats        Write [removed] over secrets in saved chats

Other
  --hook             Check every git commit in this project from now on
  --json             Print the result as JSON
  --all              Show every result, not only the first 10 of each group
  -h, --help         Show this help
  -v, --version      Show the version

Secrets are never printed in full, and nothing leaves your computer.
Exit code: 0 nothing found, 1 secrets found, 2 something went wrong.`;

const GROUPS: { title: string; test: (r: Row) => boolean; advice: string }[] = [
  {
    title: 'Old versions in git history',
    test: (r) => r.commit !== undefined,
    advice: 'Everyone with a copy of the repository can read these. Change them first.',
  },
  { title: 'Saved commands', test: (r) => r.fix === 'remove', advice: 'Delete them with --fix.' },
  {
    title: 'Tool servers (MCP)',
    test: (r) => r.fix === 'variable',
    advice: 'Replace them with variables: --fix-servers.',
  },
  { title: 'Saved chats', test: (r) => r.fix === 'hide', advice: 'Write [removed] over them with --fix-chats.' },
  { title: 'Other places', test: () => true, advice: 'Open these files and take the secrets out by hand.' },
];

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Chats that changed in the last minutes probably belong to an open session. */
const IN_USE = 10 * 60 * 1000;

export function run(args: string[], io: Io): number {
  try {
    return main(args, io);
  } catch (error) {
    io.err(`ai-knows-my-password: ${message(error)}`);
    return 2;
  }
}

function main(args: string[], io: Io): number {
  const { values: o, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      project: { type: 'boolean' },
      staged: { type: 'boolean' },
      history: { type: 'boolean' },
      'no-chats': { type: 'boolean' },
      skip: { type: 'string', multiple: true },
      fix: { type: 'boolean' },
      'fix-servers': { type: 'boolean' },
      'fix-chats': { type: 'boolean' },
      hook: { type: 'boolean' },
      json: { type: 'boolean' },
      all: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (o.help) return (io.out(HELP), 0);
  if (o.version) return (io.out(VERSION), 0);
  if (positionals.length > 1) throw new Error('Give one folder, or none. See --help.');

  const cwd = resolve(io.cwd ?? process.cwd(), positionals[0] ?? '.');
  const home = resolve(io.home ?? homedir());
  const env = io.env ?? process.env;
  const fixing = Boolean(o.fix || o['fix-servers'] || o['fix-chats']);
  const skipped = (path: string): boolean =>
    (o.skip ?? []).some((s) => s && path.replaceAll('\\', '/').includes(s.replaceAll('\\', '/')));
  const wanted = (path: string): boolean => knownFile(path) !== undefined && !skipped(path);

  if (o.hook) {
    const hookCommand = io.hookCommand ?? 'npx --yes ai-knows-my-password --staged';
    const { path, added } = installHook(cwd, hookCommand);
    if (added) io.out(`Done. Every commit in this project is now checked.\n${path}`);
    else
      io.err(
        `There already is a hook, and it was not changed: ${path}\nAdd this line to it yourself:\n\n  ${hookCommand} || exit 1`,
      );
    return added ? 0 : 2;
  }
  if (o.staged && (fixing || o.history)) throw new Error('--staged only checks. Use it without --fix or --history.');

  const rows: Row[] = [];
  const problems: string[] = [];
  const variables = new Set<string>();
  let fixed: Row[] = [];
  let checked = 0;

  if (o.staged) {
    for (const f of stagedFiles(cwd, wanted)) {
      checked++;
      rows.push(...checkFile(f.path, f.text).map((r) => ({ ...r, path: resolve(cwd, f.path), inGit: true })));
    }
  } else {
    const inHome = !o.project;
    const files = unique([
      // The home folder itself is not a project. Walking through all of it would take very long.
      ...(cwd === home ? [] : projectFiles(cwd)),
      ...(inHome ? homeFiles(home, env, !o['no-chats']) : []),
      ...(inHome ? knownProjects(home, env) : []),
    ]).filter((f) => !skipped(f.path) && !(o['no-chats'] && f.file.type === 'chat'));
    checked = files.length;

    const megabytes = Math.round(files.reduce((sum, f) => sum + f.size, 0) / 1e6);
    if (megabytes > 100 && !o.json)
      io.err(`Reading ${count(checked, 'file')} (${megabytes} MB). This can take a minute.\n`);
    for (const f of files) {
      try {
        const result = checkOne(f, o, io.now ?? Date.now());
        rows.push(...result.left);
        fixed = fixed.concat(result.fixed);
        for (const v of result.variables) variables.add(v);
        if (result.problem) problems.push(`${short(f.path, cwd, home)}: ${result.problem}`);
      } catch (error) {
        problems.push(`${short(f.path, cwd, home)}: ${message(error)}`);
      }
    }
    const settings = [...rows, ...fixed].filter((r) => r.type !== 'chat');
    const tracked = trackedFiles(new Set(settings.map((r) => r.path)));
    for (const r of settings) if (tracked.has(resolve(r.path))) r.inGit = true;
    if (o.history) {
      for (const v of oldVersions(cwd, wanted)) {
        checked++;
        for (const r of checkFile(v.path, v.text)) {
          const row: Row = { ...r, path: resolve(cwd, v.path), commit: v.commit };
          delete row.fix; // An old version cannot be changed.
          rows.push(row);
        }
      }
    }
  }

  const failed = problems.length > 0;
  if (o.json) {
    io.out(JSON.stringify({ checked, found: rows, fixed, variables: [...variables], problems }, null, 2));
    return rows.length ? 1 : failed ? 2 : 0;
  }

  if (fixed.length) {
    io.out(`Cleaned ${count(fixed.length, 'place')} in ${count(new Set(fixed.map((r) => r.path)).size, 'file')}.`);
    if (variables.size) {
      io.out(`\nSet these variables before you start the tool again, or its servers will not work:`);
      for (const v of variables) io.out(`  ${v}`);
    }
    io.out('');
  }
  if (rows.length) report(rows, io, { all: Boolean(o.all), cwd, home });
  else io.out(`No ${fixed.length ? 'more ' : ''}passwords or keys found in ${count(checked, 'file')}.`);

  advise([...rows, ...fixed], io, fixed.length > 0);
  for (const p of problems) io.err(`Not finished: ${p}`);
  return rows.length ? 1 : failed ? 2 : 0;
}

type Options = { fix?: boolean; 'fix-servers'?: boolean; 'fix-chats'?: boolean };

function checkOne(
  f: FoundFile,
  o: Options,
  now: number,
): { left: Row[]; fixed: Row[]; variables: string[]; problem?: string } {
  const text = readText(f);
  const rows = (found: Finding[]): Row[] => found.map((r) => ({ ...r, path: f.path }));
  const found = checkFile(f.path, text, f.file);
  const want = { commands: Boolean(o.fix), servers: Boolean(o['fix-servers']), chats: Boolean(o['fix-chats']) };
  if (!found.length || !(want.commands || want.servers || want.chats)) {
    return { left: rows(found), fixed: [], variables: [] };
  }
  const clean = cleanFile(f.path, text, want, f.file);
  if (!clean.fixed.length) return { left: rows(found), fixed: [], variables: [] };
  if (f.file.type === 'chat' && now - f.changed < IN_USE) {
    return {
      left: rows(found),
      fixed: [],
      variables: [],
      problem: 'this chat may be open. Close it and try again in 10 minutes',
    };
  }
  replaceFile(f, text, clean.text);
  return { left: rows(checkFile(f.path, clean.text, f.file)), fixed: rows(clean.fixed), variables: clean.variables };
}

function short(path: string, cwd: string, home: string): string {
  const inside = relative(cwd, path);
  if (cwd !== home && !inside.startsWith('..') && resolve(cwd, inside) === path && !/^[A-Za-z]:/.test(inside))
    return inside;
  return path.startsWith(home + sep) ? `~${path.slice(home.length)}` : path;
}

function report(rows: Row[], io: Io, view: { all: boolean; cwd: string; home: string }): void {
  io.out(
    `AI knows your secrets: ${count(rows.length, 'place')} in ${count(new Set(rows.map((r) => r.path)).size, 'file')}.`,
  );
  const inGit = rows.filter((r) => r.inGit).length;
  if (inGit)
    io.out(
      `Warning: ${inGit} of them ${inGit === 1 ? 'is' : 'are'} in a file that git keeps, so a push also sends it.`,
    );

  let left = rows;
  for (const g of GROUPS) {
    const mine = left.filter(g.test);
    left = left.filter((r) => !g.test(r));
    if (!mine.length) continue;
    io.out(`\n${g.title} (${mine.length})`);
    // The same secret often appears many times in one file, so each one is listed once per file.
    const lines = new Map<string, { row: Row; times: number }>();
    for (const r of mine) {
      const key = [r.path, r.commit, r.name, r.masked].join('\0');
      const line = lines.get(key);
      if (line) line.times++;
      else lines.set(key, { row: r, times: 1 });
    }
    // Files in git come first.
    const sorted = [...lines.values()].sort((a, b) => Number(b.row.inGit ?? false) - Number(a.row.inGit ?? false));
    const shown = view.all ? sorted : sorted.slice(0, 10);
    for (const { row: r, times } of shown) {
      const where = `${short(r.path, view.cwd, view.home)}:${r.line}`;
      const extra = [r.tool, r.commit && `commit ${r.commit}`, times > 1 && `${times} times`, r.inGit && 'IN GIT'];
      io.out(`  ${[r.name, r.masked].filter(Boolean).join(' ')}  (${extra.filter(Boolean).join(', ')})\n    ${where}`);
    }
    if (shown.length < sorted.length) io.out(`  ... and ${sorted.length - shown.length} more. Show them with --all.`);
    io.out(`  ${g.advice}`);
  }
}

function advise(rows: Row[], io: Io, cleaned: boolean): void {
  if (!rows.length) return;
  io.out(
    `\nChange the passwords and keys too${cleaned ? '. Cleaning a file does not make an exposed key safe again' : ''}.`,
  );
  const pages = new Map(rows.filter((r) => r.replaceAt).map((r) => [r.name, r.replaceAt!]));
  for (const [name, url] of pages) io.out(`  ${name}: ${url}`);
}
