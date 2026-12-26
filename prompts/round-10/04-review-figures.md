# Review: Figures

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:12 (CET) |
| Runtime | 9 min |
| of which thinking | 3 min |
| Answers / tool calls | 33 / 82 |
| Output tokens | 54,254 |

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

YOUR FOLDER: <workspace>/pruef5/zahlen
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
  command with: cd '<workspace>/pruef5/zahlen' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: are the figures and statements true? Read README.md and docs/sicherheitspruefung.md,
docs/tests.md, docs/fehlerprobe.md, docs/pruefrunden.md, docs/entwicklung.md, prompts/README.md.
1. Recalculate the figures from daten/*.json with your own script (times there are UTC, the pages use German
   time, UTC+1): running times, thinking time, tokens, number of agents, findings per round and severity,
   tests per area, checks, mistakes noticed. Compare them with the pages, the pictures in docs/bilder/*.svg
   (read the SVG text and lengths of bars) and the reports in docs/pruefberichte. Do pages contradict each
   other?
2. The German summaries in docs/pruefrunden.md ("Was gefunden wurde") describe findings whose original text
   stands in docs/pruefberichte/runde-*.md. Compare at least all of them that sound surprising: is the problem
   described correctly, and does "Wie es heute ist" match the present code in src and test?
3. Check statements about the program and the tests against the code: the table of the Huntarr findings in
   docs/sicherheitspruefung.md, "Was die Agents ohne Erfolg versucht haben" (does it stand in the reports?),
   "Womit getestet wird", the purposes of the test files, the limits. The public report on Huntarr may be
   read: https://github.com/rfsbraz/huntarr-security-review
4. Does anything sound better than it is? Something that failed, was stopped or was never checked must be
   recognizable as such.
```
