// Makes one program file that runs without Node.js. Needs Node.js 24 on Linux, and 25.5 or newer elsewhere.
// Newer versions for Linux need the library libatomic, which many systems do not have.
// The program only runs on the kind of computer it was built on.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const system = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[process.platform];
const name = `AI-Knows-My-Password-${system}-${process.arch}${process.platform === 'win32' ? '.exe' : ''}`;

process.chdir(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
rmSync('build', { recursive: true, force: true });
mkdirSync('build');
await build({
  entryPoints: ['program/main.ts'],
  outfile: 'build/main.cjs',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
});
const linux = process.platform === 'linux';
const output = linux ? 'build/program.blob' : `build/${name}`;
writeFileSync(
  'build/sea.json',
  JSON.stringify({ main: 'build/main.cjs', output, disableExperimentalSEAWarning: true }),
);
if (linux) {
  if (!process.version.startsWith('v24.')) throw new Error('Use Node.js 24 to build the program for Linux.');
  execFileSync(process.execPath, ['--experimental-sea-config', 'build/sea.json'], { stdio: 'inherit' });
  copyFileSync(process.execPath, `build/${name}`);
  const { inject } = (await import('postject')).default;
  // This text marks the place in Node.js that tells it to start the program inside.
  const sentinelFuse = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';
  await inject(`build/${name}`, 'NODE_SEA_BLOB', readFileSync(output), { sentinelFuse });
} else execFileSync(process.execPath, ['--build-sea', 'build/sea.json'], { stdio: 'inherit' });
// macOS only starts programs with a signature. This one has no name in it, so macOS still warns after a download.
if (process.platform === 'darwin') execFileSync('codesign', ['--sign', '-', '--force', `build/${name}`]);

const hash = createHash('sha256')
  .update(readFileSync(`build/${name}`))
  .digest('hex');
writeFileSync(`build/${name}.sha256`, `${hash}  ${name}\n`);
console.log(`build/${name}\n${hash}`);
