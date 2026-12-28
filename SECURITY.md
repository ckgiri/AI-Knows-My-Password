# Security

This tool has no dependencies and makes no network requests. It only changes files when you use an option that starts with `--fix`, or `--hook`, or when you answer yes to a question of the program. The web page cannot change files, and its Content Security Policy blocks every connection. It never prints a whole secret.

## Reporting a vulnerability

Please report security problems privately through [GitHub's private vulnerability reporting](https://github.com/ckgiri/AI-Knows-My-Password/security/advisories/new), not in a public issue. Output that shows a whole secret is a security problem.

A missed secret or a false alarm is not: please [open a normal issue](https://github.com/ckgiri/AI-Knows-My-Password/issues/new/choose), without the real key.

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.x     | ✅        |
