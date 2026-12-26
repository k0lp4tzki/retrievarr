# Review: Core

[← All prompts](../README.md) · [Report](../../docs/reports/round-11.md)

|  |  |
|---|---|
| Part of | Round 11: corrections from round 10 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:59 (CET) |
| Runtime | 17 min |
| of which thinking | 4 min |
| Answers / tool calls | 30 / 52 |
| Output tokens | 51,753 |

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

YOUR FOLDER: <workspace>/pruef6/kern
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
  '<workspace>/pruef6/kern' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the corrections to the program and to the CI. aenderungen.diff shows everything in program, tests
and workflows that has changed since round 10 (its sections "Kern" and "CI/CD").
1. Is each of the four findings of the section "Kern" really corrected? Try the scenario of the report against
   the new code in src/worker/searcher.ts, src/worker/store.ts and src/web/public/app.js. Did the correction
   break something else? Think of a loss that stays open for a long time, of a very large library, of
   confirming a loss, of lists that are loaded page after page while something else happens on the page
   (another page, another app, a new start, an error, a hidden tab), and of the focus.
2. Do the new and changed tests really notice the mistakes they are meant for, also on a slow or busy
   computer? Look for decisions that depend on a few milliseconds.
3. Is each of the eight findings of the section "CI/CD" corrected? The composite action
   .github/actions/bun/action.yml is new: it downloads Bun with curl, compares a checksum and unpacks it.
   Would it work on ubuntu-24.04 and windows-2025 (shell, paths, unzip, sha256sum, GITHUB_PATH, a program that
   stays in the temporary folder)? Do the two checksums belong to bun-linux-x64.zip and bun-windows-x64.zip in
   the public SHASUMS256.txt of release bun-v1.4.5 (reading that text file is allowed)? Is the comment for
   zizmor in the right place, and is .github/zizmor.yml valid for the pinned version? You may read public
   documentation and public source on github.com and docs.github.com.
4. Do docs/ci.md and SECURITY.md describe what the workflows do now?
```
