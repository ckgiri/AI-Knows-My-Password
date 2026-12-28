// Puts the web page into one file. `--check` only tells whether docs/index.html is up to date.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

process.chdir(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const hash = (text) => `sha256-${createHash('sha256').update(text).digest('base64')}`;

const bundle = await build({
  entryPoints: ['web/app.ts'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  write: false,
});
const values = { STYLE: readFileSync('web/style.css', 'utf8'), SCRIPT: bundle.outputFiles[0].text.trim() };
values.STYLE_HASH = hash(values.STYLE);
values.SCRIPT_HASH = hash(values.SCRIPT);
if (/<\/script|<!--/i.test(values.SCRIPT)) throw new Error('The script would end the page too early.');
const template = readFileSync('web/index.html', 'utf8');
for (const name of Object.keys(values))
  if (!template.includes(`{{${name}}}`)) throw new Error(`web/index.html has no {{${name}}}`);
const page = template.replace(/\{\{(\w+)\}\}/g, (_, name) => values[name]);

if (process.argv.includes('--check')) {
  if (readFileSync('docs/index.html', 'utf8') !== page) {
    console.error('docs/index.html is old. Run: npm run build:page');
    process.exitCode = 1;
  }
} else {
  mkdirSync('docs', { recursive: true });
  writeFileSync('docs/index.html', page);
  writeFileSync('docs/.nojekyll', '');
}
