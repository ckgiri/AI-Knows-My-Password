import { homedir } from 'node:os';
import { createInterface } from 'node:readline';
import { guide } from './cli-guide.js';
import { run, type Io } from './cli-run.js';

/** Starts the questions when there is nothing else to do, and the normal command otherwise. */
export async function start(args: string[], program: boolean): Promise<number> {
  const io: Io = {
    out: (text) => process.stdout.write(text + '\n'),
    err: (text) => process.stderr.write(text + '\n'),
    ...(program ? { hookCommand: `"${process.execPath.replaceAll('\\', '/')}" --staged` } : {}),
  };
  const guided = args[0] === '--guide' || (program && args.length === 0);
  if (!guided) return run(args, io);

  const lines = createInterface({ input: process.stdin, output: process.stdout });
  // Answers can come before the question, for example from a file. Without any answer left, the answer is empty.
  const waiting: string[] = [];
  let closed = false;
  let answer: ((line: string) => void) | undefined;
  lines.on('line', (line) => {
    const give = answer;
    answer = undefined; // One line is one answer, also when many lines arrive together.
    if (give) give(line);
    else waiting.push(line);
  });
  lines.on('close', () => {
    closed = true;
    answer?.('');
  });
  const ask = async (question: string): Promise<string> => {
    process.stdout.write(question);
    return waiting.shift() ?? (closed ? '' : new Promise<string>((done) => (answer = done)));
  };
  try {
    // A program opened with a double click starts in a folder like Downloads, which is not a project.
    return await guide({ ...io, cwd: homedir(), ask });
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    return 2;
  } finally {
    // The window of a program closes at once, so wait until the person has read everything.
    if (program) await ask('\nPress Enter to close.');
    lines.close();
  }
}
