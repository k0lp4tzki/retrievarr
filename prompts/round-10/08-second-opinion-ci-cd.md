# Second opinion: CI/CD

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:27 (CET) |
| Runtime | 4 min |
| of which thinking | 1 min |
| Answers / tool calls | 11 / 26 |
| Output tokens | 20,514 |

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

YOUR FOLDER: <workspace>/pruef5/ci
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
  command with: cd '<workspace>/pruef5/ci' && ...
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
  "title": "The job \"Prüfung der Workflows\" always fails at actionlint, because ShellCheck objects to the
  sudo line in the workflow itself, so \"Freigabe\" can never turn green",
  "severity": "high",
  "place": ".github/workflows/pruefung.yml:68",
  "what": "The step runs `sudo timeout 20 \"$(command -v bun)\" src/start.ts > root.txt 2>&1 || code=$?`. On
  ubuntu-24.04 ShellCheck is preinstalled, and actionlint runs it over every script. ShellCheck warns with
  SC2024 (\"sudo doesn't affect redirects\"), and actionlint exits with 1 for any such warning. So this job is
  red in every run: the first push, every pull request, every day, every release. After the ruleset is
  imported, no pull request can be merged until this line is changed, and no release draft is created. The
  trial in docs/ci.md step 2 (a pull request with a deliberate mistake) would not reveal it, because the
  button is blocked either way.",
  "evidence": "Read, not run, because no programs were to be downloaded. (1) runner-images
  Ubuntu2404-Readme.md lists shellcheck 0.9.0-1. (2) ShellCheck v0.9.0,
  src/ShellCheck/Checks/Commands.hs:1198-1226: checkSudoRedirect warns with 2024 for `>` after sudo unless the
  target is /dev/null; its own test case is \"sudo echo 3 > /proc/file\". (3) actionlint v1.7.12,
  rule_shellcheck.go: it excludes only SC1091, SC2194, SC2050, SC2153, SC2154, SC2157 and SC2043, and turns
  every other result into an error. (4) There is no `shellcheck disable` comment in pruefung.yml. I went
  through the other run scripts by reading and found nothing else that ShellCheck would report.",
  "fix": "Replace lines 68 and 69 with `sudo timeout 20 \"$(command -v bun)\" src/start.ts 2>&1 | tee root.txt
  || code=$?` (shell: bash sets pipefail, so the exit code of the program is kept). Or put `# shellcheck
  disable=SC2024` directly above line 68."
 },
 {
  "number": 2,
  "title": "The same job also always fails at zizmor, because the pinned version reports every `uses: ./...`
  in the project",
  "severity": "high",
  "place": ".github/workflows/pruefung.yml:213",
  "what": "zizmor-action v0.9.2 uses zizmor 1.33.1. Since 1.30.0 that has an audit called self-repository,
  which reports every local action or workflow written as `./...` and recommends the newer `$/...`. The
  project uses `./.github/actions/bun` in five jobs and `./.github/workflows/pruefung.yml` in taeglich.yml:14
  and veroeffentlichen.yml:17. With `annotations: true` a finding leads to exit code 12, so the job and
  \"Freigabe\" stay red even after finding 1 is fixed. Following zizmor's advice does not help either:
  actionlint 1.7.12 does not know `$/...` and would then fail.",
  "evidence": "Read, not run. (1) support/locks/zizmor-latest.txt at the pinned commit of the action:
  zizmor==1.33.1. (2) zizmor v1.33.1, audit/self_repository.rs: Severity::Low, Confidence::High, no persona
  set; finding.rs: the default persona is Regular, which is also the default of the action. (3) docs/usage.md:
  exit code 12 for a \"low\" finding; main.rs: only SARIF or --no-exit-codes suppress it. action.sh ends with
  `exit \"${exitcode}\"`. (4) There is no zizmor.yml in the project. (5) actionlint v1.7.12,
  rule_action.go:331-351: only `./` and `docker://` are special, everything else needs an `@ref` (\"ref is
  missing\"); rule_workflow_call.go:55-75 likewise accepts only `./` or owner/repo/path@ref. The other zizmor
  audits that came close (concurrency-limits, undocumented-permissions, anonymous-definition,
  stale-action-refs, self-hosted-runner) only count in stricter modes.",
  "fix": "Add .github/zizmor.yml with `rules:`, `self-repository:`, `disable: true`, and a comment that
  actionlint does not accept the newer form yet."
 },
 {
  "number": 3,
  "title": "docs/ci.md says that downloaded programs are pinned to a checksum, but Bun itself is downloaded
  without one",
  "severity": "medium",
  "place": "docs/ci.md:84",
  "what": "The sentence says \"Fremde Actions sind auf einen Commit festgelegt, geladene Programme auf eine
  Prüfsumme. Ein nachträglich ausgetauschtes Release fällt so auf.\" This holds for Gitleaks, Actionlint and
  zizmor. It does not hold for Bun, the program that runs all tests, the type check, the mutation test and the
  audit. setup-bun gets it by version number only and compares nothing but the version that the program
  reports about itself. A replaced Bun release would therefore go unnoticed in the CI, which is the very case
  the sentence rules out.",
  "evidence": ".github/actions/bun/action.yml:7-9 passes only `bun-version: 1.4.5`. Source of setup-bun at the
  pinned commit 0c5077e, src/action.ts: downloadBun() calls downloadTool(url), extractZip and then `bun
  --revision`; there is no checksum in action.ts, download-url.ts or utils.ts, and action.yml has no input for
  one.",
  "fix": "Either name the exception in the sentence (\"Ausnahme: Bun selbst kommt nur nach Versionsnummer\"),
  or add a step to .github/actions/bun/action.yml, before `bun install`, that compares the sha256 of the
  installed bun with one fixed value each for Linux and Windows."
 },
 {
  "number": 4,
  "title": "The daily check stops by itself after 60 days without activity, and no document says so",
  "severity": "low",
  "place": "docs/ci.md:78",
  "what": "The table promises \"Jeden Tag: Dieselbe Prüfung noch einmal, denn Lücken werden auch ohne
  Codeänderung bekannt.\" In public repositories GitHub switches off scheduled workflows when nothing has
  happened in the repository for 60 days. That is exactly the situation the daily check is meant for: a
  finished project that nobody changes. From then on the owner gets no more messages and may take that for
  \"no holes\".",
  "evidence": "docs.github.com, \"Events that trigger workflows\", section schedule: \"In a public repository,
  scheduled workflows are automatically disabled when no repository activity has occurred in 60 days.\"
  Neither docs/ci.md nor taeglich.yml:1-6 mentions this.",
  "fix": "Add to the table row or to \"Grenzen\": \"Passiert im Repository 60 Tage lang nichts, schaltet
  GitHub die tägliche Prüfung ab. Unter Actions lässt sie sich wieder einschalten.\""
 },
 {
  "number": 5,
  "title": "The long simulation does not use other random numbers in every run: the daily check repeats the
  start values of the pull request checks",
  "severity": "low",
  "place": ".github/workflows/pruefung.yml:117",
  "what": "The start values come from github.run_number. That number is counted separately for each workflow,
  and a called workflow sees the number of its caller. So run 7 of \"Täglich\", run 7 of \"Prüfung\" and run 7
  of \"Veröffentlichen\" all use 1028 to 1031. The simulation gives the same result for the same start value,
  so these runs find nothing new. The comment in line 101 (\"Other random numbers in every run\") and
  docs/ci.md:43 (\"bei jedem Lauf mit anderen Zufallswerten\") are therefore not right.",
  "evidence": "docs.github.com, contexts: run_number is \"A unique number for each run of a particular
  workflow in a repository. This number begins at 1 for the workflow's first run\". Worked out with the
  formula from line 117: run 1 = 1004-1007, run 7 = 1028-1031, whichever workflow it is. A copy of the test
  that prints its counters gave the same result three times for start value 1004 (77 orders, 50 starts, 11
  clock changes).",
  "fix": "In line 122 use `RUN: ${{ github.run_id }}`. It is unique across all workflows and stays the same
  when a run is repeated."
 },
 {
  "number": 6,
  "title": "The comment \"on main every commit gets its result\" is wrong: GitHub cancels a waiting check when
  another push follows",
  "severity": "low",
  "place": ".github/workflows/pruefung.yml:19",
  "what": "With cancel-in-progress: false, only the running check is protected. At most one more may wait in
  the same group. If a third push to main arrives while the first check is running, GitHub cancels the waiting
  second one. That commit gets no result, and CodeQL stores none for it either. This happens easily when
  several pull requests are merged one after another, because a check takes many minutes.",
  "evidence": "docs.github.com, workflow syntax, concurrency: \"By default, any existing pending job or
  workflow in the same concurrency group will be canceled and the new queued job or workflow will take its
  place.\" The group in line 18 is the same for all pushes to main.",
  "fix": "Give each run outside of pull requests a group of its own: `group: pruefung-${{ github.workflow
  }}-${{ github.event_name == 'pull_request' && github.ref || github.run_id }}`. Or correct the comment."
 },
 {
  "number": 7,
  "title": "The list of files that can weaken the check leaves out several, among them bunfig.toml",
  "severity": "low",
  "place": "docs/ci.md:90",
  "what": "The section tells the owner to read changes under .github, in package.json, test or dev very
  carefully. A pull request can also disarm checks with files in the main folder that are not listed.
  `preload` in bunfig.toml runs code before every test and can end `bun test` with success. A new
  .gitleaks.toml or .gitleaksignore switches off rules of the secret search, and a new zizmor.yml those of the
  workflow check. Whoever relies on the list will miss that.",
  "evidence": "Tried in a separate folder with one failing test: exit code 1. With `[test] preload =
  [\"./p.ts\"]` in bunfig.toml and `process.exit(0)` in p.ts: exit code 0, no test ran. By reasoning only: a
  blunt version like this would be noticed by the mutation test, one that only acts on certain tests would
  not. Gitleaks README v8.30.1, lines 240-256: a .gitleaks.toml in the target folder is used automatically;
  line 524: .gitleaksignore. zizmor docs/configuration.md: zizmor.yml in the main folder or in .github is
  found automatically.",
  "fix": "Extend the sentence: \"unter `.github`, in `test` oder `dev` oder an Einstellungsdateien im
  Hauptordner (`package.json`, `bunfig.toml`, `tsconfig.json`, neue Dateien wie `.gitleaks.toml` oder
  `zizmor.yml`)\"."
 },
 {
  "number": 8,
  "title": "\"Jeder Verweis in den Dokumenten muss ein Ziel haben\" is not true for links to other websites",
  "severity": "low",
  "place": "docs/ci.md:40",
  "what": "dev/check-docs.ts skips every link that begins with http:// or https://. A dead link to a foreign
  page passes the check, although the table says that every link is checked.",
  "evidence": "dev/check-docs.ts:49 skips `https?:`, and its first line says \"Foreign addresses are not
  opened\". Tried: a temporary document with a link to https://name-that-does-not-exist.invalid/x gave \"0
  lead nowhere\" and exit code 0.",
  "fix": "Write \"Jeder Verweis innerhalb des Projekts muss ein Ziel haben. Fremde Adressen werden nicht
  geöffnet.\""
 }
]
```
