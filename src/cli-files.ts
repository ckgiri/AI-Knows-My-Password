import { readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { knownFile } from './files.js';
import type { KnownFile, Tool } from './types.js';

export interface FoundFile {
  path: string;
  file: KnownFile;
  size: number;
  changed: number;
}

/** Larger files do not fit into one text in Node.js. */
export const MAX_SIZE = 400 * 1024 * 1024;

const SKIP_FOLDERS = new Set(
  '.git node_modules bower_components vendor dist build out target coverage .next .nuxt .venv venv __pycache__ worktrees'.split(
    ' ',
  ),
);

const slashes = (path: string): string => path.replaceAll('\\', '/');

export function describeFile(path: string, file: KnownFile | undefined): FoundFile | undefined {
  if (!file) return undefined;
  try {
    const s = statSync(path);
    return s.isFile() ? { path, file, size: s.size, changed: s.mtimeMs } : undefined;
  } catch {
    return undefined;
  }
}

/** Lists the files below a folder. Links to folders are not followed. */
function walk(folder: string, each: (path: string) => void, skip: Set<string> = SKIP_FOLDERS): void {
  let entries;
  try {
    entries = readdirSync(folder, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const path = join(folder, e.name);
    if (e.isDirectory()) {
      if (!skip.has(e.name)) walk(path, each, skip);
    } else if (e.isFile() || e.isSymbolicLink()) each(path);
  }
}

/** Finds the files of AI coding tools in a project, in every folder. */
export function projectFiles(folder: string): FoundFile[] {
  const files: FoundFile[] = [];
  walk(folder, (path) => {
    const found = describeFile(path, knownFile(path));
    if (found) files.push(found);
  });
  return files;
}

/** Checks only the usual places at the top of a project. Used for projects that were opened earlier. */
function topFiles(folder: string): FoundFile[] {
  const files: FoundFile[] = [];
  const add = (path: string): void => {
    const found = describeFile(path, knownFile(path));
    if (found) files.push(found);
  };
  for (const name of ['.mcp.json', 'CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md', 'GEMINI.md', '.cursorrules']) {
    add(join(folder, name));
  }
  for (const name of ['.claude', '.codex', '.cursor', '.gemini']) walk(join(folder, name), add);
  return files;
}

interface ToolFolder {
  folder: string;
  tool: Tool;
  /** The name of the folder when it is in its usual place. */
  usual: string;
  /** Folders with chats. */
  chats: string[];
}

function toolFolders(home: string, env: NodeJS.ProcessEnv): ToolFolder[] {
  return [
    {
      folder: env['CLAUDE_CONFIG_DIR'] || join(home, '.claude'),
      tool: 'Claude Code',
      usual: '.claude',
      chats: ['projects', 'paste-cache'],
    },
    {
      folder: env['CODEX_HOME'] || join(home, '.codex'),
      tool: 'Codex',
      usual: '.codex',
      chats: ['sessions', 'archived_sessions'],
    },
    { folder: join(home, '.cursor'), tool: 'Cursor', usual: '.cursor', chats: ['projects'] },
    { folder: join(home, '.gemini'), tool: 'Gemini', usual: '.gemini', chats: ['tmp'] },
  ];
}

const OWN_FOLDERS = ['rules', 'commands', 'agents', 'skills', 'prompts', 'policies', 'output-styles'];

/** Finds the files that the tools keep in the home folder. */
export function homeFiles(home: string, env: NodeJS.ProcessEnv, chats: boolean): FoundFile[] {
  const files: FoundFile[] = [];
  for (const t of toolFolders(home, env)) {
    const add = (path: string): void => {
      // The folder can have another name, so the path is matched as if it were in the usual place.
      const usual = `${t.usual}/${slashes(path).slice(slashes(t.folder).length + 1)}`;
      const file = knownFile(usual);
      if (!file || (!chats && file.type === 'chat')) return;
      const found = describeFile(path, file);
      if (found) files.push(found);
    };
    let names: string[];
    try {
      names = readdirSync(t.folder);
    } catch {
      continue; // This tool is not used here.
    }
    for (const name of names) add(join(t.folder, name));
    for (const name of [...OWN_FOLDERS, ...(chats ? t.chats : [])]) {
      if (names.includes(name)) walk(join(t.folder, name), add, new Set(['node_modules', '.git']));
    }
  }
  const state = env['CLAUDE_CONFIG_DIR'] ? join(env['CLAUDE_CONFIG_DIR'], '.claude.json') : join(home, '.claude.json');
  const found = describeFile(state, { tool: 'Claude Code', type: 'state' });
  if (found) files.push(found);
  return files;
}

/** Reads the list of projects that Claude Code and Codex remember, and checks the top of each one. */
export function knownProjects(home: string, env: NodeJS.ProcessEnv): FoundFile[] {
  const folders = new Set<string>();
  try {
    const state = readFileSync(join(env['CLAUDE_CONFIG_DIR'] || home, '.claude.json'), 'utf8');
    const projects = (JSON.parse(state) as { projects?: Record<string, unknown> }).projects ?? {};
    for (const folder of Object.keys(projects)) folders.add(folder);
  } catch {
    // No list, or not readable.
  }
  try {
    const config = readFileSync(join(env['CODEX_HOME'] || join(home, '.codex'), 'config.toml'), 'utf8');
    for (const m of config.matchAll(/^\s*\[projects\.(?:'([^'\n]+)'|("(?:\\.|[^"\\\n])+"))\]/gm)) {
      folders.add(m[1] ?? (JSON.parse(m[2]!) as string));
    }
  } catch {
    // No list, or not readable.
  }
  return (
    [...folders]
      .map((f) => f.replace(/^\\\\\?\\/, ''))
      // Folders on other computers can block for a long time.
      .filter((f) => !/^[\\/]{2}/.test(f) && resolve(f) !== resolve(home))
      .flatMap(topFiles)
  );
}

/** One entry per real file, even when the same file is reached in two ways. */
export function unique(files: FoundFile[]): FoundFile[] {
  const seen = new Set<string>();
  return files.filter((f) => {
    let key = f.path;
    try {
      key = realpathSync.native(f.path);
    } catch {
      // Removed in the meantime. Reading it reports the problem.
    }
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Chats are read byte by byte (latin1), so that writing them back keeps every other byte the same.
 * Other files are read as UTF-8.
 */
const encoding = (file: KnownFile): 'latin1' | 'utf8' => (file.type === 'chat' ? 'latin1' : 'utf8');

export function readText(f: FoundFile): string {
  if (f.size > MAX_SIZE) throw new Error('larger than 400 MB');
  return readFileSync(f.path, encoding(f.file));
}

/** Writes to a new file next to the old one and swaps them, so a crash cannot leave half a file. */
export function replaceFile(f: FoundFile, before: string, after: string): void {
  const path = realpathSync(f.path);
  const { mode } = statSync(path);
  if (!Buffer.from(before, encoding(f.file)).equals(readFileSync(path))) {
    throw new Error('it changed while it was being cleaned, or is not plain UTF-8 text');
  }
  const temporary = join(dirname(path), `.aikmp-${process.pid}-${Date.now()}.tmp`);
  try {
    writeFileSync(temporary, after, { encoding: encoding(f.file), mode: mode & 0o777, flag: 'wx' });
    renameSync(temporary, path);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}
