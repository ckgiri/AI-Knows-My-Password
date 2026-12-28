# Changelog

## 1.0.1 (2026-12-29)

- The Linux program now starts on systems without the library `libatomic`, such as a plain Ubuntu.

## 1.0.0 (2026-12-29)

First release.

- Finds passwords, API keys and tokens in the settings, saved commands, tool servers, instructions and chats of Claude Code, Codex, Cursor and Gemini.
- Checks the home folder, the current project, and the projects that Claude Code and Codex remember.
- `--fix` deletes saved commands, `--fix-servers` puts variables in tool server settings, and `--fix-chats` hides secrets in chats.
- `--staged` and `--hook` check commits, and `--history` checks old versions in git.
- A web page that checks a folder without installing anything, and sends nothing.
- Programs for Windows, macOS and Linux that need no Node.js, and ask simple questions before each change.
- Text and JSON output that never shows a whole secret.
- `findSecrets()`, `hideSecrets()`, `checkFile()` and `cleanFile()` for use in code.
- No dependencies and no network requests.
