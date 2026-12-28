import { checkFile } from '../src/check.js';
import { knownFile } from '../src/files.js';
import type { Finding } from '../src/types.js';

const MAX_SIZE = 400 * 1024 * 1024;
const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

type System = 'windows' | 'mac' | 'linux';
const agent = navigator.userAgent;
const system: System = /Windows/.test(agent) ? 'windows' : /Mac OS/.test(agent) ? 'mac' : 'linux';
const STEPS: Record<System, string[]> = {
  windows: [
    'Copy this text.',
    'Click "Choose the folder". A window opens.',
    'Paste the text in the "Folder" box and press Enter.',
  ],
  mac: [
    'Copy this text.',
    'Click "Choose the folder". A window opens.',
    'Press Command + Shift + G, paste the text and press Enter.',
  ],
  linux: [
    'Copy this text.',
    'Click "Choose the folder". A window opens.',
    'Press Ctrl + L, paste the text and press Enter.',
  ],
};

const picker = get<HTMLInputElement>('picker');
const pathBox = get<HTMLElement>('path');
const status = get<HTMLElement>('status');
const results = get<HTMLElement>('results');

const el = (tag: string, text = '', className = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
};
const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

function showPath(): void {
  const chosen = document.querySelector<HTMLInputElement>('input[name=tool]:checked')?.value ?? '.claude';
  pathBox.textContent = system === 'windows' ? `%USERPROFILE%\\${chosen}` : `~/${chosen}`;
}

interface Row extends Finding {
  path: string;
}

function show(rows: Row[], checked: number, skipped: string[]): void {
  results.replaceChildren();
  if (!checked) {
    results.append(
      el('h2', 'This folder has no files of an AI coding tool'),
      el('p', 'Choose the folder named .claude, .codex, .cursor or .gemini, or the folder of one of your projects.'),
    );
    return;
  }
  if (!rows.length) {
    results.append(
      el('h2', 'Good news: nothing found', 'good'),
      el('p', `${count(checked, 'file')} checked in this folder.`),
    );
  } else {
    // The same key is often saved many times, so each one is listed once.
    const keys = new Map<string, Row[]>();
    for (const r of rows) {
      const key = r.masked.includes('...') ? `${r.name} ${r.masked}` : `${r.name}\0${r.path}`;
      keys.set(key, [...(keys.get(key) ?? []), r]);
    }
    results.append(
      el('h2', keys.size === 1 ? 'Found 1 password or key' : `Found ${keys.size} passwords or keys`, 'bad'),
      el(
        'p',
        `${count(checked, 'file')} checked. Made-up keys from tests look real too, so not every result has to be a problem.`,
      ),
    );
    const list = el('ul', '', 'keys');
    for (const found of keys.values()) {
      const r = found[0]!;
      const item = el('li');
      const head = el('div', '', 'key');
      head.append(el('strong', r.name), el('code', r.masked || '********'));
      if (r.replaceAt) {
        const link = el('a', 'Change it') as HTMLAnchorElement;
        link.href = r.replaceAt;
        link.target = '_blank';
        link.rel = 'noreferrer';
        head.append(link);
      }
      item.append(head, el('div', `${r.path}, line ${r.line}`, 'where'));
      if (found.length > 1) item.append(el('div', `and ${count(found.length - 1, 'more place')}`, 'where'));
      list.append(item);
    }
    const next = el('ol');
    next.append(
      el('li', 'Change each password or key. Somebody may already have seen it.'),
      el(
        'li',
        'Then remove it from your computer with the free program below. A web page is not allowed to change these files.',
      ),
    );
    results.append(list, el('h3', 'What to do now'), next);
  }
  for (const s of skipped) results.append(el('p', `Not checked: ${s}`, 'where'));
}

async function check(files: File[]): Promise<void> {
  const wanted = files.filter((f) => knownFile(f.webkitRelativePath));
  const rows: Row[] = [];
  const skipped: string[] = [];
  results.replaceChildren();
  let done = 0;
  for (const f of wanted) {
    if (done++ % 10 === 0 || f.size > 5e6) {
      status.textContent = `Checking file ${done} of ${wanted.length}...`;
      await new Promise((next) => setTimeout(next)); // Lets the browser draw the text.
    }
    const path = f.webkitRelativePath;
    try {
      if (f.size > MAX_SIZE) throw new Error('larger than 400 MB');
      for (const r of checkFile(path, await f.text())) rows.push({ ...r, path });
    } catch (error) {
      skipped.push(`${path} (${error instanceof Error ? error.message : 'not readable'})`);
    }
  }
  status.textContent = '';
  show(rows, wanted.length, skipped);
  results.focus();
}

for (const input of document.querySelectorAll('input[name=tool]')) input.addEventListener('change', showPath);
for (const step of STEPS[system]) get('steps').append(el('li', step));
get('choose').addEventListener('click', () => {
  picker.value = '';
  picker.click();
});
picker.addEventListener('change', () => void check([...(picker.files ?? [])]));
get('copy').addEventListener('click', () => {
  void navigator.clipboard.writeText(pathBox.textContent ?? '').then(
    () => (get('copy').textContent = 'Copied'),
    () => getSelection()?.selectAllChildren(pathBox),
  );
  setTimeout(() => (get('copy').textContent = 'Copy'), 2000);
});
for (const part of document.querySelectorAll<HTMLElement>('[data-system]'))
  part.hidden = part.dataset['system'] !== system;
get('all').addEventListener('click', () => {
  for (const part of document.querySelectorAll<HTMLElement>('[data-system]')) part.hidden = false;
  get('all').hidden = true;
});
if (!('webkitdirectory' in picker) || /Android|iPhone|iPad/.test(agent)) get('phone').hidden = false;
showPath();
