// Made-up keys, put together here so that no file in this repository holds a text that looks like a real key.
const letters = 'aB3dE5fG7hJ9kL2mN4pQ6rS8tU1vW0xYzTbKdWeXgRiPoNmLqHjFyDcVuZs8a7Q6w5E4r3T2y1U9iMnBvCxZlKjHgFdSaPqOw';
export const some = (n) => letters.slice(0, n);
export const github = 'gh' + 'p_' + some(36);
export const github2 = 'gh' + 'p_' + some(37).slice(1);
export const anthropic = 'sk-' + 'ant-api03-' + some(80);
export const openai = 'sk-' + 'proj-' + some(60);
export const aws = 'AK' + 'IA' + 'QWERTZUIOP234567';
export const google = 'AI' + 'za' + some(35);
export const stripe = 'sk_' + 'live_' + some(24);
export const slack = 'xox' + 'b-' + '482910375566-' + some(24);
export const telegram = '123456789:' + 'AA' + some(33);
export const pem = (nl) =>
  ['-----BEGIN RSA ' + 'PRIVATE KEY-----', some(64), some(64), '-----END RSA ' + 'PRIVATE KEY-----'].join(nl);
