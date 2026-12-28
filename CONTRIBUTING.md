# Contributing

Thanks for helping. Small, focused pull requests are the easiest to review.

**Never put a real key in an issue, a test or a commit.** Tests use made-up keys from [test/keys.js](test/keys.js), which are put together while the test runs.

## Good first contributions

- **A new kind of key:** add it to `SHAPES` in [src/detect.ts](src/detect.ts), with a test. The pattern has to start with one of its hints.
- **A false alarm or a missed secret:** add the smallest text that shows it to [test/detect.test.js](test/detect.test.js), then fix it.
- **A file of an AI coding tool:** add it to [src/files.ts](src/files.ts), with a link to the tool's documentation in the pull request.

## Project layout

- `src/detect.ts`: finds secrets in a text.
- `src/files.ts`: which file belongs to which tool.
- `src/check.ts`: reads and cleans one file.
- `src/json.ts`: reads JSON with positions, so one value can change and the rest stays the same.
- `src/cli-*.ts`: the command line, the file search and git. Only `cli*` files may import `node:*` modules.
- `src/cli-guide.ts`: the questions for people who do not use commands.
- `web/`: the web page. `npm run build:page` puts it into `docs/index.html`, which GitHub Pages shows.
- `program/`: the program file. `npm run build:program` makes it for your own system, with Node.js 24 on Linux, and 25.5 or newer elsewhere.
- `check.sh`: downloads and starts the program on macOS and Linux.

Two rules matter most. The output never shows a whole secret. Cleaning never makes a tool allow more than before.

## Setup

```sh
git clone https://github.com/ckgiri/AI-Knows-My-Password.git
cd AI-Knows-My-Password
npm install
npm test
```

`npm run check` runs lint, formatting, types, tests with coverage, and package checks. `npm run format` fixes formatting.

## Releasing

1. Update the version in `package.json` and add a section to `CHANGELOG.md`.
2. Commit, then push a tag such as `v1.0.1`. The release workflow builds the programs, creates the GitHub release and publishes to npm.
