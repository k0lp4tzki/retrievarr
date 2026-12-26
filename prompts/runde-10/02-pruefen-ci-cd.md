# Prüfen: CI/CD

[← Alle Prompts](../README.md) · [Bericht dieser Runde](../../docs/pruefberichte/runde-10.md)

| Angabe | Wert |
|---|---|
| Runde | Runde 10: letzte Korrekturen und dieses Repository |
| Modell | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning-Level | `xhigh` |
| Beginn | 26.12. 15:12 Uhr |
| Laufzeit | 15 min |
| davon Denkzeit | 6 min |
| Antworten / Werkzeugaufrufe | 34 / 64 |
| Ausgabe-Tokens | 72.789 |

## Prompt

```text
This is an ordinary review of our own open source project before its owner publishes it on GitHub. The project
is Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile), with limits, waiting times and an emergency stop. The folder is the repository exactly as it is to
be published: program, tests, German documentation, reports of earlier review rounds, all prompts, raw data
and GitHub workflows. The owner wants complete transparency about how it was made and tested, so a wrong or
embellished statement is a real defect here.

YOUR FOLDER: <arbeitsordner>/pruef5/ci
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <arbeitsordner>/pruef5 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Never send anything about this project, its owner or this computer to a website. Do not search this computer
  for real API keys or personal data outside your folder.
- The sign-in is covered elsewhere. Leave it out.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts,
  one run at a time, and keep your own scripts below a minute. The shell is Git Bash on Windows. Begin each
  command with: cd '<arbeitsordner>/pruef5/ci' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the CI/CD in .github and docs/ci.md. None of it has ever run, and the tests have never run on
Linux. The first pull request should not fail for a silly reason, and nothing broken or unsafe may be merged.
1. Would every workflow, job and step work on GitHub as written? Syntax, contexts, permissions (also for
   reusable workflows and pull requests from forks), concurrency when one workflow calls the other, artifact
   names, composite action, shell on Windows, quoting, exit codes with "tee" and pipes, jq expressions, the
   fixed numbers. You may read public documentation and the public source of the pinned actions on github.com
   and docs.github.com to verify that inputs exist and that the pinned commits belong to the named versions.
2. Would the tests, dev/check-docs.ts and dev/prove-tests.ts work on ubuntu-24.04 (4 cores) and windows-2025?
   Read them for things that depend on the platform: paths, permissions, signals, umask, time zone, locale,
   /tmp, socket paths, line ends after a checkout, the user "runner", timing on slow computers.
   test/start.test.ts has two tests that were always skipped on Windows, so nobody has ever seen them run:
   check them line by line against src/start.ts.
3. Can a pull request be merged although something failed, was skipped or was cancelled? Is
   .github/rulesets/main.json valid for the import on GitHub, and does it do what docs/ci.md says? Would it
   lock out the owner in a way that cannot be undone, or block Dependabot?
4. Is the CI itself safe: untrusted input in scripts, too many rights, unpinned downloads, secrets?
5. Is every sentence in docs/ci.md, SECURITY.md and the pull request template true? Would the ordinary first
   steps of the owner (create an empty repository, push everything, import the ruleset, add the licence text)
   work in that order?
```
