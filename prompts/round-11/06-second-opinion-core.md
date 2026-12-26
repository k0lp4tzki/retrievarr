# Second opinion: Core

[← All prompts](../README.md) · [Report](../../docs/reports/round-11.md)

|  |  |
|---|---|
| Part of | Round 11: corrections from round 10 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 16:16 (CET) |
| Runtime | 6 min |
| of which thinking | 1 min |
| Answers / tool calls | 14 / 24 |
| Output tokens | 14,218 |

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

YOUR TASK: a second opinion. Someone else has reported the findings below. Try to refute each of them: check
the place yourself, run or recalculate what is claimed, and ask whether the described situation can really
occur and whether it matters. A finding is "not real" if the claim is wrong, if it is a matter of taste, or if
the documentation openly states it already. Give exactly one verdict per finding, with its number and title,
and your own severity. Name a better fix only where the proposed one is wrong, incomplete or larger than
needed.

[
 {
  "number": 1,
  "title": "The new Bun action cannot unpack Bun on windows-2025, because the Git for Windows on that image no
  longer contains unzip, so \"Alle Tests (Windows)\" and with it \"Freigabe\" always fail",
  "severity": "medium",
  "place": ".github/actions/bun/action.yml:21",
  "what": "The step \"Bun holen\" calls `unzip -q bun.zip` with `shell: bash`. On Windows runners that is the
  Bash of Git for Windows, and unzip only ever came from there. Version 2.56.1.windows.2 no longer ships it.
  The step therefore ends with \"unzip: command not found\" (exit code 127) after a correct download and a
  correct checksum. The Windows job is red in every run (pull request, main, daily, release), \"Freigabe\"
  stays red, and once the ruleset is imported nothing can be merged. The action used before did not need this
  program. It fails closed and the message is clear, so nothing bad gets through. This is new with the
  correction of round 10, CI/CD 3. Linux is not affected: unzip 6.0 is on the list of installed programs of
  ubuntu-24.04.",
  "evidence": "(1) Public list of installed programs, actions/runner-images, Windows2025-VS2026-Readme.md (the
  image behind the label windows-2025, version 20261213.340.1): Git 2.56.1.windows.2, no unzip listed. (2)
  Issue 15504 of actions/runner-images, \"unzip no longer available on PATH\", with `runs-on: windows-2025` in
  its example: missing since image 20261207.335.1, open when I read it. (3) The release notes of Git for
  Windows on its main branch list \"Restore the unzip utility\" under the changes after 2.56.1(2), with a link
  to that issue, so a later image will have it again. (4) Tried: this computer has the same Git version
  2.56.1.windows.2. I ran the lines from `cd` to `GITHUB_PATH` with a small stand-in archive under `C:/Program
  Files/Git/bin/bash.exe --noprofile --norc -eo pipefail`. Result: \"bun.zip: OK\", then \"line 4: unzip:
  command not found\", exit 127. I did not run it on a real runner.",
  "fix": "Use the tar that comes with Windows, which reads zip files: `if [ \"$RUNNER_OS\" = Windows ]; then
  \"$SYSTEMROOT/System32/tar.exe\" -xf bun.zip; else unzip -q bun.zip; fi`. The Windows half was tried with
  the stand-in archive in the same Bash: exit 0, the folder is there and the path is written."
 },
 {
  "number": 2,
  "title": "docs/ci.md says that Dependabot proposes new versions every week, but it never does so for Bun,
  Gitleaks and Actionlint, and no document says that they have to be renewed by hand",
  "severity": "low",
  "place": "docs/ci.md:79",
  "what": "The table says \"Dependabot schlägt neue Versionen vor\" without a limit. Bun, Gitleaks and
  Actionlint stand as a version number and a checksum in `env:` of a script. Dependabot only updates `uses:`
  lines with a repository and a commit, and the packages in package.json. The owner gets no proposal for the
  program that runs all the checks and may take the silence for \"up to date\". The types package @types/bun
  is proposed, while Bun itself stays at 1.4.5. The only hint is a comment inside action.yml.",
  "evidence": "Read .github/dependabot.yml (ecosystems github-actions and bun only),
  .github/actions/bun/action.yml:23-26 and pruefung.yml:145-147 and 207-209. GitHub's documentation,
  data/reusables/actions/dependabot-version-updates-actions-caveats.md: Dependabot \"only supports updates to
  GitHub Actions using the GitHub repository syntax\" and ignores actions referenced locally. A search for
  \"Dependabot\" in all documents outside the reports and prompts found only this one line. That Dependabot
  really proposes nothing for them is reasoned from the documentation, not observed.",
  "fix": "Add to the table row: \"Das gilt für die Actions und die Entwicklungspakete. Bun, Gitleaks und
  Actionlint stehen mit Version und Prüfsumme fest in den Workflows und müssen von Hand erneuert werden.\""
 },
 {
  "number": 3,
  "title": "On the page of open items, a late part of the list with the old filter still starts the new list
  again",
  "severity": "low",
  "place": "src/web/public/app.js:766",
  "what": "This is the gap of finding 2 of round 10 (section Kern), on a page that the correction does not
  reach. `next` compares `turns`, but choosing another reason or typing a search on this page loads a new list
  without counting a turn. Someone clicks \"Weitere anzeigen\" and changes the filter before the answer is
  there. If the old list has changed in the meantime, the late answer calls `load(true)`. That loads the list
  with the new filter once more. Someone who had already loaded 100 entries of it is thrown back to 50, and
  the page says that the list has changed, although this one has not. It is very rare: the answer must be
  slow, and the library must have changed between the two parts. Nothing wrong is searched. The gap is older
  than the last corrections.",
  "evidence": "Own test with the helper from states.test.ts: the second part with the old filter is held back
  and carries another mark, then another reason is chosen and its list is extended to 100 entries. Before the
  late answer: 101 table rows, no note. After it: 51 rows and the note \"Sie beginnt deshalb von vorn.\" With
  the change below: 101 rows and no note.",
  "fix": "Let only the newest list start again: replace `() => load(true),` by `async () => void (mine ===
  latest && (await load(true))),`. Tried in a copy: my scenario is right, and all 18 tests in page.test.ts and
  all 26 in states.test.ts pass."
 }
]
```
