import type { Secret } from './types.js';

interface Rule {
  id: string;
  name: string;
  /** Plain texts to look for first. Searching for them is much faster than running the pattern. */
  hints: string[];
  /** Starts with one of the hints. The secret is group 1, or the whole match. */
  pattern: RegExp;
  replaceAt?: string;
}

const rule = (id: string, name: string, hints: string[], pattern: RegExp, replaceAt?: string): Rule => ({
  id,
  name,
  hints,
  pattern,
  ...(replaceAt ? { replaceAt } : {}),
});

/** Secrets that can be recognised by their own shape, wherever they appear. */
const SHAPES: Rule[] = [
  rule(
    'anthropic-key',
    'Anthropic key',
    ['sk-ant-'],
    /sk-ant-[A-Za-z0-9_-]{32,}/g,
    'https://console.anthropic.com/settings/keys',
  ),
  rule(
    'openai-key',
    'OpenAI key',
    ['sk-proj-', 'sk-svcacct-', 'sk-admin-', 'T3BlbkFJ'],
    /sk-(?:(?:proj|svcacct|admin)-[A-Za-z0-9_-]{32,}|[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20})/g,
    'https://platform.openai.com/api-keys',
  ),
  rule(
    'openrouter-key',
    'OpenRouter key',
    ['sk-or-v1-'],
    /sk-or-v1-[a-f0-9]{64}/g,
    'https://openrouter.ai/settings/keys',
  ),
  rule(
    'github-token',
    'GitHub token',
    ['ghp_', 'gho_', 'ghu_', 'ghs_', 'ghr_', 'github_pat_'],
    /gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{60,255}/g,
    'https://github.com/settings/tokens',
  ),
  rule(
    'gitlab-token',
    'GitLab token',
    ['glpat-'],
    /glpat-[A-Za-z0-9_-]{20,}(?:\.[a-z0-9.]{2,})?/g,
    'https://gitlab.com/-/user_settings/personal_access_tokens',
  ),
  rule(
    'aws-key-id',
    'AWS access key ID',
    ['AKIA', 'ASIA'],
    /A[KS]IA[A-Z2-7]{16}/g,
    'https://console.aws.amazon.com/iam/home#/security_credentials',
  ),
  rule(
    'google-key',
    'Google API key',
    ['AIza'],
    /AIza[A-Za-z0-9_-]{35}/g,
    'https://console.cloud.google.com/apis/credentials',
  ),
  rule(
    'google-client-secret',
    'Google client secret',
    ['GOCSPX-'],
    /GOCSPX-[A-Za-z0-9_-]{28}/g,
    'https://console.cloud.google.com/apis/credentials',
  ),
  rule(
    'slack-token',
    'Slack token',
    ['xoxb-', 'xoxp-', 'xoxa-', 'xoxr-', 'xoxs-', 'xapp-'],
    /x(?:ox[bpars]|app)-[A-Za-z0-9-]{20,}/g,
    'https://api.slack.com/apps',
  ),
  rule(
    'slack-webhook',
    'Slack webhook',
    ['hooks.slack.com/services/'],
    /hooks\.slack\.com\/services\/T[A-Za-z0-9]+\/B[A-Za-z0-9]+\/[A-Za-z0-9]{20,}/g,
    'https://api.slack.com/apps',
  ),
  rule('discord-webhook', 'Discord webhook', ['/api/webhooks/'], /\/api\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{60,}/g),
  rule(
    'stripe-key',
    'Stripe key',
    ['sk_live_', 'rk_live_', 'sk_test_', 'rk_test_', 'whsec_'],
    /(?:[rs]k_(?:live|test)_[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{32,})/g,
    'https://dashboard.stripe.com/apikeys',
  ),
  rule('npm-token', 'npm token', ['npm_'], /npm_[A-Za-z0-9]{36}/g, 'https://www.npmjs.com/settings/~/tokens'),
  rule(
    'pypi-token',
    'PyPI token',
    ['pypi-AgE'],
    /pypi-AgE[A-Za-z0-9_-]{50,}/g,
    'https://pypi.org/manage/account/token/',
  ),
  rule(
    'huggingface-token',
    'Hugging Face token',
    ['hf_'],
    /hf_[A-Za-z0-9]{34,}/g,
    'https://huggingface.co/settings/tokens',
  ),
  rule('groq-key', 'Groq key', ['gsk_'], /gsk_[A-Za-z0-9]{48,}/g, 'https://console.groq.com/keys'),
  rule('xai-key', 'xAI key', ['xai-'], /xai-[A-Za-z0-9]{70,}/g, 'https://console.x.ai'),
  rule(
    'replicate-token',
    'Replicate token',
    ['r8_'],
    /r8_[A-Za-z0-9]{37}/g,
    'https://replicate.com/account/api-tokens',
  ),
  rule(
    'sendgrid-key',
    'SendGrid key',
    ['SG.'],
    /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/g,
    'https://app.sendgrid.com/settings/api_keys',
  ),
  rule(
    'shopify-token',
    'Shopify token',
    ['shpat_', 'shpca_', 'shppa_', 'shpss_'],
    /shp(?:at|ca|pa|ss)_[a-fA-F0-9]{32}/g,
  ),
  rule(
    'digitalocean-token',
    'DigitalOcean token',
    ['dop_v1_', 'doo_v1_', 'dor_v1_'],
    /do[por]_v1_[a-f0-9]{64}/g,
    'https://cloud.digitalocean.com/account/api/tokens',
  ),
  rule(
    'docker-token',
    'Docker token',
    ['dckr_pat_'],
    /dckr_pat_[A-Za-z0-9_-]{27,}/g,
    'https://app.docker.com/settings/personal-access-tokens',
  ),
  rule(
    'supabase-token',
    'Supabase token',
    ['sbp_', 'sb_secret_'],
    /sbp_[a-f0-9]{40}|sb_secret_[A-Za-z0-9_-]{30,}/g,
    'https://supabase.com/dashboard/account/tokens',
  ),
  rule(
    'linear-key',
    'Linear key',
    ['lin_api_'],
    /lin_api_[A-Za-z0-9]{40}/g,
    'https://linear.app/settings/account/security',
  ),
  rule('notion-token', 'Notion token', ['ntn_'], /ntn_[A-Za-z0-9]{43,}/g, 'https://www.notion.so/profile/integrations'),
  rule('postman-key', 'Postman key', ['PMAK-'], /PMAK-[a-f0-9]{24}-[a-f0-9]{34}/g),
  rule('telegram-token', 'Telegram bot token', [':AA'], /:AA[A-Za-z0-9_-]{33}(?![A-Za-z0-9_-])/g),
  rule(
    'private-key',
    'Private key',
    ['-----BEGIN '],
    /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----(?:(?!-----)[A-Za-z0-9+/=\s\\nr:,.-]){100,8000}-----END (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----/g,
  ),
  rule(
    'url-password',
    'Password in a web address',
    ['://'],
    /:\/\/[^\s:/@"'\\<>]{0,64}:([^\s/@"'\\<>]{3,200})@[\w.-]+/dg,
  ),
];

const NAMES =
  'pass(?:word|wd|phrase|code)?|pwd|pw|secret|token|api[_-]?key|access[_-]?key|secret[_-]?key|private[_-]?key|auth[_-]?key|credentials?';
const SENSITIVE_NAME = new RegExp(`(?:^|[_.-]|(?<=[a-z0-9]))(?:${NAMES})$`, 'i');
const VALUE = `(?:"([^"\\n]{4,})"|'([^'\\n]{4,})'|([^\\s"'\`;|&<>\\\\]{4,}))`;

interface ContextRule {
  id: string;
  name: string;
  pattern: RegExp;
}

/** Secrets that can only be recognised by the words around them. */
const CONTEXT: ContextRule[] = [
  { id: 'bearer-token', name: 'Login token', pattern: /\bBearer\s+()()([A-Za-z0-9._~+/=-]{12,})/dgi },
  { id: 'basic-login', name: 'Login and password', pattern: /\bBasic\s+()()([A-Za-z0-9+/]{8,}={0,2})/dg },
  {
    id: 'header-key',
    name: 'Key in a header',
    pattern: /\b(?:x-api-key|api-key|x-auth-token|private-token)\s*:\s*()()([^\s"'\\]{8,})/dgi,
  },
  {
    id: 'curl-login',
    name: 'Password in a curl command',
    pattern: /\bcurl\b[^\n|;]{0,500}?\s(?:-u|--user)[\s=]*["']?[^\s:"']+:()()([^\s"'\\]{3,})/dg,
  },
  { id: 'ssh-password', name: 'SSH password', pattern: new RegExp(`\\bsshpass\\s+-p\\s*${VALUE}`, 'dg') },
  {
    id: 'database-password',
    name: 'Database password',
    pattern: new RegExp(`\\b(?:mysql|mysqldump|mysqladmin|mariadb)\\b[^\\n|;]{0,300}?\\s-p${VALUE}`, 'dg'),
  },
  {
    id: 'command-password',
    name: 'Password or key in a command',
    pattern: new RegExp(`(?:^|\\s)--?(?:[a-z0-9-]{0,40}-)?(?:${NAMES})(?:\\s+|=)${VALUE}`, 'dgi'),
  },
  {
    id: 'named-secret',
    name: 'Password or key',
    pattern: new RegExp(
      `(?<![A-Za-z0-9_.$-])\\$?(?:env:)?["']?([A-Za-z0-9_.-]{0,60}?(?:${NAMES}))["']?\\s*(?:=|:(?!:))\\s*${VALUE}`,
      'dgi',
    ),
  },
];

const SAMPLE_WORDS =
  /example|placeholder|your[_-]|[_-]here$|change[_-]?me|dummy|redacted|removed|\bfake|^(?:x+|\*+|\.+|0+|test|string|none|null|undefined|true|false|password|passwd|pass|secret|token|value|foobar|required|optional)$|x{6,}|\*{3,}|\.{3}|\u2026|1234567890|abcdefgh/i;

/** True for values that stand in for a secret: variables, templates and sample words. */
export function isPlaceholder(value: string): boolean {
  const v = value.trim();
  return (
    v.length < 3 ||
    /[$%]\{|\{\{|^\$|\$\(|^%\w+%$|^`|^<|^\[|^\{|^@|^!/.test(v) ||
    /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(v) || // the name of a variable
    /^(?:process\.env|import\.meta|os\.environ|os\.getenv|getenv|env[.(]|secrets\.)/i.test(v) ||
    /^(?:~|\.{1,2})?(?:\/[A-Za-z0-9_.-]+){2,}$/.test(v) || // a path to a file
    /^[*:]+\)?$/.test(v) ||
    SAMPLE_WORDS.test(v)
  );
}

/** True when a setting with this name usually holds a secret, such as `DB_PASSWORD`. */
export function isSensitiveName(name: string): boolean {
  return name !== 'PWD' && name !== 'OLDPWD' && SENSITIVE_NAME.test(name);
}

const isWord = (code: number): boolean =>
  (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;

/** The character before a token must not be part of it. In saved chats, `\n` is written as two characters. */
function startsClean(text: string, at: number): boolean {
  if (at === 0 || !isWord(text.charCodeAt(at - 1))) return true;
  return at > 1 && text[at - 2] === '\\' && 'nrt'.includes(text[at - 1]!);
}

/** Names that are reserved for samples and tests. */
const SAMPLE_HOST = /[@.](?:example\.(?:com|org|net)|example|test|invalid|localhost)\.?$/i;
const LOCAL_HOST =
  /@(?:localhost|127\.[\d.]+|0\.0\.0\.0|host|hostname|db|database|postgres|mysql|redis|mongo|mongodb|server|proxy)(?![\w.-])/i;

const pairAt = (text: string, i: number): number => ((text.charCodeAt(i) << 8) | text.charCodeAt(i + 1)) & 0xffff;

/** For each pair of letters: the hints that have it at their start (`at` 0) or one letter later (`at` 1). */
const HINTS_BY_PAIR: { hint: string; at: number }[][] = [];
for (const hint of SHAPES.flatMap((r) => r.hints)) {
  for (const at of [0, 1]) (HINTS_BY_PAIR[pairAt(hint, at)] ??= []).push({ hint, at });
}
const PAIRS = Uint8Array.from({ length: 0x10000 }, (_, i) => (HINTS_BY_PAIR[i] ? 1 : 0));

/**
 * Finds which hints a text holds, in one pass. Chats can be over 100 MB, and one search per hint is too slow.
 *
 * It looks at every second pair of letters. A hint has three letters or more, so its first or second pair is seen.
 */
function hintsIn(text: string): Set<string> {
  const found = new Set<string>();
  for (let i = 0; i < text.length - 1; i += 2) {
    const pair = pairAt(text, i);
    if (PAIRS[pair] === 0) continue;
    for (const { hint, at } of HINTS_BY_PAIR[pair]!) {
      if (i >= at && text.startsWith(hint, i - at)) found.add(hint);
    }
  }
  return found;
}

function shapes(text: string, strict: boolean): Secret[] {
  const found: Secret[] = [];
  const hints = hintsIn(text);
  for (const r of SHAPES) {
    if (!r.hints.some((h) => hints.has(h))) continue;
    for (const m of text.matchAll(r.pattern)) {
      let start = m.index;
      let value = m[0];
      if (r.id === 'url-password') {
        value = m[1]!;
        start = m.indices![1]![0];
        if (/^(?:user|admin|root|postgres|guest|pass\w{0,4}|pwd|token|key|secret|port|\d{2,5})$/i.test(value)) continue;
        if (strict && (LOCAL_HOST.test(m[0]) || SAMPLE_HOST.test(m[0]))) continue;
      } else if (r.id === 'telegram-token') {
        const id = /\d{8,10}$/.exec(text.slice(Math.max(0, start - 10), start));
        if (!id) continue;
        start -= id[0].length;
        value = id[0] + value;
      } else if (r.id !== 'slack-webhook' && r.id !== 'discord-webhook' && r.id !== 'private-key') {
        // Pictures saved as text hold every short mix of letters somewhere, but always inside a longer word.
        if (!startsClean(text, start) || isWord(text.charCodeAt(start + value.length))) continue;
      }
      if (isPlaceholder(value)) continue;
      // Sample keys in documents often repeat a few characters.
      if (r.id !== 'url-password' && new Set(value).size < 10) continue;
      found.push(make(r, value, start, r.hints));
    }
  }
  return found;
}

function make(r: Pick<Rule, 'id' | 'name' | 'replaceAt'>, value: string, start: number, hints?: string[]): Secret {
  const prefix = r.id === 'url-password' ? undefined : hints?.find((h) => value.startsWith(h));
  const masked = r.id === 'private-key' ? '' : prefix ? `${prefix}...${value.slice(-4)}` : '********';
  return {
    id: r.id,
    name: r.name,
    masked,
    ...(r.replaceAt ? { replaceAt: r.replaceAt } : {}),
    start,
    end: start + value.length,
  };
}

function context(text: string): Secret[] {
  const found: Secret[] = [];
  for (const r of CONTEXT) {
    for (const m of text.matchAll(r.pattern)) {
      const named = r.id === 'named-secret';
      if (named && !isSensitiveName(m[1]!)) continue;
      const first = named ? 2 : 1;
      const group = [first, first + 1, first + 2].find((g) => m[g]);
      if (!group) continue;
      let value = m[group]!;
      const start = m.indices![group]![0];
      // A saved command ends in `)` or `:*)`, which is not part of the password.
      if (group === first + 2) value = value.replace(/(?::\*|\*)?\)$/, '').replace(/[,;]+$/, '');
      if (value.length < 4 || isPlaceholder(value)) continue;
      if (named && (/\s/.test(value) || value.length < 6 || /^[\w.]+\(/.test(value))) continue;
      // Plain words are normal in notes ("token: required"), so a named value needs a digit or a symbol.
      if (named && /^[A-Za-z]+$/.test(value) && value.length < 16 && !/=/.test(m[0])) continue;
      if (r.id === 'basic-login' && !/^[\x20-\x7e]+:[\x20-\x7e]+$/.test(decode(value))) continue;
      found.push(make(r, value, start));
    }
  }
  return found;
}

function decode(value: string): string {
  try {
    return atob(value);
  } catch {
    return '';
  }
}

/** Keeps the first of two results that cover the same characters. */
function withoutOverlaps(secrets: Secret[]): Secret[] {
  const kept: Secret[] = [];
  for (const s of secrets) if (!kept.some((k) => s.start < k.end && k.start < s.end)) kept.push(s);
  return kept.sort((a, b) => a.start - b.start);
}

/** Finds passwords, keys and tokens in a text. */
export function findSecrets(text: string): Secret[] {
  return withoutOverlaps([...shapes(text, false), ...context(text)]);
}

/** Finds only secrets with a known shape. Used for long chats, where words like "password:" are common. */
export function findKnownSecrets(text: string): Secret[] {
  return withoutOverlaps(shapes(text, true));
}

/** Treats a whole value as a secret, because the name next to it says so. */
export function wholeSecret(value: string): Secret | undefined {
  if (value.length < 4 || isPlaceholder(value)) return undefined;
  return make({ id: 'named-secret', name: 'Password or key' }, value, 0);
}

/** Writes `[removed]` over every secret in a text. */
export function hideSecrets(text: string, secrets: Secret[] = findSecrets(text)): string {
  let out = '';
  let at = 0;
  for (const s of secrets) {
    out += text.slice(at, s.start) + '[removed]';
    at = s.end;
  }
  return out + text.slice(at);
}
