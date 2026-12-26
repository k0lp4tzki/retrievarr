# Review: Program and checks

[← All prompts](../README.md) · [Report](../../docs/reports/round-14.md)

|  |  |
|---|---|
| Part of | Round 14: the English version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:38 (CET) |
| Runtime | 9 min |
| of which thinking | 1 min |
| Answers / tool calls | 14 / 31 |
| Output tokens | 22,457 |

## Prompt

```text
This is an ordinary review of our own open source project before its owner uploads a new state to GitHub. The
project is Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has
Radarr and Sonarr search again for what they no longer look for (missing titles, files that do not match the
quality profile), with limits, waiting times and an emergency stop. The first upload was in German. Now the
whole repository was turned into English: texts, diagrams, screenshot, file names, names of the GitHub checks.
A logo was added, the result of the first run on GitHub was entered, one test was sharpened and one place in
the program that CodeQL had reported was changed. The owner wants complete transparency about how it was made
and tested, so a wrong or embellished statement is a real defect here.

YOUR FOLDER: <workspace>/runde14/program
It is your own copy of the repository as it is to be uploaded. You may run things and add temporary files
there. <workspace>/runde14/german is the German state that is on GitHub now, for comparison. Read it, but do
not change it.

THIS IS KNOWN AND INTENDED
- Prompts and reports of earlier rounds are the original words of the agents. They quote German text and old
  file names, and each page says so.
- The page of the program speaks German and English, and many tests use its German side.
- The figures of runtimes, agents and mutation tests are calculated once more right before the upload. This
  round itself is not in there yet.
- Known limits are listed in SECURITY-CONCEPT.md, section 11.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else above it except <workspace>/runde14/german. No
  git, no installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- You may read public documentation and public source on docs.github.com, github.com,
  raw.githubusercontent.com and bun.sh. Never send anything about this project, its owner or this computer to
  a website, not even as a search term. Do not search this computer for real API keys or personal data outside
  your folder.
- The sign-in is covered elsewhere. Leave it out.
- Your report will be published too. If you come across a private detail, name the place and what kind of
  detail it is, but do not repeat the detail itself, and do not explain how to work it out.
- The computer is busy with other tests at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"). Keep every command and every
  script of your own below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/runde14/program' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: what changed in the program, the tests and the GitHub workflows. Find it with diff between
<workspace>/runde14/german and your folder.
1. src/worker/vault.ts: the file with the secret is now opened once and then judged and read through that
   handle. Is the behaviour the same as before in every case: missing file, missing folder, folder instead of
   file, pipe, empty file, file of zero bytes, file that belongs to somebody else, two programs that start at
   the same moment, on Windows and on Linux? Does anything remain of the race that CodeQL reported
   (js/file-system-race), above all in src/shared/guard.ts? Is the statement about it in
   docs/security-review.md ("What CodeQL found") right, and does it say honestly how small or large the hole
   was?
2. test/robust.test.ts, "may have titles that take very long to compare": in the first run on GitHub the test
   had missed a mistake because its limit was fixed. It now measures the slow way on the spot and expects less
   than half of that. Could it fail on a slow or busy computer although the program is right, or pass although
   it is wrong? Build in the two matching mistakes of dev/prove-tests.ts and try it under load.
3. .github: workflows, ruleset, action. Names of files, jobs, needs, environment and status check were
   translated. Does every reference still fit, in particular the name the ruleset waits for, the called
   workflow of daily.yml and release.yml, "length == 8", and what docs/ci.md says about it? Compare with the
   documentation of GitHub how the check of a job is named.
4. The new entries and changes in dev/prove-tests.ts and dev/sample.ts, src/web/public/logo.svg and style.css:
   does everything fit together, also contrast and the security headers for the logo?
```
