<div align="center">

<img src="https://raw.githubusercontent.com/ckgiri/AI-Knows-My-Password/main/assets/banner.svg" alt="AI Knows My Password: find and remove passwords saved by AI coding tools" width="100%">

# AI Knows My Password

### Your AI coding tool may have saved your passwords. Find them and remove them.

For **Claude Code**, **Codex**, **Cursor** and **Gemini**. Free, private, and made for everyone.

[![CI](https://github.com/ckgiri/AI-Knows-My-Password/actions/workflows/ci.yml/badge.svg)](https://github.com/ckgiri/AI-Knows-My-Password/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## [👉 Check my computer now](https://ckgiri.github.io/AI-Knows-My-Password/)

Opens in your browser. Nothing to install, and nothing is sent.

[Why it happens](#-why-does-this-happen) · [Remove them](#-remove-the-passwords) · [Stay safe](#-stay-safe) · [Questions](#-questions) · [For developers](DEVELOPERS.md)

</div>

---

## 🔍 How to check

1. Open the **[check page](https://ckgiri.github.io/AI-Knows-My-Password/)** on your computer.
2. Pick your AI tool, and follow the three short steps on the page.
3. See what was found. Passwords are never shown in full.

<p align="center"><img src="https://raw.githubusercontent.com/ckgiri/AI-Knows-My-Password/main/assets/result.png" alt="The check page shows two results: a GitHub token and a password, each with the file where it was found" width="560"></p>

## 🤔 Why does this happen?

Imagine your AI tool asks to run a command that has your password in it:

```
Log in to the shop database with the password sunflower42
```

You click **"Yes, and don't ask again"**. To remember your answer, the tool saves the whole command in a file. Your password is now in that file too.

Your chats are saved as well. If you ever pasted a password into a chat, it is probably still on your computer.

**Why is that a problem?** Many people share their project files online without knowing what is inside. Security company GitGuardian found **31,088 different passwords and keys** in just one kind of Claude Code file on GitHub. **5,343 of them still worked** when they were found. ([Source](https://blog.gitguardian.com/claude-code-settings-local-json-secrets-docker-hub/))

## 🧹 Remove the passwords

**First, change every password or key that was found.** Somebody may already have seen it. The check page gives you a link for most kinds of keys.

Then use the free program to remove the old ones. It checks all four AI tools at once, and it asks you before it removes anything.

### Windows

1. **[Download the program](https://github.com/ckgiri/AI-Knows-My-Password/releases/latest/download/AI-Knows-My-Password-Windows-x64.exe)** and open it.
2. If Windows shows a blue warning, click **More info**, then **Run anyway**. ([Why?](#-questions))
3. Answer each question with **yes** or **no**.

### Mac and Linux

1. Open **Terminal**. On a Mac, press Command + Space, type `Terminal` and press Enter.
2. Paste this line and press Enter:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/ckgiri/AI-Knows-My-Password/main/check.sh | sh
   ```

3. Answer each question with **yes** or **no**.

> [!TIP]
> Not sure about a question? Say **no**. Nothing changes, and you can run the program again at any time.

## 🔒 Stay safe

- **Do not paste passwords into an AI chat.** Chats are saved on your computer.
- **Look before you click "don't ask again".** If you see a password in the command, choose the normal "Yes".
- **Check again once a month**, and before you share a project.

## 📖 Words you may see

| Word                    | What it means                                                          |
| ----------------------- | ---------------------------------------------------------------------- |
| **Key** or **token**    | A long password that programs use, for example `ghp_...` for GitHub.   |
| **Saved command**       | A command that your AI tool may run without asking you again.          |
| **Tool settings (MCP)** | Settings that let your AI tool use other services, such as a database. |
| **Repository**          | A project folder that is shared on a site like GitHub.                 |

## ❓ Questions

**Do you see my passwords?**<br>
No. Everything happens on your computer, and nothing is sent. You can turn off your internet before you check.

**My browser asks if I want to upload files. Is that safe?**<br>
Yes. Browsers use the word "upload" when a page reads a folder. This page is built so that the browser blocks it from sending anything.

**Why does Windows show a warning?**<br>
The program is new, and it has no paid signature. If you do not want to run it, the check page still shows you which files to open.

**Can the web page remove the passwords too?**<br>
No. Browsers do not let web pages change these files, so you need the program for that.

**Will my AI tool still work?**<br>
Yes. It may ask you again before it runs some commands. A cleaned chat may not open again in the AI tool. The program warns you before it changes tool settings (MCP), because those need one more step from you.

**It found something that is not a real password.**<br>
That can happen, because made-up examples can look real. You can ignore it.

**It found nothing. Am I safe?**<br>
Probably, but no program can find every password.

**Can I get a removed password back?**<br>
No. Keep passwords you still need in a password manager first.

## 👩‍💻 For developers

Check every commit, check old versions in git, use it in GitHub Actions, or run it with `npx ai-knows-my-password`. Everything is in [DEVELOPERS.md](DEVELOPERS.md).

## 🤝 Help this project

- ⭐ Give it a star, so that more people find it.
- 💬 Tell a friend who uses AI coding tools.
- 🐛 Something wrong or unclear? [Tell us here](https://github.com/ckgiri/AI-Knows-My-Password/issues/new/choose), but never paste a real password.
- 🛠️ Want to change the code? Read [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Free to use under the [MIT license](LICENSE). This is an independent project. It is not made or approved by Anthropic, OpenAI, Cursor or Google.
