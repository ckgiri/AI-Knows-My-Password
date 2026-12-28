import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkFile, cleanFile, knownFile } from '../dist/index.js';
import { readJson } from '../dist/json.js';
import * as k from './keys.js';

const LOCAL = 'shop/.claude/settings.local.json';

test('knows the files of each tool', () => {
  const cases = {
    '.claude/settings.json': ['Claude Code', 'settings'],
    'C:\\shop\\.claude\\settings.local.json': ['Claude Code', 'settings'],
    'a/.mcp.json': ['Claude Code', 'servers'],
    '.codex/config.toml': ['Codex', 'toml'],
    '.codex/rules/default.rules': ['Codex', 'rules'],
    '.codex/sessions/2026/01/02/rollout.jsonl': ['Codex', 'chat'],
    '.cursor/mcp.json': ['Cursor', 'servers'],
    '.cursor/rules/style.mdc': ['Cursor', 'instructions'],
    '.gemini/settings.json': ['Gemini', 'settings'],
    '.gemini/policies/auto-saved.toml': ['Gemini', 'policy'],
    '.gemini/tmp/shop/chats/session-1.json': ['Gemini', 'chat'],
    'docs/AGENTS.md': ['Several tools', 'instructions'],
  };
  for (const [path, [tool, type]] of Object.entries(cases)) assert.deepEqual(knownFile(path), { tool, type }, path);
  for (const path of [
    'settings.json',
    'README.md',
    '.vscode/mcp.json',
    '.codex/auth.json',
    '.claude/.credentials.json',
  ]) {
    assert.equal(knownFile(path), undefined, path);
  }
  assert.deepEqual(checkFile('README.md', k.github), []);
});

test('deletes only the saved commands that hold a secret', () => {
  const text = `{
  // my rules
  "permissions": {
    "allow": [
      "Bash(npm test:*)",
      "Bash(GH_TOKEN=${k.github} gh pr list)",
      "Bash(git status)",
      "Bash(PGPASSWORD=\\"tr0ub4dor\\" psql:*)"
    ],
    "deny": ["Bash(rm:*)"]
  },
}
`;
  const found = checkFile(LOCAL, text);
  assert.deepEqual(
    found.map((f) => [f.line, f.fix]),
    [
      [6, 'remove'],
      [8, 'remove'],
    ],
  );
  assert.ok(!JSON.stringify(found).includes(k.github));
  const clean = cleanFile(LOCAL, text, { commands: true });
  assert.equal(
    clean.text,
    `{
  // my rules
  "permissions": {
    "allow": [
      "Bash(npm test:*)",
      "Bash(git status)"
    ],
    "deny": ["Bash(rm:*)"]
  },
}
`,
  );
  assert.equal(clean.fixed.length, 2);
  assert.equal(cleanFile(LOCAL, text, { servers: true, chats: true }).text, text);
});

test('keeps the list valid for every choice of deleted commands', () => {
  for (const tail of ['', ',']) {
    for (let bits = 0; bits < 32; bits++) {
      const items = [0, 1, 2, 3, 4].map((i) =>
        bits & (1 << i) ? `Bash(PGPASSWORD=tr0ub4dor${i} x)` : `Bash(ok ${i})`,
      );
      const list = items.map((s) => JSON.stringify(s)).join(' ,\n ') + tail;
      const text = `{"permissions":{"allow":[ ${list} ],"deny":[]},"model":"x"}`;
      const { text: after } = cleanFile(LOCAL, text, { commands: true });
      const left = readJson(after);
      assert.deepEqual(
        left.filter((s) => s.path[1] === 'allow').map((s) => s.value),
        items.filter((s) => s.includes('ok')),
        after,
      );
      assert.equal(left.at(-1).value, 'x');
    }
  }
});

test('reports a secret in a deny rule or hook, but leaves it for a person', () => {
  const text = JSON.stringify({
    permissions: { deny: [`Bash(echo ${k.github})`] },
    env: { SHOP_API_KEY: 'q8-zz-1177' },
    hooks: { Stop: [{ hooks: [{ command: `curl -u me:hunter42 https://a.test` }] }] },
  });
  const found = checkFile(LOCAL, text);
  assert.equal(found.length, 3);
  assert.ok(found.every((f) => f.fix === undefined));
  assert.equal(cleanFile(LOCAL, text, { commands: true, servers: true, chats: true }).text, text);
});

test('replaces server secrets with variables, in the form each tool reads', () => {
  const servers = {
    mcpServers: {
      'my-shop': {
        command: 'npx',
        args: ['-y', 'shop', '--password', 'hunter42', `--key=${k.stripe}`],
        env: { SHOP_TOKEN: k.github, SHOP_URL: 'https://a.test', SHOP_DB: 'postgres://a:hunter43@db.a.test/x' },
      },
      web: { url: 'https://b.test', headers: { Authorization: `Bearer ${k.openai}` } },
    },
  };
  const text = JSON.stringify(servers, null, 2);
  const clean = cleanFile('.mcp.json', text, { servers: true });
  const after = JSON.parse(clean.text).mcpServers;
  assert.deepEqual(after['my-shop'].args, [
    '-y',
    'shop',
    '--password',
    '${MY_SHOP_SECRET}',
    '--key=${MY_SHOP_SECRET_2}',
  ]);
  assert.equal(after['my-shop'].env.SHOP_TOKEN, '${SHOP_TOKEN}');
  assert.equal(after['my-shop'].env.SHOP_URL, 'https://a.test');
  assert.equal(after['my-shop'].env.SHOP_DB, 'postgres://a:${MY_SHOP_SECRET_3}@db.a.test/x');
  assert.equal(after.web.headers.Authorization, 'Bearer ${WEB_SECRET}');
  assert.deepEqual(clean.variables.sort(), [
    'MY_SHOP_SECRET',
    'MY_SHOP_SECRET_2',
    'MY_SHOP_SECRET_3',
    'SHOP_TOKEN',
    'WEB_SECRET',
  ]);
  assert.deepEqual(checkFile('.mcp.json', clean.text), [], 'nothing is left');

  const cursor = cleanFile('.cursor/mcp.json', text, { servers: true });
  assert.equal(JSON.parse(cursor.text).mcpServers['my-shop'].env.SHOP_TOKEN, '${env:SHOP_TOKEN}');
  assert.deepEqual(checkFile('.cursor/mcp.json', cursor.text), []);
});

test('reads only servers and saved commands in .claude.json', () => {
  const text = JSON.stringify({
    primaryApiKey: k.anthropic,
    sessionToken: 'q8zz1177aa',
    mcpServers: { a: { env: { A_TOKEN: 'q8zz1177bb' } } },
    projects: {
      '/shop': { allowedTools: ['Bash(X_TOKEN=q8zz1177cc run)'], mcpServers: { b: { env: { B_KEY: k.github } } } },
    },
  });
  assert.deepEqual(
    checkFile('.claude.json', text).map((f) => f.fix),
    ['variable', 'remove', 'variable'],
  );
});

test('cleans Codex rules, one whole rule at a time', () => {
  const keep = 'prefix_rule(pattern=["git", "status"], decision="allow")\n';
  const deny = 'prefix_rule(pattern=["x", "--password", "hunter44"], decision="forbidden")\n';
  const text = `# rules (mine)
${keep}prefix_rule(pattern=["deploy", "--password", "hunter42"], decision="allow")
prefix_rule(
  pattern = ["bash", "-lc", "echo ) && PGPASSWORD=tr0ub4dor psql"],
)
${deny}`;
  assert.deepEqual(
    checkFile('.codex/rules/default.rules', text).map((f) => f.fix),
    ['remove', undefined, 'remove'].sort(),
  );
  const clean = cleanFile('.codex/rules/default.rules', text, { commands: true });
  assert.equal(clean.text, `# rules (mine)\n${keep}${deny}`);
});

test('cleans Gemini policies and saved commands', () => {
  const keep = '[[rule]]\ncommandPrefix = "git"\ndecision = "allow"\n\n';
  const bad = '[[rule]]\ncommandPrefix = "deploy --password hunter42"\ndecision = "allow"\npriority = 100\n\n';
  const deny = '[[rule]]\ncommandPrefix = "deploy --password hunter43"\ndecision = "deny"\n';
  const clean = cleanFile('.gemini/policies/auto-saved.toml', keep + bad + deny, { commands: true });
  assert.equal(clean.text, keep + deny);

  const settings = JSON.stringify({ tools: { allowed: ['run_shell_command(X_TOKEN=q8zz1177cc run)', 'read_file'] } });
  assert.equal(
    cleanFile('.gemini/settings.json', settings, { commands: true }).text,
    JSON.stringify({ tools: { allowed: ['read_file'] } }),
  );
});

test('reports secrets in Codex settings and instructions', () => {
  const toml = `[mcp_servers.shop.env]\nSHOP_TOKEN = "q8zz1177cc"\n[mcp_servers.web]\nbearer_token_env_var = "WEB_TOKEN"\n`;
  assert.deepEqual(
    checkFile('.codex/config.toml', toml).map((f) => f.line),
    [2],
  );
  assert.equal(checkFile('CLAUDE.md', `Log in with ${k.github}.`).length, 1);
});

test('hides secrets in chats and keeps each line valid JSON', () => {
  const line = JSON.stringify({ text: `key:\n${k.github}\n${k.pem('\n')}\ndone` });
  const clean = cleanFile('.claude/projects/shop/1.jsonl', `${line}\n${line}\n`, { chats: true });
  assert.equal(clean.fixed.length, 4);
  for (const l of clean.text.trim().split('\n')) {
    assert.equal(JSON.parse(l).text, 'key:\n[removed]\n[removed]\ndone');
  }
});

test('checks broken JSON as plain text and never changes it', () => {
  const text = `{"permissions": {"allow": ["Bash(GH_TOKEN=${k.github} gh)"`;
  assert.equal(checkFile(LOCAL, text).length, 1);
  assert.equal(cleanFile(LOCAL, text, { commands: true }).text, text);
  for (const bad of ['', '{', '{"a"}', '[1 2]', '{"a":1} x', '/* a', '"a', '{"a":1 "b":2}', '{a:1}']) {
    assert.throws(() => readJson(bad), SyntaxError, bad);
  }
});
