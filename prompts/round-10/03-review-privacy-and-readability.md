# Review: Privacy and readability

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:12 (CET) |
| Runtime | 8 min |
| of which thinking | 3 min |
| Answers / tool calls | 26 / 58 |
| Output tokens | 48,150 |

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

YOUR FOLDER: <workspace>/pruef5/leser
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
  command with: cd '<workspace>/pruef5/leser' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the folder as a stranger will see it. It will be public for ever.
1. Privacy: look through ALL files, including prompts, reports, raw data, pictures, tests and comments, for
   anything that says something about the owner, their household, their computer or their real media library:
   names, addresses, user folders, session numbers, internal paths, real titles, exact sizes or numbers of a
   real library, what they own or watch, times when they were asleep or away. Invented sample data and
   invented addresses (10.0.0.x, 192.168.1.10, example.org) are fine. The pages openly state when work was
   done and that one real library was read ("<number> Dateien ohne deutschen Ton"): judge whether anything
   goes beyond that. Marked places such as "[Satz mit Angaben zur echten Bibliothek entfernt.]" are intended:
   check whether what stands beside them still gives something away.
2. Rendering on GitHub: Markdown that would look broken there (tables with "|" in cells, HTML in summaries,
   lists after details, code fences in prompts, escaped characters such as "\_" or "&gt;" shown literally,
   headings, alerts, Mermaid syntax in docs/ci.md, pictures for light and dark). Read samples of every kind of
   page and search all of them for typical mistakes with a script.
3. The start page: does someone who knows Radarr and Sonarr understand within a minute what this is, what it
   does not do, how far it is, and where everything stands? Is it short enough? Do the first commands work for
   somebody who has only just downloaded it?
4. German: mistakes in grammar or spelling, sentences that cannot be understood or can be misunderstood, in
   README.md, docs/*.md, ANLEITUNG.md, SECURITY.md, prompts/README.md, daten/README.md.
```
