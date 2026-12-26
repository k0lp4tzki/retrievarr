# Review: Privacy and readability

[← All prompts](../README.md) · [Report](../../docs/reports/round-12.md)

|  |  |
|---|---|
| Part of | Round 12: a last look before the upload |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 16:54 (CET) |
| Runtime | 10 min |
| of which thinking | 2 min |
| Answers / tool calls | 31 / 72 |
| Output tokens | 48,964 |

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

Eleven review rounds came before (docs/pruefrunden.md, reports in docs/pruefberichte). Do not repeat their
work: known limits are listed in SICHERHEITSKONZEPT.md, section 11.

YOUR FOLDER: <workspace>/pruef7/leser
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef7 or above it. No git, no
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
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"), one run at a time, and keep your
  own scripts below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/pruef7/leser' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the last look before the folder becomes public for ever. What is public once can be copied by
anyone within minutes.
1. Search ALL files with your own scripts for whatever says something about the owner, their household, their
   computer or their real media library: names, addresses, user folders, session or account numbers, internal
   paths, real titles, exact sizes or numbers of a real library, what they own or watch, the names of
   indexers, download clients or groups. Look into the pictures as well: metadata of
   docs/bilder/oberflaeche.jpg (EXIF, XMP, comments), comments and metadata in the SVG files, and what the
   picture shows. Invented sample data and invented addresses (10.0.0.x, 192.168.1.x, example.org) are fine.
   The pages openly state when work was done and that one real library was read ("<number> Dateien ohne
   deutschen Ton"); the owner knows that.
2. Private details were replaced by visible markers. The last ones were changed after round 11:
   docs/pruefberichte/runde-10.md and runde-11.md, entwurf.md, prompts/runde-10 and prompts/runde-11. Can a
   removed value still be worked out from what stands beside it or elsewhere? If so, name the place, but not
   the way.
3. Rights of others: does the folder contain longer passages of foreign code or text (source of Radarr and
   Sonarr is GPL-3.0, the public review of Huntarr, documentation), logos or fonts, and is the source named
   where it has to be? Does anything speak about other projects or persons in a way that is wrong or not
   supported by the source named? Is it clear that Retrievarr does not belong to Radarr, Sonarr or Huntarr?
4. Read README.md, docs/*.md, daten/README.md and prompts/README.md once more as a sceptical stranger. Do the
   statements that changed last hold: what is not published and why, the remaining ways to read an API key,
   the limit of memory use, which corrections nobody else has checked, the figures of round 11 compared with
   daten/*.json? Does anything still sound better than it is?
5. Check all Markdown files with a script and samples for what would break on GitHub: links, tables, details,
   code blocks, the pictures for light and dark, headings used as link targets with umlauts.
```
