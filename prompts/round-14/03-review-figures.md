# Review: Figures

[← All prompts](../README.md) · [Report](../../docs/reports/round-14.md)

|  |  |
|---|---|
| Part of | Round 14: the English version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:38 (CET) |
| Runtime | 7 min |
| of which thinking | 2 min |
| Answers / tool calls | 13 / 43 |
| Output tokens | 33,431 |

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

YOUR FOLDER: <workspace>/runde14/figures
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
  '<workspace>/runde14/figures' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: figures, claims and privacy.
1. Compute the figures of README.md and docs/*.md with scripts of your own from records/*.json, docs/reports
   and the source code: tests, findings per round and severity, agents, runtimes, thinking time, lines,
   long-term simulation. Do the pages agree with each other? Are the diagrams right?
2. The first run on GitHub (docs/ci.md, "The first run", and everything that refers to it in README.md,
   GUIDE.md, SECURITY-CONCEPT.md, docs/security-review.md, docs/tests.md, docs/mutation-tests.md): the run is
   public at https://github.com/k0lp4tzki/retrievarr/actions/runs/52002791592 . Compare what can be read there
   without signing in. Does any page still claim that something has never run, or claim more than that run
   shows? You may read only this one address and what it links to about this run.
3. Privacy: does the folder contain anything about the owner, their household, computer, accounts, payments,
   addresses or real media library, or a pointer from which something removed elsewhere could be worked out?
   Look above all at what is new compared with <workspace>/runde14/german: prompts/logo, prompts/translation,
   docs/images/overview.jpg, docs/ci.md, docs/development.md. The public name on GitHub is intended.
4. Do all links and anchors work, also those in the reports and prompts, and are the old file names in
   docs/development.md complete and right?
```
