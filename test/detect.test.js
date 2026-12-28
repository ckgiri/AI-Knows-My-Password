import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSecrets, hideSecrets } from '../dist/index.js';
import { findKnownSecrets } from '../dist/detect.js';
import * as k from './keys.js';

const values = (text) => findSecrets(text).map((s) => text.slice(s.start, s.end));

test('finds keys by their shape', () => {
  for (const key of [k.github, k.anthropic, k.openai, k.aws, k.google, k.stripe, k.slack, k.telegram, k.pem('\n')]) {
    assert.deepEqual(values(`before ${key} after`), [key], key.slice(0, 8));
  }
});

test('finds keys after an escaped line break and in escaped text', () => {
  assert.deepEqual(values(`"text\\n${k.github}\\n"`), [k.github]);
  assert.deepEqual(values(JSON.stringify(k.pem('\n'))), [JSON.stringify(k.pem('\n')).slice(1, -1)]);
});

test('does not find a key inside a longer word', () => {
  assert.deepEqual(findKnownSecrets(`x${k.github}`), []);
  assert.deepEqual(findKnownSecrets(`abc${k.aws}`), []);
  assert.deepEqual(findKnownSecrets(`/X/${k.google}zB`), [], 'part of a picture');
});

test('finds passwords in commands', () => {
  const cases = [
    ['PGPASSWORD=tr0ub4dor psql -h db', 'tr0ub4dor'],
    ['PGPASSWORD="tr0ub4dor&3" psql', 'tr0ub4dor&3'],
    ['Bash(PGPASSWORD=tr0ub4dor:*)', 'tr0ub4dor'],
    ['Bash(deploy --password hunter42:*)', 'hunter42'],
    ['Bash(deploy --password=hunter42)', 'hunter42'],
    ["tool --api-key 'k3y-abc-778'", 'k3y-abc-778'],
    ['sshpass -p hunter42 ssh root@10.0.0.1', 'hunter42'],
    ['sshpass -phunter42 ssh root@10.0.0.1', 'hunter42'],
    ['mysql -u root -phunter42 shop', 'hunter42'],
    ['curl -s -u admin:hunter42 https://a.test', 'hunter42'],
    ['curl -H "Authorization: Bearer 8f3c1b7e9a2d4c6f" https://a.test', '8f3c1b7e9a2d4c6f'],
    ['curl -H "X-Api-Key: 8f3c1b7e9a2d4c6f" https://a.test', '8f3c1b7e9a2d4c6f'],
    [`curl -H "Authorization: Basic ${btoa('admin:hunter42')}"`, btoa('admin:hunter42')],
    ['psql postgres://shop:hunter42@db.shop.test/shop', 'hunter42'],
    ['$env:DB_PASSWORD="hunter42"; npm start', 'hunter42'],
    ['export AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENGbPxRfiCY2z', 'wJalrXUtnFEMIK7MDENGbPxRfiCY2z'],
    ['{"apiKey": "8f3c1b7e9a2d"}', '8f3c1b7e9a2d'],
  ];
  for (const [text, secret] of cases) assert.deepEqual(values(text), [secret], text);
});

test('leaves out variables, samples and normal words', () => {
  const clean = [
    'PGPASSWORD=$DB_PASS psql',
    'PGPASSWORD="${DB_PASS}" psql',
    'deploy --password $(pass show shop)',
    'deploy --token %TOKEN%',
    'curl -H "Authorization: Bearer $TOKEN"',
    'curl -H "Authorization: Bearer YOUR_API_TOKEN"',
    'curl -u user:$PASS https://a.test',
    'API_KEY=your-api-key-here',
    'password: required',
    'The token: a short text',
    'token = process.env.TOKEN',
    'const token = getToken()',
    'max_tokens: 4096',
    'token_count=123456',
    'bearer_token_env_var = "FIGMA_OAUTH_TOKEN"',
    'apiKey: "ANTHROPIC_API_KEY"',
    'password-file=/run/secrets/db_password',
    'DB_PASSWORD=/run/secrets/db_password',
    'PWD=/home/anna/shop',
    'postgres://user:password@localhost/db',
    'https://a.test/path:80/user@host',
    'mkdir -p src/folder',
    'mysql --help',
    'secret: "xxxxxxxxxxxx"',
    'git commit -m "Basic authentication works"',
    'AKIA' + 'IOSFODNN7EXAMPLE',
  ];
  for (const text of clean) assert.deepEqual(values(text), [], text);
});

test('chats only report known shapes, and no passwords for this computer', () => {
  assert.equal(findKnownSecrets('PGPASSWORD=tr0ub4dor psql').length, 0);
  assert.equal(findKnownSecrets('postgres://shop:hunter42@localhost/shop').length, 0);
  assert.equal(findKnownSecrets('postgres://shop:hunter42@db.shop.io/shop').length, 1);
  assert.equal(findKnownSecrets('postgres://shop:hunter42@db.example.com/shop').length, 0);
});

test('never shows a whole secret', () => {
  assert.equal(findSecrets(k.github)[0].masked, 'gh' + `p_...${k.github.slice(-4)}`);
  assert.equal(findSecrets('sshpass -p hunter42 ssh a')[0].masked, '********');
  assert.equal(findSecrets(k.pem('\n'))[0].masked, '');
});

test('finds a key at every position and next to any letter', () => {
  for (let i = 0; i < 6; i++) {
    const text = '\u0928 '.slice(0, i % 3) + '.'.repeat(i) + k.github + '-'.repeat(i % 2);
    assert.deepEqual(values(text), [k.github], text);
  }
});

test('hides secrets in a text', () => {
  assert.equal(hideSecrets(`a ${k.github} b PGPASSWORD=tr0ub4dor c`), 'a [removed] b PGPASSWORD=[removed] c');
  assert.equal(hideSecrets('nothing here'), 'nothing here');
});

test('stays fast on long texts made to slow it down', () => {
  const started = Date.now();
  for (const part of ['a_', 'curl -u ', 'mysql ', '://', '-----BEGIN ', '--a-', 'password', 'Bearer ', 'A', 'a-b.c_']) {
    findSecrets(part.repeat(20_000 / part.length));
    findKnownSecrets(part.repeat(1_000_000 / part.length));
  }
  assert.ok(Date.now() - started < 10_000, `${Date.now() - started} ms`);
});
