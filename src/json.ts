/** A text value in a JSON file, with its position, so that one value can change and the rest stays as it was. */
export interface JsonString {
  path: string[];
  value: string;
  start: number;
  end: number;
  /** For values in a list: the values of that list, in order. */
  list?: JsonList;
  index?: number;
}

export interface JsonList {
  /** `comma` is the position after the comma that follows an item. */
  items: { start: number; end: number; value?: string; comma?: number }[];
}

/** Reads JSON with comments and trailing commas. Throws when the text is not valid. */
export function readJson(text: string): JsonString[] {
  const found: JsonString[] = [];
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  const fail = (): never => {
    throw new SyntaxError(`Not valid JSON at position ${i}`);
  };
  const space = (): void => {
    for (;;) {
      while (/\s/.test(text[i] ?? '')) i++;
      if (text.startsWith('//', i)) {
        const end = text.indexOf('\n', i);
        i = end < 0 ? text.length : end;
      } else if (text.startsWith('/*', i)) {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) fail();
        i = end + 2;
      } else return;
    }
  };
  const string = (): string => {
    if (text[i] !== '"') fail();
    const start = i++;
    while (text[i] !== '"') {
      if (i >= text.length) fail();
      i += text[i] === '\\' ? 2 : 1;
    }
    i++;
    return JSON.parse(text.slice(start, i)) as string;
  };
  const value = (path: string[], list?: JsonList): void => {
    space();
    const start = i;
    if (text[i] === '"') {
      const v = string();
      found.push({ path, value: v, start, end: i, ...(list ? { list, index: list.items.length } : {}) });
      list?.items.push({ start, end: i, value: v });
      return;
    }
    if (text[i] === '{') {
      i++;
      for (space(); text[i] !== '}'; space()) {
        const key = string();
        space();
        if (text[i++] !== ':') fail();
        value([...path, key]);
        space();
        if (text[i] === ',') i++;
        else if (text[i] !== '}') fail();
      }
      i++;
    } else if (text[i] === '[') {
      i++;
      const items: JsonList = { items: [] };
      for (space(); text[i] !== ']'; space()) {
        value([...path, String(items.items.length)], items);
        space();
        if (text[i] === ',') items.items.at(-1)!.comma = ++i;
        else if (text[i] !== ']') fail();
      }
      i++;
    } else {
      const m = /^[\w.+-]+/.exec(text.slice(i, i + 40));
      if (!m) return fail();
      i += m[0].length;
    }
    list?.items.push({ start, end: i });
  };

  value([]);
  space();
  if (i < text.length) fail();
  return found;
}

/** The parts of the text to cut, so that the given items leave the list and the commas stay right. */
export function cutItems(list: JsonList, remove: Set<number>): { start: number; end: number }[] {
  const { items } = list;
  const kept = items.map((_, i) => i).filter((i) => !remove.has(i));
  const lastKept = kept.at(-1);
  const cuts: { start: number; end: number }[] = [];
  for (const i of [...remove].sort((a, b) => a - b)) {
    const item = items[i]!;
    if (lastKept !== undefined && i > lastKept) cuts.push({ start: items[i - 1]!.end, end: item.end });
    else if (i + 1 < items.length) cuts.push({ start: item.start, end: items[i + 1]!.start });
    else cuts.push({ start: item.start, end: item.comma ?? item.end });
  }
  return cuts;
}
