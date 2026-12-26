# Review: Figures

[← All prompts](../README.md) · [Report](../../docs/reports/round-11.md)

|  |  |
|---|---|
| Part of | Round 11: corrections from round 10 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:59 (CET) |
| Runtime | 7 min |
| of which thinking | 3 min |
| Answers / tool calls | 15 / 40 |
| Output tokens | 47,457 |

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

The last round (round 10) had 38 findings, 36 of them real. Its report is docs/pruefberichte/runde-10.md. All
real ones are said to be corrected. You check that.

YOUR FOLDER: <workspace>/pruef6/zahlen
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef6 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Never send anything about this project, its owner or this computer to a website. Do not search this computer
  for real API keys or personal data outside your folder.
- The sign-in is covered elsewhere. Leave it out.
- Your report will be published too. If you come across a private detail, name the place and what kind of
  detail it is, but do not repeat the detail itself.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"), one run at a time, and keep your
  own scripts below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/pruef6/zahlen' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the corrected statements and figures. Read README.md, docs/sicherheitspruefung.md, docs/tests.md,
docs/fehlerprobe.md, docs/pruefrunden.md, docs/entwicklung.md, prompts/README.md, daten/README.md.
1. Go through the findings of round 10 in the section "Zahlen", and those of the section "Datenschutz und
   Lesbarkeit" that are about statements. Is each one corrected, and is the new wording true and
   understandable? Check it against the reports, the prompts, the data and the code, not only against the
   finding.
2. The German summaries for round 10 in docs/pruefrunden.md ("Was gefunden wurde") are new, and those of the
   key message in round 4 have changed. Do they describe the findings correctly, and does "Wie es heute ist"
   match the present state?
3. Recalculate the figures that changed from daten/*.json with your own script (times there are UTC, the pages
   use German time, UTC+1): running times, thinking time, number of agents and findings, tests, mistakes
   noticed, the levels of the main session. Compare them with the pages and with the text and the lengths of
   the bars in docs/bilder/*.svg. Do pages contradict each other?
4. Does anything still sound better than it is, or claim something that nothing in the repository supports?
```
