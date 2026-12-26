# Prüfen: Einrichtung auf GitHub

[← Alle Prompts](../README.md) · [Bericht dieser Runde](../../docs/pruefberichte/runde-12.md)

| Angabe | Wert |
|---|---|
| Runde | Runde 12: letzter Blick vor dem Hochladen |
| Modell | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning-Level | `xhigh` |
| Beginn | 26.12. 16:54 Uhr |
| Laufzeit | 11 min |
| davon Denkzeit | 3 min |
| Antworten / Werkzeugaufrufe | 23 / 51 |
| Ausgabe-Tokens | 52.093 |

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

YOUR FOLDER: <arbeitsordner>/pruef7/github
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <arbeitsordner>/pruef7 or above it. No git, no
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
  '<arbeitsordner>/pruef7/github' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the first upload and the setup on GitHub. The plan: the owner has a free personal GitHub account
<Angabe zum Computer>. They create an empty PRIVATE repository in the browser, one single commit is pushed to
main, the pages and the first run are looked at and corrected, and only then the repository is made public and
the merge lock is imported.
1. What will really happen at that first push, job by job (.github/workflows/pruefung.yml), in a private
   repository of a free account, and what later in the public one? Look up the present documentation: CodeQL
   and code scanning in private repositories, minutes included and how Windows counts, size of the runners
   (private and public differ), default permissions of the token, the settings that decide which actions may
   run, the first run of Dependabot, the daily check, caches and artifacts. Which jobs would be red for a
   reason that is not a defect of the program? Does the job "Freigabe" then behave as intended?
2. Read all three workflows, the composite action and the ruleset once more as GitHub would: syntax,
   expressions, names of checks as they appear with a matrix and with workflow_call, the concurrency group,
   the integration id, the rule for code scanning (what does it do for a pull request before the first
   analysis of main, and for the pull requests of Dependabot?), merge methods. Would anything make merging
   impossible for ever, for the owner as well?
3. Is docs/ci.md, section "Einmal einrichten", right and complete, step by step, for somebody who has never
   done it: names of the menus today, order, which steps need a public repository, private vulnerability
   reporting, the environment with a reviewer, and what is missing (for example what GitHub shows to everybody
   once a private repository becomes public)? Is SECURITY.md right on GitHub? Will GitHub recognise the
   licence if a file LICENSE with the text of the AGPL 3.0 is added, and does "AGPL-3.0-only" in package.json
   fit with it?
4. Which sentences on any page of the repository become wrong at the moment of the upload, of the licence
   file, of the first run, or of the import of the merge lock? List all of them in one finding with file and
   line, and propose wording that stays true before and after.
```
