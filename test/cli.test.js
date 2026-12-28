import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { guide } from '../dist/cli-guide.js';
import { run } from '../dist/cli-run.js';
import { fileURLToPath } from 'node:url';
import * as k from './keys.js';

let root, home, project;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'aikmp-'));
  home = join(root, 'home');
  project = join(root, 'shop');
  mkdirSync(home);
  mkdirSync(project);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function put(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof data === 'object' && !Buffer.isBuffer(data) ? JSON.stringify(data) : data);
  return path;
}
function go(...args) {
  let out = '';
  let err = '';
  const code = run(args, { out: (t) => (out += t + '\n'), err: (t) => (err += t + '\n'), cwd: project, home, env: {} });
  for (const key of [k.github, k.github2, k.openai, 'hunter42'])
    assert.ok(!(out + err).includes(key), 'shows a secret');
  return { code, out, err };
}
const git = (...args) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
    cwd: project,
    stdio: 'pipe',
  });
const saved = (key) => ({ permissions: { allow: ['Bash(git status)', `Bash(GH_TOKEN=${key} gh pr list)`] } });

test('says when nothing is found', () => {
  const r = go();
  assert.equal(r.code, 0);
  assert.match(r.out, /No passwords or keys found in 0 files/);
});

test('checks the project, the home folder and projects opened earlier', () => {
  const other = join(root, 'other');
  const third = join(root, 'third');
  put(join(project, 'web/.claude/settings.local.json'), saved(k.github));
  put(join(project, 'node_modules/x/.mcp.json'), { mcpServers: { a: { env: { A: k.github } } } });
  put(join(home, '.cursor/mcp.json'), { mcpServers: { a: { env: { A_TOKEN: k.openai } } } });
  put(join(home, '.claude/projects/shop/1.jsonl'), JSON.stringify({ text: k.github }) + '\n');
  put(join(home, '.claude.json'), { projects: { [other]: {}, '//server/share': {}, [join(root, 'gone')]: {} } });
  put(join(home, '.codex/config.toml'), `[projects.'${third}']\ntrust_level = "trusted"\n`);
  put(join(other, '.claude/settings.local.json'), saved(k.github2));
  put(join(third, 'AGENTS.md'), `Use ${k.github2}`);

  const all = JSON.parse(go('--json').out);
  assert.equal(all.found.length, 5);
  assert.equal(JSON.parse(go('--json', '--project').out).found.length, 1);
  assert.equal(JSON.parse(go('--json', '--no-chats').out).found.length, 4);
  assert.equal(JSON.parse(go('--json', '--skip', 'other/.claude').out).found.length, 4);
  const r = go();
  assert.equal(r.code, 1);
  assert.match(r.out, /5 places in 5 files/);
  assert.match(r.out, /Saved commands \(2\)[\s\S]*Tool servers[\s\S]*Saved chats[\s\S]*Other places/);
  assert.match(r.out, /https:\/\/github\.com\/settings\/tokens/);
});

test('--fix changes only saved commands', () => {
  const settings = put(join(project, '.claude/settings.local.json'), saved(k.github));
  const servers = put(join(project, '.mcp.json'), { mcpServers: { a: { env: { A_TOKEN: k.openai } } } });
  const before = readFileSync(servers, 'utf8');
  const r = go('--fix');
  assert.equal(r.code, 1, 'the server is still open');
  assert.equal(readFileSync(settings, 'utf8'), JSON.stringify({ permissions: { allow: ['Bash(git status)'] } }));
  assert.equal(readFileSync(servers, 'utf8'), before);

  const s = go('--fix-servers');
  assert.equal(s.code, 0);
  assert.match(s.out, /Set these variables[\s\S]*A_TOKEN/);
  assert.equal(JSON.parse(readFileSync(servers, 'utf8')).mcpServers.a.env.A_TOKEN, '${A_TOKEN}');
  assert.match(go().out, /No passwords/);
});

test('--fix-chats keeps every other byte, and leaves open chats alone', () => {
  const start = Buffer.concat([Buffer.from('{"a":"\u0928\u092e\u0938\u094d\u0924\u0947 '), Buffer.from([0xff, 0xfe])]);
  const chat = put(
    join(home, '.codex/sessions/2026/a.jsonl'),
    Buffer.concat([start, Buffer.from(` ${k.github} "}\r\n`)]),
  );
  const open = go('--fix-chats');
  assert.equal(open.code, 1);
  assert.match(open.err, /may be open/);
  const old = new Date(Date.now() - 3_600_000);
  utimesSync(chat, old, old);
  assert.equal(go('--fix-chats').code, 0);
  assert.deepEqual(readFileSync(chat), Buffer.concat([start, Buffer.from(' [removed] "}\r\n')]));
});

test('does not write a file that is not UTF-8', () => {
  const text = Buffer.concat([
    Buffer.from(JSON.stringify(saved(k.github)).slice(0, -1) + ',"x":"'),
    Buffer.from([0xff]),
    Buffer.from('"}'),
  ]);
  const path = put(join(project, '.claude/settings.json'), text);
  const r = go('--fix');
  assert.match(r.err, /not plain UTF-8/);
  assert.notEqual(r.code, 0);
  assert.deepEqual(readFileSync(path), text);
});

test('keeps file permissions', { skip: process.platform === 'win32' }, () => {
  const path = put(join(project, '.claude/settings.local.json'), saved(k.github));
  execFileSync('chmod', ['600', path]);
  go('--fix');
  assert.equal(statSync(path).mode & 0o777, 0o600);
});

test('marks files in git, checks staged files and old versions', () => {
  git('init', '-q');
  const path = put(join(project, '.claude/settings.json'), saved(k.github));
  assert.equal(JSON.parse(go('--json').out).found[0].inGit, undefined);
  git('add', '-A');
  writeFileSync(path, '{}');
  const staged = go('--staged');
  assert.equal(staged.code, 1, 'reads the staged text, not the file on disk');
  assert.match(staged.out, /IN GIT/);
  git('commit', '-qm', 'one');
  assert.equal(go('--staged').code, 0);
  git('rm', '-qf', '.claude/settings.json');
  git('commit', '-qm', 'two');
  assert.equal(go().code, 0);
  const history = go('--history');
  assert.equal(history.code, 1);
  assert.match(history.out, /Old versions in git history \(1\)[\s\S]*commit [0-9a-f]{7}/);
});

test('--hook adds a check and keeps an existing hook', () => {
  git('init', '-q');
  assert.equal(go('--hook').code, 0);
  const hook = join(project, '.git/hooks/pre-commit');
  assert.match(readFileSync(hook, 'utf8'), /--staged/);
  writeFileSync(hook, 'mine');
  assert.equal(go('--hook').code, 2);
  assert.equal(readFileSync(hook, 'utf8'), 'mine');
});

function talk(...answers) {
  let out = '';
  const io = { out: (t) => (out += t + '\n'), err: (t) => (out += t + '\n'), cwd: home, home, env: {} };
  const ask = async (q) => {
    out += q + '\n';
    return answers.shift() ?? '';
  };
  return guide({ ...io, ask }).then((code) => {
    for (const key of [k.github, k.github2, k.openai, 'hunter42']) assert.ok(!out.includes(key), 'shows a secret');
    return { code, out };
  });
}

test('the questions only change what the person agrees to', async () => {
  assert.match((await talk()).out, /Good news/);
  const settings = put(join(home, '.claude/settings.json'), saved(k.github));
  const servers = put(join(home, '.cursor/mcp.json'), { mcpServers: { a: { env: { A_TOKEN: k.openai } } } });
  const chat = put(join(home, '.codex/history.jsonl'), `{"text":"${k.github}"}\n`);
  const old = new Date(Date.now() - 3_600_000);
  utimesSync(chat, old, old);
  put(join(home, '.codex/AGENTS.md'), 'Use --password hunter42');
  const before = [settings, servers, chat].map((f) => readFileSync(f, 'utf8'));

  const no = await talk('no', '', 'maybe');
  assert.equal(no.code, 1);
  assert.match(no.out, /Found 3 passwords or keys, saved in 4 places/);
  assert.deepEqual(
    [settings, servers, chat].map((f) => readFileSync(f, 'utf8')),
    before,
  );

  const some = await talk('yes', 'no', 'no');
  assert.match(some.out, /Cleaned 1 place\./);
  assert.notEqual(readFileSync(settings, 'utf8'), before[0]);
  assert.equal(readFileSync(chat, 'utf8'), before[2]);

  const rest = await talk('Y', 'yes');
  assert.equal(readFileSync(chat, 'utf8'), '{"text":"[removed]"}\n');
  assert.match(rest.out, /Set these variables: A_TOKEN/);
  assert.match(rest.out, /take the passwords out yourself/);
  assert.match(rest.out, /1 place still has/);
});

test('explains wrong use', () => {
  assert.equal(go('--nope').code, 2);
  assert.equal(go('a', 'b').code, 2);
  assert.equal(go('--staged', '--fix').code, 2);
  assert.equal(go('--staged').code, 2, 'not a git project');
  assert.match(go('--help').out, /Usage/);
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(go('--version').out, version + '\n');
});

test('shows ten results per group, and all with --all', () => {
  for (let i = 0; i < 12; i++) put(join(project, `p${i}/.claude/settings.json`), saved(k.github));
  assert.match(go().out, /and 2 more/);
  assert.doesNotMatch(go('--all').out, /more\. Show/);
});

test('--guide reads answers from the keyboard, and takes no answer as no', () => {
  const settings = put(join(home, '.claude/settings.json'), saved(k.github));
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
  const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: '', CODEX_HOME: '' };
  const chat = put(join(home, '.codex/history.jsonl'), `{"text":"${k.github}"}\n`);
  utimesSync(chat, 1e9, 1e9);
  const go = (input) => spawnSync(process.execPath, [cli, '--guide'], { cwd: home, encoding: 'utf8', env, input });
  assert.equal(go('').status, 1);
  assert.match(readFileSync(settings, 'utf8'), /GH_TOKEN/);
  const all = go('yes\nyes\n');
  assert.equal(all.status, 0, all.stdout + all.stderr);
  assert.match(all.stdout, /All clean/);
});

test('runs as a program', () => {
  put(join(project, '.claude/settings.json'), saved(k.github));
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
  const r = spawnSync(process.execPath, [cli, '--project'], {
    cwd: project,
    encoding: 'utf8',
  });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /AI knows your secrets/);
  assert.ok(existsSync(project));
});
