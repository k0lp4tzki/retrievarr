# Prüfen: Datenschutz und Lesbarkeit

[← Alle Prompts](../README.md) · [Bericht dieser Runde](../../docs/pruefberichte/runde-11.md)

| Angabe | Wert |
|---|---|
| Runde | Runde 11: Korrekturen aus Runde 10 |
| Modell | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning-Level | `xhigh` |
| Beginn | 26.12. 15:59 Uhr |
| Laufzeit | 8 min |
| davon Denkzeit | 3 min |
| Antworten / Werkzeugaufrufe | 32 / 64 |
| Ausgabe-Tokens | 47.909 |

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

YOUR FOLDER: <arbeitsordner>/pruef6/leser
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <arbeitsordner>/pruef6 or above it. No git, no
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
  '<arbeitsordner>/pruef6/leser' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: privacy and readability after the corrections. The folder will be public for ever.
1. Private numbers and versions were replaced by markers such as "<Zahl>", "<Version>", "[Satz mit Angaben zur
   echten Bibliothek entfernt.]" and "[Satz mit Angaben zum Computer entfernt.]". Can a removed value still be
   worked out from what stands beside it or elsewhere (docs/pruefberichte, prompts, daten, test, dev, src,
   KONZEPT.md)? Look above all at docs/pruefberichte/entwurf.md, runde-03.md, runde-06.md and runde-10.md,
   prompts/entwurf, prompts/recherche, prompts/runde-10. Round 10 itself quoted many of the private details,
   so its report and its prompts need special care.
2. Search ALL files with your own script for what says something about the owner, their household, their
   computer or their real media library: names, addresses, user folders, session numbers, internal paths, real
   titles, sizes or numbers of a real library, what they own or watch. Invented sample data and invented
   addresses (10.0.0.x, 192.168.1.x, example.org) are fine. The pages openly state when work was done and that
   one real library was read ("195 Dateien ohne deutschen Ton"); that is on purpose.
3. Rendering on GitHub: did the replaced places or the bold text break anything (literal "&lt;" inside code,
   unbalanced brackets or stars, tables, details)? Check all pages with a script and read samples.
4. The start page README.md, docs/*.md and daten/README.md have new sentences. Are they correct German, and
   does a stranger who knows Radarr and Sonarr understand them? Do the first commands work for somebody who
   has only just downloaded the folder?
```
