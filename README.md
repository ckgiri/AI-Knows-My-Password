<div align="center">

<img src="https://raw.githubusercontent.com/ckgiri/AI-Knows-My-Password/main/assets/banner.svg" alt="AI Knows My Password: find and remove passwords saved by AI coding tools" width="100%">

# AI Knows My Password

### Does yours? Check now, for free

Claude Code, Codex, Cursor and Gemini save your commands, settings and chats on your computer.<br>
Your passwords and API keys are often in there too. This tool finds them and removes them.

[![npm version](https://img.shields.io/npm/v/ai-knows-my-password?color=cb3837&logo=npm)](https://www.npmjs.com/package/ai-knows-my-password)
[![CI](https://github.com/ckgiri/AI-Knows-My-Password/actions/workflows/ci.yml/badge.svg)](https://github.com/ckgiri/AI-Knows-My-Password/actions/workflows/ci.yml)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[Check now](#-check-now) · [For developers](#-for-developers) · [Why it happens](#-why-it-happens) · [Clean up](#-clean-up) · [Stop it](#-stop-it-from-happening-again) · [What it checks](#-what-it-checks) · [FAQ](#-faq)

</div>

---

## 🔍 Check now

You do not need to know anything about programming.

### 🌐 In your browser, nothing to install

**[Open the check page](https://ckgiri.github.io/AI-Knows-My-Password/)**, choose the folder of your AI tool, and see what is in there. It works in Chrome, Edge, Firefox and Safari on a computer.

The page can only look. Browsers do not let a web page change these files, so use the program below to clean up.

### 💻 With the free program: check everything and clean up

**Windows**

1. [Download the program](https://github.com/ckgiri/AI-Knows-My-Password/releases/latest/download/AI-Knows-My-Password-Windows-x64.exe) and open it.
2. Windows may say "Windows protected your PC", because the program is new and has no paid signature. Click **More info**, then **Run anyway**.
3. Answer the questions with yes or no.

**Mac and Linux**

1. Open the Terminal app. On a Mac, press Command + Space, type "Terminal" and press Enter.
2. Paste this line and press Enter:

```sh
curl -fsSL https://raw.githubusercontent.com/ckgiri/AI-Knows-My-Password/main/check.sh | sh
```

3. Answer the questions with yes or no. The program is deleted when you are done.

This is what you see:

```
Found 2 passwords or keys, saved in 4 places:

  1. GitHub token ghp_...x9Qz
     Claude Code, saved command
  2. npm token npm_...7Rk2
     Codex, saved chat, and 2 more places

Delete 1 saved command with a password? The AI tool will ask you again next time.
Type yes or no:
```

> [!NOTE]
> **Your passwords stay on your computer.** The page and the program send nothing, and they never show a whole password. Nothing changes before you say yes.

## 👩‍💻 For developers

The same program has commands. With [Node.js](https://nodejs.org) 20 or newer, you can also run it from npm:

```sh
npx ai-knows-my-password
```

It checks your home folder, the current project, and every project that Claude Code or Codex remembers. It needs no settings, has no dependencies, and changes nothing without a `--fix` option.

Without Node.js, use the program file in the same way, for example `./AI-Knows-My-Password-Linux-x64 --project`.

## 🤔 Why it happens

Your AI coding tool asks to run a command:

```sh
PGPASSWORD=my-real-password psql -h db.shop.com
```

You choose **"Yes, and don't ask again"**. The tool now saves the whole command, with the password, in a settings file. If that file is committed and pushed, everyone who can see the repository can read it.

GitGuardian looked for this in public GitHub repositories from January 2025 to November 2026. In one Claude Code file, `.claude/settings.local.json`, they found:

- **31,088** different secrets
- in **23,276** repositories
- **5,343** of them still worked when they were found

Source: [GitGuardian, November 2026](https://blog.gitguardian.com/claude-code-settings-local-json-secrets-docker-hub/).

Chats have the same problem. Everything a tool reads or prints is written to a plain text file, as [the Claude Code documentation explains](https://code.claude.com/docs/en/claude-directory).

## 🧹 Clean up

The program asks you before each step. Developers can use these commands instead.

> [!IMPORTANT]
> **Change the password or key first.** If it was ever pushed, somebody may already have it. Deleting it from a file does not make it safe again. The tool prints a link to the right page for most kinds of keys.

| Command         | What it changes                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `--fix`         | Deletes saved commands that hold a secret. The tool will ask you again next time.                       |
| `--fix-servers` | Replaces secrets in tool server (MCP) settings with a variable, such as `${GITHUB_TOKEN}`.              |
| `--fix-chats`   | Writes `[removed]` over secrets in saved chats. Close the AI tool first. An edited chat may not resume. |

You can use them together:

```sh
npx ai-knows-my-password --fix --fix-servers
```

- **No backup is made**, because a backup would hold the same passwords. Keep a copy of any value you still need, for example in a password manager.
- After `--fix-servers`, set the listed variables before you start the AI tool again. Without them, those servers cannot log in.
- Only the parts with a secret change. Comments, order and spacing stay the same.
- Rules that block or ask are never deleted, because that could allow more than you want. They are only reported.

### Was it pushed to GitHub?

```sh
npx ai-knows-my-password --project --history
```

This also reads old versions of these files, including files you deleted later. If something shows up, change that password now. GitHub explains [how to remove data from git history](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

## 🛡️ Stop it from happening again

**Check every commit.** Run this once in your project:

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

**Three good habits**

1. Never paste a password into a chat. Put it in a variable, and let the command use its name.
2. Before you choose "don't ask again", look for a password in the command.
3. Add `.claude/settings.local.json` to `.gitignore`.

## 📂 What it checks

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

## ⚙️ Options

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

## 🧩 Use it in your code

```js
import { checkFile, findSecrets, hideSecrets } from 'ai-knows-my-password';

hideSecrets('deploy --password hunter42');
// 'deploy --password [removed]'

findSecrets(text); // [{ id, name, masked, start, end }]
checkFile('.claude/settings.local.json', text); // [{ tool, name, masked, line, fix }]
```

The library works in browsers too.

## ❓ FAQ

**Does it send my passwords anywhere?**<br>
No. The program and the page make no network requests after they are downloaded. The page also has a rule that makes the browser block them. You can turn off your internet before you check.

**Why does the browser ask if I want to upload files?**<br>
Browsers use that word whenever a page reads a folder. The files are read on your computer and go nowhere.

**Why does Windows show a warning?**<br>
The program has no paid signature. You can compare the download with the `.sha256` file on the [release page](https://github.com/ckgiri/AI-Knows-My-Password/releases), or use the check page instead.

**It found nothing. Am I safe?**<br>
Probably, but no tool finds everything. A password with a plain name, such as `mode=sunflower`, cannot be recognised.

**It found a sample key from my tests.**<br>
Made-up keys can look real. Leave out that file with `--skip`, or ignore the result.

**Is this a problem of one AI tool?**<br>
No. All four tools save commands, settings or chats as plain text, and all four can use variables instead.

**Does it work on Windows, macOS and Linux?**<br>
Yes.

## 🤝 Help

Missed a key, or found something that is not a secret? [Open an issue](https://github.com/ckgiri/AI-Knows-My-Password/issues/new/choose), and **never paste a real key**. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © CK Giri. This is an independent project. It is not made or approved by Anthropic, OpenAI, Cursor or Google.
