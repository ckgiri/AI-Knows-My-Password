import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Runs git without the project's own helper programs. */
function git(folder: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false', ...args], {
    cwd: folder,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  });
}

/** The closest folder above a file that is a git repository. */
function repository(path: string): string | undefined {
  for (let folder = dirname(path); ; folder = dirname(folder)) {
    if (existsSync(join(folder, '.git'))) return folder;
    if (folder === dirname(folder)) return undefined;
  }
}

/** Which of these files git keeps, so that a push also sends them. Starts git once per repository. */
export function trackedFiles(paths: Iterable<string>): Set<string> {
  const groups = new Map<string, string[]>();
  for (const path of paths) {
    const root = repository(path);
    if (root) groups.set(root, [...(groups.get(root) ?? []), path]);
  }
  const tracked = new Set<string>();
  for (const [root, files] of groups) {
    // A list of names has to fit into one command.
    for (let i = 0; i < files.length; i += 50) {
      const names = files.slice(i, i + 50).map((f) => relative(root, f).replaceAll('\\', '/'));
      try {
        for (const n of git(root, '--literal-pathspecs', 'ls-files', '-z', '--', ...names).split('\0')) {
          if (n) tracked.add(resolve(root, n));
        }
      } catch {
        // Git is not installed, or does not trust this folder.
      }
    }
  }
  return tracked;
}

/** The files in the next commit, with the text that will be committed. */
export function stagedFiles(folder: string, wanted: (path: string) => boolean): { path: string; text: string }[] {
  const names = git(folder, 'diff', '--cached', '--name-only', '--no-renames', '--diff-filter=ACM', '-z');
  return names
    .split('\0')
    .filter((n) => n && wanted(n))
    .map((path) => ({ path, text: git(folder, 'show', `:${path}`) }));
}

export interface OldVersion {
  commit: string;
  path: string;
  text: string;
}

/** Every version of the wanted files that git still has, also from files deleted later. */
export function* oldVersions(folder: string, wanted: (path: string) => boolean): Generator<OldVersion> {
  const log = git(
    folder,
    'log',
    '--all',
    '--no-renames',
    '--diff-filter=AM',
    '--raw',
    '--no-abbrev',
    '-z',
    '-m',
    '--format=%x01%h',
  );
  const seen = new Set<string>();
  let commit = '';
  const parts = log.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!.replace(/^\n/, '');
    if (part.startsWith('\x01')) {
      commit = part.slice(1).trim();
      continue;
    }
    const raw = /^:\d+ (\d+) [0-9a-f]+ ([0-9a-f]+) [AM]$/.exec(part);
    if (!raw) continue;
    const path = parts[++i]!;
    const blob = raw[2]!;
    // 160000 is a link to another repository, which has no text here.
    if (raw[1] === '160000' || !wanted(path) || seen.has(blob + path)) continue;
    seen.add(blob + path);
    yield { commit, path, text: git(folder, 'cat-file', 'blob', blob) };
  }
}

const hook = (command: string): string => `#!/bin/sh
# Stops a commit when settings of AI coding tools hold a password or key.
${command}
`;

/** Adds the check to git's pre-commit hook. An existing hook is never changed. */
export function installHook(folder: string, command: string): { path: string; added: boolean } {
  const path = join(resolve(folder, git(folder, 'rev-parse', '--git-path', 'hooks').trim()), 'pre-commit');
  if (existsSync(path)) return { path, added: false };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, hook(command), { flag: 'wx' });
  chmodSync(path, 0o755);
  return { path, added: true };
}
