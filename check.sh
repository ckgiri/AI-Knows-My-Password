#!/bin/sh
# Downloads AI Knows My Password for macOS or Linux, checks the download, runs it and deletes it again.
# Usage: curl -fsSL https://raw.githubusercontent.com/ckgiri/AI-Knows-My-Password/main/check.sh | sh
set -eu

main() {
  case "$(uname -s)" in
    Darwin) system=macOS ;;
    Linux) system=Linux ;;
    *) echo "This is for macOS and Linux. On Windows, download the .exe file." >&2; exit 2 ;;
  esac
  case "$(uname -m)" in
    arm64 | aarch64) chip=arm64 ;;
    x86_64 | amd64) chip=x64 ;;
    *) echo "There is no program for this kind of computer ($(uname -m))." >&2; exit 2 ;;
  esac
  file="AI-Knows-My-Password-$system-$chip"
  from="${AIKMP_FROM:-https://github.com/ckgiri/AI-Knows-My-Password/releases/latest/download}"

  folder="$(mktemp -d)"
  trap 'rm -rf "$folder"' EXIT
  trap 'exit 130' INT TERM
  cd "$folder"
  echo "Downloading $file (about 100 MB)..."
  curl -fL --progress-bar -o "$file" "$from/$file"
  curl -fsSL -o "$file.sha256" "$from/$file.sha256"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "$file.sha256" >/dev/null
  else
    shasum -a 256 -c "$file.sha256" >/dev/null
  fi || { echo "The download is damaged. Please try again." >&2; exit 2; }
  chmod +x "$file"

  # The script itself comes through a pipe, so answers have to come from the keyboard.
  if [ -r /dev/tty ] && (: </dev/tty) 2>/dev/null; then
    "./$file" "$@" </dev/tty
  else
    "./$file" "$@"
  fi
}

main "$@"
