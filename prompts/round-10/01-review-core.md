# Review: Core

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:12 (CET) |
| Runtime | 11 min |
| of which thinking | 4 min |
| Answers / tool calls | 20 / 38 |
| Output tokens | 48,609 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary review of our own open source project before its owner publishes it on GitHub. The project
is Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile), with limits, waiting times and an emergency stop. The folder is the repository exactly as it is to
be published: program, tests, German documentation, reports of earlier review rounds, all prompts, raw data
and GitHub workflows. The owner wants complete transparency about how it was made and tested, so a wrong or
embellished statement is a real defect here.

YOUR FOLDER: <workspace>/pruef5/kern
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef5 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Never send anything about this project, its owner or this computer to a website. Do not search this computer
  for real API keys or personal data outside your folder.
- The sign-in is covered elsewhere. Leave it out.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts,
  one run at a time, and keep your own scripts below a minute. The shell is Git Bash on Windows. Begin each
  command with: cd '<workspace>/pruef5/kern' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the last corrections to the program itself.
aenderungen.diff shows everything that has changed since the last independent round (round 9, report in
docs/pruefberichte/runde-09.md). Its six findings are said to be fixed. The changes are in
src/worker/store.ts, src/worker/searcher.ts and src/web/public/app.js, with tests in test/searcher.test.ts,
test/states.test.ts, test/page.test.ts and test/half-year.test.ts.
1. Is each of the six findings really fixed? Try the scenario of the report against the new code.
2. Did the changes break something else? Think of files that vanish and come back while a loss is open, of
   confirming a loss, of pages that refresh themselves, of messages that must stay, of the focus.
3. test/half-year.test.ts was made less strict in one place (a season search while an episode that is not
   monitored is in the queue). Is that right, or does it hide a real mistake?
4. dev/prove-tests.ts got --part=N/M. Does every mistake belong to exactly one part?
```
