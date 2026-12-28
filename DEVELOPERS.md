# For developers

This page lists every command, file and option. If you only want to check your computer, the [README](README.md) is enough.

[Start](#start) · [Clean up](#clean-up) · [Git history](#was-it-pushed-to-github) · [Check every commit](#check-every-commit) · [What it checks](#what-it-checks) · [Options](#options) · [Use it in your code](#use-it-in-your-code)

## Start

With [Node.js](https://nodejs.org) 20 or newer:

```sh
npx ai-knows-my-password
```

Without Node.js, use the program file from the [release page](https://github.com/ckgiri/AI-Knows-My-Password/releases) with the same options, for example `./AI-Knows-My-Password-Linux-x64 --project`.

It checks your home folder, the current project, and every project that Claude Code or Codex remembers. It has no dependencies, and it changes nothing without a `--fix` option.

## Clean up

Change the password or key first. Deleting it from a file does not make it safe again.

| Command         | What it changes                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `--fix`         | Deletes saved commands that hold a secret. The tool will ask you again next time.                       |
| `--fix-servers` | Replaces secrets in tool server (MCP) settings with a variable, such as `${GITHUB_TOKEN}`.              |
| `--fix-chats`   | Writes `[removed]` over secrets in saved chats. Close the AI tool first. An edited chat may not resume. |

```sh
npx ai-knows-my-password --fix --fix-servers
```

- **No backup is made**, because a backup would hold the same passwords. Keep a copy of any value you still need, for example in a password manager.
- After `--fix-servers`, set the listed variables before you start the AI tool again. Without them, those servers cannot log in.
- Only the parts with a secret change. Comments, order and spacing stay the same.
- Rules that block or ask are never deleted, because that could allow more than you want. They are only reported.

## Was it pushed to GitHub?

```sh
npx ai-knows-my-password --project --history
```

This also reads old versions of these files, including files you deleted later. If something shows up, change that password now. GitHub explains [how to remove data from git history](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

## Check every commit

Run this once in your project:

```sh
npx ai-knows-my-password --hook
```

A commit now stops when one of these files holds a secret. If you already have a pre-commit hook, it is not changed, and the tool shows the line to add.

**Check on GitHub.** Add this file to your project as `.github/workflows/secrets.yml`:

```yaml
name: Secrets
on: [push, pull_request]
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx --yes ai-knows-my-password --project
```

## What it checks

| Tool            | Settings and saved commands                                                   | Tool servers                  | Chats                                 |
| --------------- | ----------------------------------------------------------------------------- | ----------------------------- | ------------------------------------- |
| **Claude Code** | `.claude/settings*.json`, `~/.claude.json`                                    | `.mcp.json`, `~/.claude.json` | `~/.claude/projects`, `history.jsonl` |
| **Codex**       | `.codex/config.toml`, `.codex/rules`                                          | `.codex/config.toml` ¹        | `~/.codex/sessions`, `history.jsonl`  |
| **Cursor**      | `.cursor/cli.json`, `~/.cursor/cli-config.json`, `~/.cursor/permissions.json` | `.cursor/mcp.json`            | `~/.cursor/projects` ²                |
| **Gemini**      | `.gemini/settings.json`, `.gemini/policies`                                   | `.gemini/settings.json`       | `~/.gemini/tmp`                       |

It also reads instructions: `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.cursorrules`, and your own rules, commands, agents and skills.

¹ Found, but not changed. Codex uses other settings for variables, so use `env_vars` or `bearer_token_env_var` from [its documentation](https://developers.openai.com/codex/mcp).<br>
² Only chats saved as text. Cursor keeps other chats in a database, which this tool cannot read.

### What it finds

- **Keys with a known shape:** Anthropic, OpenAI, OpenRouter, GitHub, GitLab, AWS, Google, Slack, Discord, Stripe, npm, PyPI, Hugging Face, Groq, xAI, Replicate, SendGrid, Shopify, DigitalOcean, Docker, Supabase, Linear, Notion, Postman and Telegram.
- **Private keys**, such as SSH and TLS keys.
- **Passwords in commands and settings:** `DB_PASSWORD=...`, `--password ...`, `curl -u name:...`, `mysql -p...`, `sshpass -p ...`, login headers, and web addresses like `postgres://name:password@host`.

In chats, only keys with a known shape, private keys and passwords in web addresses are reported. Words like "password:" are too common there.

### What it does not check

- **Login files of the tools**, such as `~/.codex/auth.json` and `~/.claude/.credentials.json`. The tools need them to keep you logged in.
- **`.env` files.** They are made for secrets. Just keep them out of git.
- **Copies for undo** in `~/.claude/file-history`. Claude Code deletes old ones by itself.
- **The rest of your code.** Use [Gitleaks](https://github.com/gitleaks/gitleaks) or [TruffleHog](https://github.com/trufflesecurity/trufflehog) for that.

## Options

| Option          | What it does                                                     |
| --------------- | ---------------------------------------------------------------- |
| `--guide`       | Ask simple questions, like the program does.                     |
| `[folder]`      | The project to check. Without it, the current folder.            |
| `--project`     | Check only the project, not your home folder.                    |
| `--staged`      | Check only files in the next git commit.                         |
| `--history`     | Also check old versions in git.                                  |
| `--no-chats`    | Leave out chats, which can be very large.                        |
| `--skip <text>` | Leave out files with this text in their path. Use it many times. |
| `--all`         | Show every result. Normally each group shows 10.                 |
| `--json`        | Print the result as JSON, for other programs.                    |

The exit code is `0` when nothing is found, `1` when secrets are found, and `2` when something went wrong.

## Use it in your code

```js
import { checkFile, findSecrets, hideSecrets } from 'ai-knows-my-password';

hideSecrets('deploy --password hunter42');
// 'deploy --password [removed]'

findSecrets(text); // [{ id, name, masked, start, end }]
checkFile('.claude/settings.local.json', text); // [{ tool, name, masked, line, fix }]
```

The library works in browsers too.
