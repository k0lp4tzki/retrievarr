# Review: Guide and texts

[← All prompts](../README.md) · [Report](../../docs/reports/round-13.md)

|  |  |
|---|---|
| Part of | Round 13: corrections from round 12 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 18:19 (CET) |
| Runtime | 8 min |
| of which thinking | 4 min |
| Answers / tool calls | 21 / 57 |
| Output tokens | 51,118 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary review of our own open source project right before its owner uploads it to GitHub. The
project is Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has
Radarr and Sonarr search again for what they no longer look for (missing titles, files that do not match the
quality profile), with limits, waiting times and an emergency stop. The folder is the repository exactly as it
is to be uploaded: program, tests, German documentation, reports of earlier review rounds, all prompts, raw
data and GitHub workflows. The owner wants complete transparency about how it was made and tested, so a wrong
or embellished statement is a real defect here.

Twelve review rounds came before (docs/pruefrunden.md, reports in docs/pruefberichte). This one only looks at
what was changed after round 12. Do not repeat earlier work: known limits are listed in SICHERHEITSKONZEPT.md,
section 11.

YOUR FOLDER: <workspace>/pruef8/anleitung
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef8 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- You may read public documentation and public source on docs.github.com, github.com,
  raw.githubusercontent.com and bun.sh. Never send anything about this project, its owner or this computer to
  a website, not even as a search term. Do not search this computer for real API keys or personal data outside
  your folder.
- The sign-in is covered elsewhere. Leave it out.
- Your report will be published too. If you come across a private detail, name the place and what kind of
  detail it is, but do not repeat the detail itself, and do not explain how to work it out.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"). Keep every command and every
  script of your own below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/pruef8/anleitung' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the texts that were changed after round 12, above all the setup guide the owner will now follow
step by step, never having done this before.
1. docs/ci.md, from "Einmal einrichten" to the end, and the warning at the top: is each step right, in the
   right order and complete for a free personal account? Check menu names, what needs a public repository,
   what becomes visible and what cannot be undone, the noreply address, "Watch", the CodeQL default setup, the
   manual run of the workflow before the import of the ruleset, the two trial pull requests, the environment.
   Compare with today's documentation on docs.github.com. Would somebody who follows it literally end in a
   state where nothing can be merged, or where something private becomes public?
2. The sentences changed for round 12 in README.md, ANLEITUNG.md, SECURITY.md, SICHERHEITSKONZEPT.md,
   docs/sicherheitspruefung.md, docs/pruefberichte/recherche.md (line 18) and src/web/public/words.js (what is
   sent with http://): do they say what is true according to the program, and do they agree with each other?
3. docs/tests.md: the row "Kleiner Rechner" under "Prüfungen von Hand" and the list of full runs.
   docs/pruefberichte/runde-12.md and docs/pruefrunden.md: do the counts of findings, agents and rounds agree
   with each other, with README.md and with daten/*.json? Compute them with a script of your own.
4. The new files docs/pruefberichte/runde-12.md and prompts/runde-12: do they contain anything about the
   owner, their household, computer, accounts, addresses or real media library, or a pointer from which
   something removed elsewhere could be worked out?
```
