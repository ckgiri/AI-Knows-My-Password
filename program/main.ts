import { start } from '../src/cli-app.js';

// The first two values are the program itself.
void start(process.argv.slice(2), true).then((code) => {
  process.exitCode = code;
});
