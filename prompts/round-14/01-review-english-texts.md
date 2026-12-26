# Review: English texts

[← All prompts](../README.md) · [Report](../../docs/reports/round-14.md)

|  |  |
|---|---|
| Part of | Round 14: the English version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:38 (CET) |
| Runtime | 7 min |
| of which thinking | 1 min |
| Answers / tool calls | 12 / 46 |
| Output tokens | 25,394 |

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

YOUR FOLDER: <workspace>/runde14/texts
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
  '<workspace>/runde14/texts' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the English texts that were not compared with the German original yet.
1. Compare page by page with <workspace>/runde14/german: README.md, docs/security-review.md
   (sicherheitspruefung.md), docs/tests.md, docs/mutation-tests.md (fehlerprobe.md), docs/review-rounds.md
   (pruefrunden.md), docs/development.md (entwicklung.md), docs/ci.md, records/README.md (daten/README.md),
   prompts/README.md, .github/pull_request_template.md. Did a fact, a restriction or an honest admission
   change, get lost, or become stronger or weaker without a reason? Changes caused by the first run on GitHub
   are intended.
2. GUIDE.md, CONCEPT.md, SECURITY-CONCEPT.md and SECURITY.md were already compared once and then corrected in
   some places. Read them as somebody who has never seen the project. Is anything untrue for the program
   (src), contradictory or not understandable?
3. Does any German remain where a reader would not expect it: pages, diagrams (docs/images/*.svg, also title
   and desc), workflows, ruleset, records, messages of the program and of dev scripts?
4. Are labels of the page quoted exactly as its English side shows them (src/web/public/words.js, shared.js,
   login.js)? Is it good, natural English? Report language only where a sentence is wrong or misleading, not
   where another wording would be nicer.
```
