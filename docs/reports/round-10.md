# Round 10: last corrections and this repository

[← All review rounds](../review-rounds.md)

Four reviewers, four second opinions: last corrections to the core, CI/CD, figures in the documentation, privacy and readability.

|  |  |
|---|---|
| Start | Dec 26, 15:12 (CET) |
| Duration | 18 min |
| Findings | 38, of which 36 were justified |
| Agents | 8, 0:59 h in total |
| Reasoning | level xhigh, 0:20 h of pure thinking time |
| Tool calls | 341 |
| Prompts | [prompts/round-10](../../prompts/round-10/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Core

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | While a loss is open, the list of known files grows with every check and has no limit any more | low | confirmed |
| 2 | If a part of the list arrives late, after 'Wartezeiten neu beginnen', the list keeps its old dates and never refreshes itself again | low | confirmed |
| 3 | If starting the list again takes longer than ten seconds, the note about it is never shown | low | confirmed |
| 4 | Under 'Als Nächstes' and 'Verlauf', the focus still moves to the wrong app if two have the same name | low | confirmed |

<details>
<summary><b>1.</b> While a loss is open, the list of known files grows with every check and has no limit any more</summary>

**Place:** src/worker/searcher.ts:299

**What happens:** New with the correction of round 9, finding 1. While a loss is open, #examine stores everything known before plus everything that has a file now. Nothing is ever dropped until someone confirms or the files come back. With an honest app this is harmless, because the numbers stay the same. An app that was taken over can let 25 files vanish and then name up to 200,000 other movies with every check, four times a day. The database, the memory and the time of each check then grow for as long as nobody answers. In the dry run nobody has to. SICHERHEITSKONZEPT.md:170 promises about half a gigabyte of permanent memory at most, and store.ts limits the other two lists (KEEP\_ITEMS) for exactly this reason. This list has no such limit.

**Evidence:** Run with test/stage.ts and the stand-in Radarr: 25 of 30 files vanish, then every check brings 1000 other movies. The known files after each check were 1030, 2030, 3030 ... 12030. With the line from before the change (\[...before, ...vanished.keys()\]) the number stayed at 30 the whole time.
At full size I called store.files and store.setLost directly, with 200,000 new numbers per round. After 16 rounds (4 days) there were 3.2 million known files, 68 MB on disk, 3.9 s for one round and 728 MB of memory in the process. Longer periods are only reasoned.

**Suggestion:** Store what the harmless branch stores, plus the missing ones: store.setLost(id, vanished, new Set(\[...there, ...vanished.keys()\])). Tried: the number stays at 1025, all 102 tests in searcher.test.ts pass, and so do my own runs of the round 9 cases A, B and C and 8 random histories. The entries in dev/prove-tests.ts that look for '\[...before, ...there, ...vanished.keys()\]' have to follow.

**Second opinion (confirmed):** The claim is right. With more than 20 lost files, #examine stores before + there + vanished, and setLost in store.ts has no limit. The library itself is limited to 200,000 items per check, but the list adds up over all checks until someone confirms or the files come back. This goes against the comment in store.ts ('An app that names other items with every check must not fill the disk') and against SICHERHEITSKONZEPT.md:170 ('dauerhaft etwa ein halbes Gigabyte', measured with 200,000 entries). No other known limit in the documents mentions it. It stays low: an honest app only adds its few new titles, so it takes a hostile or taken over app and a loss that nobody answers for days or weeks. One correction: the proposed fix is not harmless. It also drops 'before', which the code before and after round 9 kept while a loss is open.

**How it was checked:** Own test with test/stage.ts and the stand-in Radarr, dry run: 25 of 30 files vanish, then every check brings 1000 other movies. Known files: 1030, 2030 ... 8030 after 8 checks. Full size directly on the store, 200,000 new numbers per round: after 16 rounds 3.2 million known files, 68 MB on disk, 2.5 s for one round, 719 MB of memory in the process. I then tried the proposed fix: the number stays at 1030. I also tested it with 21 lost files and 30 others that are absent for one check (hasFile unknown, not monitored, profile unknown, or not in the list) and are really missing at the next one. The present code shows 51 lost, the proposed fix only 21, in all four cases. Longer periods than 16 rounds are only reasoned.

**Suggestion of the second opinion:** Keep 'before' and only limit the size, with the current items first. In searcher.ts: store.setLost(id, vanished, new Set(\[...there, ...vanished.keys(), ...before\])). In store.ts, setLost: items: JSON.stringify(\[...items\].slice(0, KEEP\_ITEMS)). Items of the current check are never cut off, because a library has at most 200,000 of them. Tried: with a trial limit of 2000 the number stops at 2000, and the four cases above still show 51. With KEEP\_ITEMS, all 102 tests in searcher.test.ts, all 37 in trouble.test.ts and the type check pass. The two entries in dev/prove-tests.ts with the old text (lines 303 and 306) have to follow, and a test for the limit is needed.

</details>

<details>
<summary><b>2.</b> If a part of the list arrives late, after 'Wartezeiten neu beginnen', the list keeps its old dates and never refreshes itself again</summary>

**Place:** src/web/public/app.js:377 (finally in next), against 616 and 199

**What happens:** New with the corrections of round 9, findings 1 and 3. Under 'Als Nächstes', someone clicks 'Weitere anzeigen' and the answer hangs. Meanwhile they confirm 'Wartezeiten neu beginnen', which sets grown to false so that the list starts again. When the old answer then arrives, 'finally' sets grown to true, because the page is still the same visit. If the new list is still loading, it is thrown away and the old dates stay. If it is already there, it is never refreshed again. Both last until something in the menu is clicked. The comment at line 615 promises the opposite. It is rare: the older answer has to arrive after the one to the reset, for example because one connection hangs. If the late part fails instead of arriving, the old code already had the same gap.

**Evidence:** Run with a copy of the helper from states.test.ts, interval 20 ms, holding back the answers.
(a) The late answer arrives while the new list is loading: 100 rows with the old title, and the new list did not appear in the next 400 ms. With the old text of next(), the 50 new rows were there.
(b) The late answer arrives afterwards: 14 looks in 300 ms before, 0 after. With the old text of next() it was 14 and 15.
(c) The late part fails when 100 rows were loaded: 0 looks after it, with the old text as well.

**Suggestion:** Compare the filling of the page instead of the visit. In next(): const \[visit, turn\] = \[visits, turns\]; and in finally: if (turn === turns) grown = page &gt; 1; 'visit' stays for renewal. Tried: all three cases are right, the round 9 cases still are, and the states, page and controls tests pass. The entries in dev/prove-tests.ts with this text have to follow.

**Second opinion (confirmed):** The reset sets grown to false and fills the page again without a new visit. The 'finally' of the older request only compares the visit, so it sets grown to true for a list that is no longer its own. This contradicts the comment at line 615 ('it starts again, however long it was'). It is very rare. The late answer must have been worked out before the reset and arrive after it, or it must fail after it, while someone goes through the dialog of the reset in between. A click in the menu repairs it, and nothing wrong is searched. Case (c), the late failure, is the more likely one and is older than round 9, as the finding says.

**How it was checked:** Own test with a copy of the helper from states.test.ts, interval 20 ms, every request for 'plan' held back one by one, the reset done through its button and dialog. (a) Late answer while the new list loads: 100 old rows, the new list did not appear within 400 ms, 0 looks in the 300 ms after that. (b) Late answer after the new list: 14 looks in 300 ms before, 0 after. (c) Late failure with 100 rows loaded: 14 before, 0 after. With the proposed fix: the new list with 50 rows is there in all three cases, and the looks go on (15, 14, 14). The states (22), page (18) and controls (6) tests and the type check pass with the fixes for 2, 3 and 4 together. I did not run the text from before round 9.

</details>

<details>
<summary><b>3.</b> If starting the list again takes longer than ten seconds, the note about it is never shown</summary>

**Place:** src/web/public/app.js:371 with 150

**What happens:** The time of the note is taken before the list is loaded again, and the note counts for ten seconds from then on. If the server needs longer than that for the first part, the note has expired before the list appears. Someone who had loaded 100 entries is thrown back to 50 without a word. Before the change, the note was always there after a new start. It needs a very slow server, so it is rare.

**Evidence:** Run with a copy of the helper from states.test.ts and the ten seconds shortened to 60 ms. If the new start was answered at once, the note was there. If it was answered after 80 ms, the list was back at 50 rows and the note did not appear once in the following 300 ms.

**Suggestion:** Count from the end of the new start: renewal = { visit, at: Infinity }; await restart().finally(() =&gt; (renewal.at = Date.now())); Tried together with the fixes for 2 and 4: the note is there in both cases, and the states, page and controls tests pass.

**Second opinion (confirmed):** renewal.at is set before restart(), and wasRenewed() is only asked when the new first part has arrived. If that takes longer than LATER (10 seconds), the note is already over. Such a slow answer is possible, because the page waits up to 30 seconds and the web part up to 20 seconds for the worker. Before round 9 the note did not depend on the time, so this is a small step back. The effect is tiny: the list starts again without an explanation, and only with a server that needs more than ten seconds for 50 rows.

**How it was checked:** Own test with a copy of the helper from states.test.ts and the ten seconds shortened to 60 ms. New start answered at once: the note was seen in 12 of 60 looks over about 300 ms. Answered after 80 ms: the new list with 50 rows was there, the note in 0 of 60 looks. With the proposed fix (Infinity, then the time at the end of restart()) it was seen in 13 and 10 looks and disappeared afterwards as intended. The states, page and controls tests and the type check pass with the fixes for 2, 3 and 4 together. That the note was always shown before comes from reading aenderungen.diff.

</details>

<details>
<summary><b>4.</b> Under 'Als Nächstes' and 'Verlauf', the focus still moves to the wrong app if two have the same name</summary>

**Place:** src/web/public/app.js:209-213 (placeOf), 334-344 (appTabs)

**What happens:** The same gap as finding 4 of round 9, on the two pages that nobody looked at. The links to choose between the apps stand in no card, so placeOf only knows their text. With two apps called 'Radarr' and searches switched on, these pages fill themselves again every ten seconds. If the focus is on the second link and something in the list has changed, it jumps to the first one. Enter then opens the list of the other app. Nothing is deleted or changed by that. It only affects people who use the keyboard. The gap is older than the last corrections.

**Evidence:** Run with two connections of the same name, page #/plan?app=c-2, interval 20 ms, focus on the second link, then a changed list. Before the refresh the focus was \[false, true\], afterwards \[true, false\], with the addresses #/plan?app=c-1 and #/plan?app=c-2. 'Verlauf' I only read: it uses the same appTabs and refreshes itself in the same way.

**Suggestion:** In placeOf, add the address of a link: \[..., node.tagName, node.id, node.getAttribute('href'), node.textContent\].join('\|'). Tried: the focus stays on the second link, and the states, page and controls tests pass.

**Second opinion (confirmed):** The links made by appTabs stand in no section, so placeOf only has the tag and the text, and both are the same for two apps with the same name. findPlace then takes the first one. Equal names are allowed, and both pages fill themselves again while searches are switched on. The effect is small: Enter opens the list of the other app, the marked tab shows which one it is, and nothing is changed. It needs equal names, use by keyboard and a changed list at that moment. The gap is older than the last corrections.

**How it was checked:** Own test with two connections named 'Radarr' (c-1 and c-2), interval 20 ms, focus on the second link, then a changed list. Both pages were run, also 'Verlauf', which the finding had only read. '#/plan?app=c-2': focus \[false, true\] before, \[true, false\] after. '#/history?app=c-2': the same. With the address of the link added in placeOf, the focus stays on the second link on both pages. The states, page and controls tests and the type check pass with the fixes for 2, 3 and 4 together.

</details>

## CI/CD

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The job "Prüfung der Workflows" always fails at actionlint, because ShellCheck objects to the sudo line in the workflow itself, so "Freigabe" can never turn green | high | confirmed as **medium** |
| 2 | The same job also always fails at zizmor, because the pinned version reports every `uses: ./...` in the project | high | confirmed as **medium** |
| 3 | docs/ci.md says that downloaded programs are pinned to a checksum, but Bun itself is downloaded without one | medium | confirmed |
| 4 | The daily check stops by itself after 60 days without activity, and no document says so | low | confirmed |
| 5 | The long simulation does not use other random numbers in every run: the daily check repeats the start values of the pull request checks | low | confirmed |
| 6 | The comment "on main every commit gets its result" is wrong: GitHub cancels a waiting check when another push follows | low | confirmed |
| 7 | The list of files that can weaken the check leaves out several, among them bunfig.toml | low | confirmed |
| 8 | "Jeder Verweis in den Dokumenten muss ein Ziel haben" is not true for links to other websites | low | confirmed |

<details>
<summary><b>1.</b> The job "Prüfung der Workflows" always fails at actionlint, because ShellCheck objects to the sudo line in the workflow itself, so "Freigabe" can never turn green</summary>

**Place:** .github/workflows/pruefung.yml:68

**What happens:** The step runs `sudo timeout 20 "$(command -v bun)" src/start.ts > root.txt 2>&1 || code=$?`. On ubuntu-24.04 ShellCheck is preinstalled, and actionlint runs it over every script. ShellCheck warns with SC2024 ("sudo doesn't affect redirects"), and actionlint exits with 1 for any such warning. So this job is red in every run: the first push, every pull request, every day, every release. After the ruleset is imported, no pull request can be merged until this line is changed, and no release draft is created. The trial in docs/ci.md step 2 (a pull request with a deliberate mistake) would not reveal it, because the button is blocked either way.

**Evidence:** Read, not run, because no programs were to be downloaded. (1) runner-images Ubuntu2404-Readme.md lists shellcheck 0.9.0-1. (2) ShellCheck v0.9.0, src/ShellCheck/Checks/Commands.hs:1198-1226: checkSudoRedirect warns with 2024 for `>` after sudo unless the target is /dev/null; its own test case is "sudo echo 3 &gt; /proc/file". (3) actionlint v1.7.12, rule\_shellcheck.go: it excludes only SC1091, SC2194, SC2050, SC2153, SC2154, SC2157 and SC2043, and turns every other result into an error. (4) There is no `shellcheck disable` comment in pruefung.yml. I went through the other run scripts by reading and found nothing else that ShellCheck would report.

**Suggestion:** Replace lines 68 and 69 with `sudo timeout 20 "$(command -v bun)" src/start.ts 2>&1 | tee root.txt || code=$?` (shell: bash sets pipefail, so the exit code of the program is kept). Or put `# shellcheck disable=SC2024` directly above line 68.

**Second opinion (confirmed as medium):** Every link of the chain holds. The line redirects a sudo command to root.txt, which is exactly the SC2024 case. actionlint does not exclude that code, turns every ShellCheck result into an error and exits with 1. ShellCheck is on the ubuntu-24.04 image and actionlint calls it by default. So the job and "Freigabe" are red in every run. I rate it medium, not high. The gate fails closed, so nothing bad gets through. The very first run shows it with a clear message. One pull request can repair it, because it is checked with its own version of the workflow. docs/ci.md:8 also warns that the workflows have never run and that only the first run shows whether they work. That warning does not announce this error, so the finding stands.

**How it was checked:** Read at the pinned versions, not run, because neither tool is installed here and no programs were to be downloaded. runner-images Ubuntu2404-Readme.md: shellcheck 0.9.0-1. ShellCheck v0.9.0 Commands.hs:1205-1226: T\_Greater after sudo gives warning 2024 unless the target is /dev/null, and the check is registered at line 100. actionlint v1.7.12 rule\_shellcheck.go: excludes only SC1091, 2194, 2050, 2153, 2154, 2157 and 2043, and passes --norc. command.go: exit status 1 when a problem was found. I tried the proposed replacement in Git Bash with -eo pipefail and a stand-in that exits with 3: the code was kept as 3 and the final test passed. ShellCheck's own test case prop 5 shows that "sudo cmd 2&gt;&amp;1" without a file is not reported.

</details>

<details>
<summary><b>2.</b> The same job also always fails at zizmor, because the pinned version reports every <code>uses: ./...</code> in the project</summary>

**Place:** .github/workflows/pruefung.yml:213

**What happens:** zizmor-action v0.9.2 uses zizmor 1.33.1. Since 1.30.0 that has an audit called self-repository, which reports every local action or workflow written as `./...` and recommends the newer `$/...`. The project uses `./.github/actions/bun` in five jobs and `./.github/workflows/pruefung.yml` in taeglich.yml:14 and veroeffentlichen.yml:17. With `annotations: true` a finding leads to exit code 12, so the job and "Freigabe" stay red even after finding 1 is fixed. Following zizmor's advice does not help either: actionlint 1.7.12 does not know `$/...` and would then fail.

**Evidence:** Read, not run. (1) support/locks/zizmor-latest.txt at the pinned commit of the action: zizmor==1.33.1. (2) zizmor v1.33.1, audit/self\_repository.rs: Severity::Low, Confidence::High, no persona set; finding.rs: the default persona is Regular, which is also the default of the action. (3) docs/usage.md: exit code 12 for a "low" finding; main.rs: only SARIF or --no-exit-codes suppress it. action.sh ends with `exit "${exitcode}"`. (4) There is no zizmor.yml in the project. (5) actionlint v1.7.12, rule\_action.go:331-351: only `./` and `docker://` are special, everything else needs an `@ref` ("ref is missing"); rule\_workflow\_call.go:55-75 likewise accepts only `./` or owner/repo/path@ref. The other zizmor audits that came close (concurrency-limits, undocumented-permissions, anonymous-definition, stale-action-refs, self-hosted-runner) only count in stricter modes.

**Suggestion:** Add .github/zizmor.yml with `rules:`, `self-repository:`, `disable: true`, and a comment that actionlint does not accept the newer form yet.

**Second opinion (confirmed as medium):** The pinned action installs zizmor 1.33.1. Its self-repository audit is registered and reports every local `uses` that does not start with `$`, with severity Low and the default persona Regular. The project has seven such places: five steps and two workflow calls. With `annotations: true` the format is github, not SARIF, so the exit code is 12 and action.sh passes it on. Switching to `$/...` does break actionlint 1.7.12, which is still the newest release. I rate it medium for the same reasons as number 1: it fails closed, is visible in the first run and is quick to repair. The proposed fix is right and small enough.

**How it was checked:** Read, not run. zizmor-action at commit 1b4550e: action.yml, action.sh (ends with exit "${exitcode}") and support/locks/zizmor-latest.txt (zizmor==1.33.1). zizmor v1.33.1: audit/self\_repository.rs, registry.rs:88, finding.rs (default persona Regular), main.rs:428-434, and the exit code table in docs/usage.md. docs/configuration.md confirms that .github/zizmor.yml is found automatically and that `rules.<id>.disable` exists. actionlint v1.7.12: rule\_action.go reports "ref is missing" for `$/...`, and rule\_workflow\_call.go rejects it too. A grep for `uses: ./` in .github gives seven hits. I also looked at the personas or conditions of about ten other zizmor audits and found none that would clearly fail here. I did not check the audits that query GitHub online.

</details>

<details>
<summary><b>3.</b> docs/ci.md says that downloaded programs are pinned to a checksum, but Bun itself is downloaded without one</summary>

**Place:** docs/ci.md:84

**What happens:** The sentence says "Fremde Actions sind auf einen Commit festgelegt, geladene Programme auf eine Prüfsumme. Ein nachträglich ausgetauschtes Release fällt so auf." This holds for Gitleaks, Actionlint and zizmor. It does not hold for Bun, the program that runs all tests, the type check, the mutation test and the audit. setup-bun gets it by version number only and compares nothing but the version that the program reports about itself. A replaced Bun release would therefore go unnoticed in the CI, which is the very case the sentence rules out.

**Evidence:** .github/actions/bun/action.yml:7-9 passes only `bun-version: 1.4.5`. Source of setup-bun at the pinned commit 0c5077e, src/action.ts: downloadBun() calls downloadTool(url), extractZip and then `bun --revision`; there is no checksum in action.ts, download-url.ts or utils.ts, and action.yml has no input for one.

**Suggestion:** Either name the exception in the sentence ("Ausnahme: Bun selbst kommt nur nach Versionsnummer"), or add a step to .github/actions/bun/action.yml, before `bun install`, that compares the sha256 of the installed bun with one fixed value each for Linux and Windows.

**Second opinion (confirmed):** The sentence makes a general security promise that does not hold for the program that runs nearly all checks. setup-bun downloads the archive by version number, unpacks it and only asks the program for its own version. The Bun release is not locked on GitHub either, so its files could be replaced later, which is the case the sentence rules out.

**How it was checked:** Read .github/actions/bun/action.yml:7-9 (only bun-version: 1.4.5). Read setup-bun at commit 0c5077e: action.yml has no checksum input. In src/action.ts, downloadBun calls downloadTool, extractZip and getRevision. The only hash in src/utils.ts is a SHA-1 of the URL for the cache key. The GitHub API reports "immutable": false for release bun-v1.4.5. For CodeQL I read codeql-action at commit 536ab0c: src/tools-download.ts fetches and unpacks the bundle without any comparison, and defaults.json asks for 2.27.7 while the runner image lists 2.27.6. That CodeQL is really downloaded in a run is reasoned, not observed.

**Suggestion of the second opinion:** The proposed sentence would still be incomplete, because the CodeQL bundle is also loaded without a checksum. For example: "Fremde Actions sind auf einen Commit festgelegt, Gitleaks, Actionlint und zizmor zusätzlich auf eine Prüfsumme. Bun und CodeQL kommen nur nach Versionsnummer: Ein nachträglich ausgetauschtes Release fiele dort nicht auf." The alternative with a checksum step is weaker than it looks, because setup-bun has already run the downloaded program (`bun --revision`) before such a step could compare it.

</details>

<details>
<summary><b>4.</b> The daily check stops by itself after 60 days without activity, and no document says so</summary>

**Place:** docs/ci.md:78

**What happens:** The table promises "Jeden Tag: Dieselbe Prüfung noch einmal, denn Lücken werden auch ohne Codeänderung bekannt." In public repositories GitHub switches off scheduled workflows when nothing has happened in the repository for 60 days. That is exactly the situation the daily check is meant for: a finished project that nobody changes. From then on the owner gets no more messages and may take that for "no holes".

**Evidence:** docs.github.com, "Events that trigger workflows", section schedule: "In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days." Neither docs/ci.md nor taeglich.yml:1-6 mentions this.

**Suggestion:** Add to the table row or to "Grenzen": "Passiert im Repository 60 Tage lang nichts, schaltet GitHub die tägliche Prüfung ab. Unter Actions lässt sie sich wieder einschalten."

**Second opinion (confirmed):** GitHub documents this rule for public repositories, and docs/ci.md promises the check "Jeden Tag" without a limit. A finished project that nobody changes is just the case the daily check is for. It stays low: weekly Dependabot pull requests that are merged count as changes and would keep it alive, and the state is visible under Actions.

**How it was checked:** Read the source of GitHub's documentation: events-that-trigger-workflows.md:1025 and the reusable text scheduled-workflows-disabled.md, both with the sentence about 60 days. Searched all .md and .yml files of the project for "60 Tage" and read docs/ci.md and taeglich.yml in full: no mention. That merged Dependabot pull requests prevent the switch-off is reasoned.

</details>

<details>
<summary><b>5.</b> The long simulation does not use other random numbers in every run: the daily check repeats the start values of the pull request checks</summary>

**Place:** .github/workflows/pruefung.yml:117

**What happens:** The start values come from github.run\_number. That number is counted separately for each workflow, and a called workflow sees the number of its caller. So run 7 of "Täglich", run 7 of "Prüfung" and run 7 of "Veröffentlichen" all use 1028 to 1031. The simulation gives the same result for the same start value, so these runs find nothing new. The comment in line 101 ("Other random numbers in every run") and docs/ci.md:43 ("bei jedem Lauf mit anderen Zufallswerten") are therefore not right.

**Evidence:** docs.github.com, contexts: run\_number is "A unique number for each run of a particular workflow in a repository. This number begins at 1 for the workflow's first run". Worked out with the formula from line 117: run 1 = 1004-1007, run 7 = 1028-1031, whichever workflow it is. A copy of the test that prints its counters gave the same result three times for start value 1004 (77 orders, 50 starts, 11 clock changes).

**Suggestion:** In line 122 use `RUN: ${{ github.run_id }}`. It is unique across all workflows and stays the same when a run is repeated.

**Second opinion (confirmed):** run\_number counts per workflow, and a called workflow sees the values of its caller. So "Täglich", "Prüfung" and "Veröffentlichen" each go through the same start values from 1004 upwards. The comment and docs/ci.md:43 say "every run", which is only true within one workflow. One part of the finding goes too far: a repeated start value finds nothing new only if the program has not changed in between. The harm is that fewer different courses are tried than stated.

**How it was checked:** Read GitHub's contexts.md with the texts for run\_number and run\_id, and reusing-workflow-configurations.md:120 ("the `github` context is always associated with the caller workflow"). Calculated the formula from line 117: run 1 gives 1004-1007, run 7 gives 1028-1031. In test/half-year.test.ts the whole course depends only on dice(seed). Tried the fix with a start value the size of a run\_id (80000001000, radarr, 90 days): passed in 11 seconds, so numbers that large work.

</details>

<details>
<summary><b>6.</b> The comment "on main every commit gets its result" is wrong: GitHub cancels a waiting check when another push follows</summary>

**Place:** .github/workflows/pruefung.yml:19

**What happens:** With cancel-in-progress: false, only the running check is protected. At most one more may wait in the same group. If a third push to main arrives while the first check is running, GitHub cancels the waiting second one. That commit gets no result, and CodeQL stores none for it either. This happens easily when several pull requests are merged one after another, because a check takes many minutes.

**Evidence:** docs.github.com, workflow syntax, concurrency: "By default, any existing pending job or workflow in the same concurrency group will be canceled and the new queued job or workflow will take its place." The group in line 18 is the same for all pushes to main.

**Suggestion:** Give each run outside of pull requests a group of its own: `group: pruefung-${{ github.workflow }}-${{ github.event_name == 'pull_request' && github.ref || github.run_id }}`. Or correct the comment.

**Second opinion (confirmed):** The comment promises more than the setting does. With cancel-in-progress: false the running check is safe, but a waiting one is replaced by the next push to main. However, the finding overstates how easily this happens. The ruleset requires branches to be up to date (strict\_required\_status\_checks\_policy: true). After each merge the next pull request therefore has to run the whole check again, which takes about as long as the check on main. Three pushes within one check are likely only before the ruleset is imported, for example while setting things up.

**How it was checked:** Read GitHub's text on concurrency (actions-group-concurrency.md): a pending run in the same group is cancelled by default. Read lines 17-20 of the workflow: the group is the same for all pushes to main. Read .github/rulesets/main.json and GitHub's description of strict status checks. The estimate of how often it happens is reasoned. The proposed group with github.run\_id is a pattern GitHub itself documents. The newer `queue: max` is no alternative here, because GitHub does not allow it together with cancel-in-progress: true, which this workflow sets for pull requests.

</details>

<details>
<summary><b>7.</b> The list of files that can weaken the check leaves out several, among them bunfig.toml</summary>

**Place:** docs/ci.md:90

**What happens:** The section tells the owner to read changes under .github, in package.json, test or dev very carefully. A pull request can also disarm checks with files in the main folder that are not listed. `preload` in bunfig.toml runs code before every test and can end `bun test` with success. A new .gitleaks.toml or .gitleaksignore switches off rules of the secret search, and a new zizmor.yml those of the workflow check. Whoever relies on the list will miss that.

**Evidence:** Tried in a separate folder with one failing test: exit code 1. With `[test] preload = ["./p.ts"]` in bunfig.toml and `process.exit(0)` in p.ts: exit code 0, no test ran. By reasoning only: a blunt version like this would be noticed by the mutation test, one that only acts on certain tests would not. Gitleaks README v8.30.1, lines 240-256: a .gitleaks.toml in the target folder is used automatically; line 524: .gitleaksignore. zizmor docs/configuration.md: zizmor.yml in the main folder or in .github is found automatically.

**Suggestion:** Extend the sentence: "unter `.github`, in `test` oder `dev` oder an Einstellungsdateien im Hauptordner (`package.json`, `bunfig.toml`, `tsconfig.json`, neue Dateien wie `.gitleaks.toml` oder `zizmor.yml`)".

**Second opinion (confirmed):** The sentence names certain places that need special care, and a reader will take it as the list. bunfig.toml is in the main folder, is not named, and can make `bun test` succeed without running a test. A new .gitleaks.toml or .gitleaksignore has a similar effect on the secret search. The general statement (a pull request can change the check itself, no automatic help) is there, so only the list is incomplete.

**How it was checked:** Tried in a temporary folder with one failing test: exit code 1 without preload, exit code 0 and no test run with `preload` and process.exit(0). Read the gitleaks v8.30.1 README: line 256 (.gitleaks.toml in the target path is used), line 524 (.gitleaksignore) and lines 511-518 (gitleaks:allow comments). zizmor docs/configuration.md: zizmor.yml in the main folder is found automatically. test/source.test.ts:41-47 checks only `env` and `telemetry` in bunfig.toml, not `preload`.

**Suggestion of the second opinion:** The proposed sentence is good, but a longer list still is not complete: a `gitleaks:allow` comment in any line of any file also hides a finding. Mark it as examples: "Wer Änderungen unter `.github`, in `test`, in `dev` oder an Einstellungsdateien im Hauptordner übernimmt (etwa `package.json`, `bunfig.toml` oder eine neue `.gitleaks.toml`), muss sie besonders genau lesen. Auch ein Kommentar `gitleaks:allow` schaltet die Suche für seine Zeile ab."

</details>

<details>
<summary><b>8.</b> "Jeder Verweis in den Dokumenten muss ein Ziel haben" is not true for links to other websites</summary>

**Place:** docs/ci.md:40

**What happens:** dev/check-docs.ts skips every link that begins with http:// or https://. A dead link to a foreign page passes the check, although the table says that every link is checked.

**Evidence:** dev/check-docs.ts:49 skips `https?:`, and its first line says "Foreign addresses are not opened". Tried: a temporary document with a link to https://name-that-does-not-exist.invalid/x gave "0 lead nowhere" and exit code 0.

**Suggestion:** Write "Jeder Verweis innerhalb des Projekts muss ein Ziel haben. Fremde Adressen werden nicht geöffnet."

**Second opinion (confirmed):** The table states it for every link, but the checker skips all links that begin with http:// or https://. The limit is written only in the first line of the program file, not in the documentation. The proposed wording is correct and short.

**How it was checked:** Read dev/check-docs.ts:1 and :49. Tried a temporary document: with a dead foreign link the result was "0 lead nowhere" and exit code 0, with an additional dead link to a local file "1 lead nowhere" and exit code 1. The temporary files are removed again.

</details>

## Figures

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | "214 berechtigt" and "jeden Befund zu widerlegen" hide that two medium findings of round 6 and all 12 of round 1 never had a second check | medium | confirmed as **low** |
| 2 | "1470 von 1470 Fällen stimmen überein" does not match the only documented comparison, which found 187 deviations, 85 of them still deliberately in place | medium | confirmed as **low** |
| 3 | The list "Was die Agents ohne Erfolg versucht haben" contains attempts that did succeed at first | medium | confirmed |
| 4 | The pages do not say that no agent checked the corrections to the sign-in after round 3 | medium | confirmed as **low** |
| 5 | "Er bekommt nur eine Kopie des Programms und einen Auftrag" is not true for at least 23 of the 53 agents | medium | confirmed |
| 6 | "446 Tests laufen bei jeder Änderung" is not what happened so far | low | confirmed |
| 7 | The Fehlerprobe contains 388 mistakes, two of them were never tried, and the pages do not say so | low | confirmed |
| 8 | "Aus diesen Dateien sind alle Zahlen und Grafiken berechnet" is not true, and two test runs in the data are recorded wrongly | low | confirmed |
| 9 | The README promises an emergency stop that works with a full disk and survives a restart, but not both hold at once | low | confirmed |
| 10 | The statement about the guessable API key leaves out that a correction of our own opened the hole, and under which condition it worked | low | confirmed |
| 11 | "146 Aussagen, jede doppelt geprüft" does not say that the check found 8 of them wrong and 53 incomplete | low | confirmed |
| 12 | Small figures contradict each other or the raw data | low | confirmed |

<details>
<summary><b>1.</b> "214 berechtigt" and "jeden Befund zu widerlegen" hide that two medium findings of round 6 and all 12 of round 1 never had a second check</summary>

**Place:** docs/pruefrunden.md:5

**What happens:** The pages say that 214 findings were justified, that from round 2 on a second agent tries to refute every finding, and that round 6 had 26 of 26 justified. The two findings of the agent "Was fehlt noch?" (temporary folder tidied up, marked text in the console) were never checked by a second agent, and both are listed as medium. Round 1 had no second check at all. The same wording stands in README.md:37, docs/pruefrunden.md:16 and the round 6 row of its table, docs/sicherheitspruefung.md:23, docs/pruefberichte/runde-06.md:11 ("26, davon 26 berechtigt") and the chart docs/bilder/befunde-\*.svg ("Schwere nach der Zweitprüfung").

**Evidence:** docs/pruefberichte/runde-06.md:729-730 says "nicht nachgeprüft" for both. Own count of daten/befunde.json: 212 x true, 9 x false, 2 x null (exactly these two). docs/pruefberichte/runde-01.md:23 ff. says "keine in dieser Runde", yet all 12 are true in the JSON. 212 + 2 = 214.

**Suggestion:** In pruefrunden.md, below the figures: "Zwei mittlere Befunde aus Runde 6 und die 12 aus Runde 1 hat kein zweiter Agent geprüft, sie wurden als berechtigt übernommen." Change step 3 to "fast jeden Befund" with this exception, put a footnote on the round 6 row and in the header of runde-06.md, and drop "jeden" in sicherheitspruefung.md:23.

**Second opinion (confirmed as low):** The two round 6 findings were never seen by a second agent, but are counted as 'berechtigt' in the headline, the round 6 row, the README and the header of runde-06.md. The raw data yields 212, not 214. sicherheitspruefung.md:23 ('In 9 Runden ... jeden Befund') is wrong for all 14 findings. Only low, for two reasons. Round 1 is half disclosed: pruefrunden.md:16 says 'Ab Runde 2', and runde-01.md says 'keine in dieser Runde' for every finding. The round 6 report also says 'nicht nachgeprüft' for both. That concerns 2 of 211 findings from round 2 on, and both came with an experiment by the agent who found them.

**How it was checked:** Recounted daten/befunde.json: 212 true, 9 false, 2 null, and the nulls are exactly the two findings of area 'rest' in round 6. Read runde-06.md:11 and 727-730 and runde-01.md:23-34. Searched all reports for 'nicht nachgeprüft': only these two hits. Read the subtitle of the chart befunde-\*.svg.

**Suggestion of the second opinion:** The proposed sentence below the figures is enough, together with 'fast jeden Befund' in step 3 and in sicherheitspruefung.md:23 (there with 'ab Runde 2'), and 'davon 26 berechtigt, 2 ohne Zweitprüfung' in the header of runde-06.md. README and chart can stay.

</details>

<details>
<summary><b>2.</b> "1470 von 1470 Fällen stimmen überein" does not match the only documented comparison, which found 187 deviations, 85 of them still deliberately in place</summary>

**Place:** docs/tests.md:761

**What happens:** A reader believes that the decision rules matched completely. In the only run described in the reports, 102 of the 1470 combinations were planned although the app refuses every release, and another 85 were planned although the app only takes a PROPER or REPACK under its default setting. The 102 were corrected ("Kein Upgrade möglich"). The 85 only got a hint and are still planned. The row mentions neither the deviations nor that it is a result after a correction and without the PROPER setting. The row about the console, two lines further down, does name the state before its correction.

**Evidence:** docs/pruefberichte/runde-02.md:84 (102 of 1470), :103 (85 of 1470 with the default setting), :1544 ("Apart from the two reported kinds, all agree"). Present code: src/worker/hints.ts:23-24 only adds the hint propers\_first for files that keep their reason. KONZEPT.md:64 also lists PROPER/REPACK as a hint. No file in daten/ holds a later run with 1470 of 1470.

**Suggestion:** Write for example: "1470 Kombinationen verglichen (Version 0.1). 102 wichen ab und wurden korrigiert. Bei weiteren 85 nimmt die App in der Voreinstellung nur PROPER oder REPACK an, darauf weist die Seite hin." If a later run with 1470 of 1470 exists, say under which setting.

**Second opinion (confirmed as low):** The gap in the documentation is real. The only recorded run over 1470 combinations found 102 wrong ones, no file shows a later run, and the row says neither that a correction came first nor which PROPER setting applies. The console row in the same table does name its earlier state. But '187 deviations, 85 still in place' goes too far. The second check in round 2 lowered the PROPER finding to low and said the classification is not wrong, because a search can still succeed with a PROPER. The row asks whether a file 'ersetzt werden darf', and for those 85 it may. For today's code the statement holds in substance.

**How it was checked:** Read runde-02.md:84, 90-92, 103-112 and 1544, library.ts (isLocked, classify) and hints.ts:22-25. Searched docs, prompts and daten for another run: none. Wrote my own port of the app rules and compared 32,832 combinations with today's classify(). With 'Nicht bevorzugen' there was no deviation. With the default setting every planned file still has a release the app would take, but for 1,739 of the 9,814 planned ones that is only a PROPER or REPACK.

**Suggestion of the second opinion:** "1470 durchgespielte Fälle (Version 0.1). 102 wichen zuerst ab und wurden in Runde 2 korrigiert, seitdem stimmen alle überein. Zieht die App PROPER und REPACK vor, was voreingestellt ist, nimmt sie bei 85 davon nur eine solche Ausgabe an. Darauf weist die Seite hin." Write 'seitdem stimmen alle überein' only if the repeat with 1470 cases really took place. Otherwise repeat it or leave that part out.

</details>

<details>
<summary><b>3.</b> The list "Was die Agents ohne Erfolg versucht haben" contains attempts that did succeed at first</summary>

**Place:** docs/sicherheitspruefung.md:63

**What happens:** Three entries read as if the protection had held from the start. (a) "Den Speicher mit endlosen Antworten … füllen": hostile answers filled the worker's memory with several gigabytes in rounds 1, 3 and 4. (b) "Gesperrte Adressen verschleiern: … oder in IPv6 verpackt": round 1 found IPv4 addresses packed in 64:ff9b:1::/48 and three further metadata addresses not blocked. (c) "Den Key in … Log … finden": round 2 showed that the log function could leave part of a known key readable (no place in the program produced it). All were corrected, but the heading says "ohne Erfolg", and docs/pruefrunden.md of the same project lists the memory problems as medium findings.

**Evidence:** (a) runde-01.md:84 (30 MB to 2.7 GB with one 99 MB answer), runde-03.md:662 (2,504 MB after 12.8 s), runde-04.md:231 (peak 2,309 MB). (b) runde-01.md:164 "CONFIRMED as not blocked", blocked today in src/shared/address.ts:33-42. (c) runde-02.md:1521-1529, 20 of 32 characters readable. Really unsuccessful according to the reports: truly endless bodies, uploads and 1,500 connections (runde-01.md:232-235) and decimal, hex, octal and IPv4-mapped forms (runde-01.md:243).

**Suggestion:** Put a sentence above the list: "Heute ohne Erfolg. Manches gelang zuerst und wurde behoben:" and mark the three entries, for example "Den Speicher füllen: gelang in den Runden 1, 3 und 4 mit riesigen Antworten, behoben". Or limit the entries to what really failed.

**Second opinion (confirmed):** (a) holds. The entry is literally true for endless answers, but a reader takes from it that memory could not be filled. In rounds 1, 3 and 4 a hostile app drove the worker to 2.7, 2.5 and 2.3 GB with large finite answers, and pruefrunden.md lists these as medium findings. (b) holds in part. IPv4-mapped forms were refused from the start, but 64:ff9b:1::/48, which is also IPv4 packed in IPv6, was not blocked in round 1. (c) does not hold as reported: in round 2 only the log function was weak, and the agent found no place in the program that produced such a line. A stronger example for the same entry was missed. The key could be found out through an error message in round 4, as line 13 of the same page says.

**How it was checked:** Read runde-01.md:84, 164 and 225-250, runde-02.md:1519-1529, runde-03.md:654-670, runde-04.md:38-46 and 226-239, and pruefrunden.md rounds 1, 3 and 4. Ran isBlocked() of today's code: the mapped forms, 64:ff9b::, 64:ff9b:1:: and the three metadata addresses are all blocked now.

**Suggestion of the second opinion:** One sentence above the list: "Heute gelingt nichts davon. Drei Punkte gelangen zuerst teilweise und wurden behoben:" Then mark only these. Memory: "gelang in den Runden 1, 3 und 4 mit riesigen Antworten". Addresses: "eine IPv6-Form war in Runde 1 noch offen". Key in error messages: "gelang in Runde 4, siehe oben". The log needs no mark.

</details>

<details>
<summary><b>4.</b> The pages do not say that no agent checked the corrections to the sign-in after round 3</summary>

**Place:** docs/sicherheitspruefung.md:82

**What happens:** This is only about the statement on coverage. "Was nicht geprüft wurde" names only "Die Anmeldung in Runde 4". In fact the sign-in was not the topic of any agent that finished after round 3: the one in round 4 was stopped, round 5 had none, and rounds 6 to 9 explicitly left it out. Round 3 had found three medium problems there, whose corrections were therefore never reviewed by an agent as their own topic (round 8 only touched the storing of a new password). That contradicts docs/pruefrunden.md:18 "Die nächste Runde prüft die Korrekturen". The text of the stopped agent is clearer than the page.

**Evidence:** docs/pruefberichte/runde-04.md:743 "INCOMPLETE REVIEW: the empty findings list is not a clean result … This topic still needs a reviewer", while the section "Abgebrochen" further down says it "lieferte kein Ergebnis". The prompts of round 5 cover keys, access to the apps and documents. prompts/runde-06/03-pruefen-schutz.md:87 "Leave it out". Prompts of round 7 (line 44) and round 8 (line 45): "The sign-in itself … is not part of this check".

**Suggestion:** Reword sicherheitspruefung.md:82: "Die Anmeldung seit Runde 3. … Auch die Runden 5 bis 9 ließen sie aus. Die Korrekturen aus Runde 3 prüfen seitdem nur eigene Tests, kein Agent." Add "mit Ausnahme der Anmeldung" to step 5 in pruefrunden.md, and quote the agent's own sentence under "Abgebrochen".

**Second opinion (confirmed as low):** Most of it is already on the page: line 82 says 'In den Runden 1 bis 3 war sie geprüft, danach decken sie eigene Tests ab', and the round 4 report says the same. What remains is small. The bold label 'Die Anmeldung in Runde 4' makes a lasting gap look like one round. Step 5 in pruefrunden.md ('Die nächste Runde prüft die Korrekturen') is not true for the sign-in corrections of round 3. 'Lieferte kein Ergebnis' is weaker than the agent's own 'This topic still needs a reviewer'. The claim is also slightly too broad: rounds 7 and 8 looked at parts of auth.ts (sessionFor, newSession, changePassword after the password check), including the step that ends all sessions after a new password.

**How it was checked:** Read sicherheitspruefung.md:82, runde-04.md:741-752 and 820-822, and the list of sign-in findings in runde-03.md:23-35 (three confirmed as medium). Searched the prompts of rounds 5 to 9 for sign-in: 'not part of this check' in all prompts of rounds 7 to 9, 'Leave it out' in runde-06/03-pruefen-schutz.md:87, no such topic in round 5. Read runde-08/02-pruefen-betrieb.md:70-82 and runde-07/02-pruefen-betrieb.md:68-76.

**Suggestion of the second opinion:** Change only line 82: "**Die Anmeldung seit Runde 3.** ... Auch die Runden 5 bis 9 ließen sie bis auf Teile der Sitzungen aus. Die Korrekturen aus Runde 3 sind dort nur durch eigene Tests abgedeckt." In step 5 of pruefrunden.md add "(Ausnahme: die Anmeldung)".

</details>

<details>
<summary><b>5.</b> "Er bekommt nur eine Kopie des Programms und einen Auftrag" is not true for at least 23 of the 53 agents</summary>

**Place:** docs/pruefrunden.md:14

**What happens:** The page promises "Frische Augen": every agent starts without knowledge from the development and gets only a copy and an assignment. docs/sicherheitspruefung.md:23 says "ohne Vorwissen". From round 4 on, agents also got the list of changes, and in rounds 8 and 9 all findings of the previous round including the second opinions. Round 7's assignment lists the corrections. That is sensible for a re-check, but it is not what the page says.

**Evidence:** prompts/runde-04/\*.md:31 and prompts/runde-05/\*.md:31 (scratch/changes.diff, 7 + 6 agents), prompts/runde-08/\*.md:26 ("funde-03.txt = the 18 findings of the last review with a second opinion each. aenderungen.diff", 6 agents), prompts/runde-09/\*.md:26 (funde-04.txt and the diff, 4 agents). prompts/runde-07/01-pruefen-suchen.md:46 ff. names the 26 problems and lists the corrections.

**Suggestion:** Write: "Jeder Agent beginnt ohne Erinnerung an die Entwicklung. Er bekommt eine Kopie des Programms und einen Auftrag, ab Runde 4 auch die Liste der Änderungen und in den Runden 8 und 9 die Befunde der Vorrunde." In sicherheitspruefung.md:23 replace "ohne Vorwissen" accordingly.

**Second opinion (confirmed):** The word 'nur' and 'ohne Wissen aus der Entwicklung' are wrong for all agents of rounds 4, 5, 8 and 9. They got a file with the changes, and in rounds 8 and 9 also the findings of the previous round with second opinions. The six agents of round 7 were told in the assignment what had been corrected, which makes 29 of 53. It concerns the main claim about independence, and sicherheitspruefung.md:23 repeats it as 'ohne Vorwissen'. In its favour: the prompts are public and linked in the same sentence, and the table names these rounds 'Korrekturen aus Runde ...'.

**How it was checked:** Listed all prompts that name changes.diff, aenderungen.diff or funde-0x.txt: 7 + 6 + 6 + 4 = 23. Read the relevant lines in the prompts of rounds 1, 3, 4, 5, 8 and 9, and line 46 in all six prompts of round 7 ('A first review found 26 problems. All were corrected, and these corrections are what you check').

**Suggestion of the second opinion:** The proposed text is right, but round 7 is missing: "... ab Runde 4 auch die Liste der Änderungen oder Korrekturen und in den Runden 8 und 9 die Befunde der Vorrunde."

</details>

<details>
<summary><b>6.</b> "446 Tests laufen bei jeder Änderung" is not what happened so far</summary>

**Place:** docs/sicherheitspruefung.md:21

**What happens:** The sentence describes the CI, which has never run. During development most changes were only checked with some of the test files. Level 5 of the same list says honestly that the CI has not run yet, level 2 does not.

**Evidence:** Own count of daten/testlaeufe.json: 193 recorded runs, 34 with 12 or more files (the full runs on docs/tests.md), 159 with fewer. docs/ci.md and SICHERHEITSKONZEPT.md:126 ff. say that the workflows are prepared and have never run.

**Suggestion:** "446 Tests, viele davon spielen einen Angreifer. Auf GitHub sollen sie bei jeder Änderung laufen."

**Second opinion (confirmed):** The present tense describes something that has not happened yet. The workflow that would do it has never run, and during development most recorded runs covered only part of the test files. Level 5 of the same list and docs/ci.md say openly that the CI has not run, so the harm is small.

**How it was checked:** Counted daten/testlaeufe.json: 193 runs, 34 with 12 or more files, 159 with fewer. Read docs/ci.md:7-8 and the triggers in .github/workflows/pruefung.yml (pull\_request and push).

</details>

<details>
<summary><b>7.</b> The Fehlerprobe contains 388 mistakes, two of them were never tried, and the pages do not say so</summary>

**Place:** docs/fehlerprobe.md:5

**What happens:** "386 von 386" and "Alle eingebauten Fehler" (line 15) sound complete. dev/prove-tests.ts holds two more, which are left out on Windows: "a program that was killed leaves its two processes behind" and "a closed terminal leaves temporary files behind". As everything ran on Windows only, nobody knows whether the tests notice them. For the tests, the pages do name the two that were skipped. README.md:36 and daten/README.md:12 have the same gap.

**Evidence:** dev/prove-tests.ts:39-45 (NOT\_ON\_WINDOWS). My own script found 388 distinct entries in the file and 386 in daten/fehlerprobe.json. Exactly these two are missing.

**Suggestion:** Add to fehlerprobe.md: "Zwei weitere lassen sich nur unter Linux prüfen und sind noch nie gelaufen", with their names.

**Second opinion (confirmed):** dev/prove-tests.ts holds 388 mistakes, and two are left out on Windows. No page mentions them, although fehlerprobe.md speaks of 'Alle eingebauten Fehler' and docs/tests.md does name its two skipped tests. '386 von 386 eingebauten' is literally correct, because the two were never built in. So this is an omission, not a wrong figure.

**How it was checked:** Compared the entries of dev/prove-tests.ts with daten/fehlerprobe.json by script: 388 distinct names against 386, and exactly the two named ones are missing. Read lines 38-45 of the script. Searched fehlerprobe.md and daten/README.md for Windows and Linux: no hit.

</details>

<details>
<summary><b>8.</b> "Aus diesen Dateien sind alle Zahlen und Grafiken berechnet" is not true, and two test runs in the data are recorded wrongly</summary>

**Place:** daten/README.md:5

**What happens:** Whoever wants to recalculate cannot do so for several figures: the reasoning level of the main session (line 9 promises it), the table with 20/616/244 answers, the split 1:15 h / 1:25 h of the thinking time, the column "Prüfungen" of the 34 full runs, the long simulations, the checks by hand and the numbers of lines. In addition two runs with a few failures are stored with 0 passed tests.

**Evidence:** daten/laufzeiten.json: "hauptsitzung" contains no level. daten/testlaeufe.json: the only fields are zeit, tests, dateien, bestanden, fehlgeschlagen, uebersprungen, sekunden. Entry 2026-12-26T11:54:31Z: tests 410, bestanden 0, fehlgeschlagen 1. Entry 2026-12-26T14:05:48Z: tests 446, bestanden 0, fehlgeschlagen 5, uebersprungen 0.

**Suggestion:** "Aus diesen Dateien sind die meisten Zahlen und alle Grafiken berechnet", plus a list of what comes from elsewhere. Either add level and pruefungen to the data or correct line 9. Correct the two entries or set the unknown values to null.

**Second opinion (confirmed):** Several published figures cannot be recalculated from daten/: the split of the main session by level (20/616/244), its thinking time per version (1:15 h and 1:25 h), the column 'Prüfungen' of the 34 full runs, the long simulations, the checks by hand and the numbers of lines. daten/README.md:9 also promises a level for the main session that is not there. Two full runs have 0 passed tests, although only 1 and 5 failed.

**How it was checked:** Printed the fields of hauptsitzung in laufzeiten.json: no level and no split. 'level' occurs 64 times, once per agent. testlaeufe.json has only zeit, tests, dateien, bestanden, fehlgeschlagen, uebersprungen and sekunden. Checked every run for passed + failed + skipped = tests. The two named entries are wrong (410 tests with 0/1/2, 446 with 0/5/0). Three partial runs do not add up either: 2026-12-26T10:08:33Z, 10:14:07Z and 11:49:02Z.

**Suggestion of the second opinion:** As proposed, but also look at the three partial runs. The first bad entry can be corrected to 407 passed (410 - 1 - 2). For the second, set the unknown values to null.

</details>

<details>
<summary><b>9.</b> The README promises an emergency stop that works with a full disk and survives a restart, but not both hold at once</summary>

**Place:** README.md:17

**What happens:** "Der Notstopp steht auf jeder Seite, wirkt auch bei voller Festplatte und übersteht einen Neustart." Pressed while the disk is full, the stop exists in memory only and is gone after a restart, unless it could be stored in the meantime. The button is also only there once searching is switched on for an app (or the state is unknown).

**Evidence:** src/web/public/words.js:90-92 "Er ließ sich nicht speichern und wäre nach einem Neustart weg." src/worker/searcher.ts:104, 145-148 and 248 (kept in memory, stored later). KONZEPT.md:57 and ANLEITUNG.md:49 state the condition "Sobald eine Suche eingeschaltet ist".

**Suggestion:** "Sobald eine Suche eingeschaltet ist, steht der Notstopp auf jeder Seite. Er übersteht einen Neustart und wirkt auch bei voller Festplatte, lässt sich dann aber erst speichern, wenn wieder Platz ist."

**Second opinion (confirmed):** I reproduced it. Pressed while nothing can be stored, the stop works, but it is gone after a restart. As soon as there is space again, the program searches. The README sentence joins both promises without this limit, and SICHERHEITSKONZEPT.md:151 ('übersteht volle Festplatte und Neustart') does the same. The button is also missing while no app has searching switched on. Low, because the page warns at that moment, SICHERHEITSKONZEPT.md:100 mentions that it is not stored, and nothing goes out while the disk is full.

**How it was checked:** Temporary test with the real searcher and triggers that refuse every write. Before the restart: stopped true, stored false. After it: stopped false. Still full: 0 searches. After space was freed: 5 searches within 6 simulated hours. Test removed again. Read searcher.ts:104-105, 143-171 and 248, app.js:54-66, words.js:90-92, KONZEPT.md:57 and ANLEITUNG.md:49.

**Suggestion of the second opinion:** The proposed README text is right. Change SICHERHEITSKONZEPT.md:151 as well: "... wirkt auch bei voller Festplatte und übersteht einen Neustart, sobald er gespeichert ist".

</details>

<details>
<summary><b>10.</b> The statement about the guessable API key leaves out that a correction of our own opened the hole, and under which condition it worked</summary>

**Place:** docs/sicherheitspruefung.md:13

**What happens:** "Bis Runde 4 ließ er sich mit einer gestohlenen Anmeldung … Stück für Stück erraten" sounds as if it had always been possible and without prior knowledge. According to the report the hole came in with the corrections after round 3, and the attacker also had to know several adjacent characters of the key. The page is too strict on one point and silent about its own mistake on the other. docs/pruefrunden.md, table of round 4, has the same gap.

**Evidence:** docs/pruefberichte/runde-04.md:38 ("knows a few adjacent characters of the key", "Since this round, 12 matching characters of the STORED key are enough") and :46 ("Confirmed, and new in this round: before it, a guess had to contain the whole key").

**Suggestion:** "Eine Korrektur nach Runde 3 machte ihn vorübergehend erratbar: mit einer gestohlenen Anmeldung und einigen bekannten Zeichen des Keys. Runde 4 fand das, es ist behoben."

**Second opinion (confirmed):** 'Bis Runde 4' reads as if the key had always been guessable. According to the report and its second check, the hole was new in the state that round 4 examined. Before that, a guess had to contain the whole key. Piece by piece also worked in practice only with several adjacent characters known. The page is stricter with itself than necessary and leaves out that a correction caused the hole.

**How it was checked:** Read runde-04.md:34-50 (finding and second check, both 'confirmed'), pruefrunden.md:88 and the round 3 prompt on keys, which already names key\_misplaced as a new protection. The former code is not in the folder, so the origin rests on the two agents' reports.

**Suggestion of the second opinion:** "Eine Korrektur nach Runde 3 machte ihn vorübergehend erratbar: mit einer gestohlenen Anmeldung und praktisch nur, wenn man schon einige Zeichen des Keys kannte. Runde 4 fand das, es ist behoben." The word 'praktisch' is needed, because the second check calculated a chance of about 3 % per week without any known character.

</details>

<details>
<summary><b>11.</b> "146 Aussagen, jede doppelt geprüft" does not say that the check found 8 of them wrong and 53 incomplete</summary>

**Place:** docs/entwicklung.md:203

**What happens:** The sentence reads as if 146 statements had been confirmed. Each was checked once by a second agent, and only 85 were confirmed as they stood. docs/pruefrunden.md:31 shows "–" in the column "berechtigt". The result stands only in the English report.

**Evidence:** Own count of the lines "**Nachgeprüft:**" in docs/pruefberichte/recherche.md: 85 confirmed, 53 incomplete, 8 wrong, together 146. Wrong ones for example at lines 889, 988, 1208 and 1504.

**Suggestion:** "146 Aussagen aus deren Quellcode, jede von einem zweiten Agent nachgeprüft: 85 stimmten, 53 waren unvollständig, 8 falsch. Die Berichtigungen stehen dabei."

**Second opinion (confirmed):** The sentence is not false, since every statement was read by one agent and checked by a second. But it reads as a seal of quality and leaves out the result: only 85 of 146 were confirmed as they stood. The table in pruefrunden.md shows '–', and the German head of recherche.md gives no count either. The result stands only at each single statement.

**How it was checked:** Counted the verdicts after '**Nachgeprüft:**' in recherche.md by script: 85 confirmed, 53 incomplete, 8 wrong. Read four of the wrong ones (lines 889, 988, 1208, 1504) and the head of the report. Searched all pages for '146' and 'Aussagen'.

</details>

<details>
<summary><b>12.</b> Small figures contradict each other or the raw data</summary>

**Place:** docs/entwicklung.md:32

**What happens:** (a) The level table adds up to 20 + 616 + 244 = 880 answers, line 18 says 881. (b) The table has the main session on `max` until 11:43, but four agents of round 6 started at 11:38 with `xhigh`, although "Agents übernahmen das Level, das bei ihrem Start galt". (c) docs/tests.md:5 and :816 say 16.170 checks, the single tests in daten/tests.json add up to 16.169. (d) The chart testwachstum says "bei jedem vollständigen Lauf" but shows 26 bars, while docs/tests.md lists 34 full runs.

**Evidence:** (a) docs/entwicklung.md:18 and :32-34. (b) docs/entwicklung.md:147-150, daten/laufzeiten.json: start 10:38:48 to 10:38:49 UTC, level xhigh. (c) Own sum over 446 tests: 16169. (d) Counted in docs/bilder/testwachstum-hell.svg: 14 blue and 12 orange bars. Own count in testlaeufe.json: 34 full runs, 22 without and 12 with failures, so eight successful repeats are left out.

**Suggestion:** (a, b) Recalculate the table, with the change of level at or before 11:38, or explain the missing answer. (c) Use one of the two sums or say that one check lies outside the single tests. (d) Caption: "Wiederholungen ohne Änderung sind weggelassen" or show all 34.

**Second opinion (confirmed):** All four points are right, and all are tiny. (a) 20 + 616 + 244 = 880 against 881. (b) Four agents of round 6 started at 11:38 with xhigh, while the table has the main session on max until 11:43 and says that agents take over the level valid at their start. (c) The single tests add up to 16,169 checks, the summary in the same file says 16,170. (d) The chart promises a bar for every full run but has 26 for 34 runs.

**How it was checked:** Read entwicklung.md:18, 32-36 and 147-150, and laufzeiten.json (starts 10:38:48 to 10:38:49 UTC, level xhigh). Summed daten/tests.json (16,169) and compared it with its field zusammenfassung (16,170). Counted 14 blue and 12 orange bars in testwachstum-hell.svg against 22 full runs without and 12 with failures in testlaeufe.json, so eight successful runs are missing.

**Suggestion of the second opinion:** For (c) nothing needs to change on the page. 16.170 is the total in the summary of the run, and one line in daten/README.md about the difference of one is enough. (a), (b) and (d) as proposed.

</details>

## Privacy and readability

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The report on the design still contains numbers from the owner's real library and download queue, although the page says that such details were removed. | high | confirmed as **medium** |
| 2 | Three averages from the real Radarr list allow the share of movies with a file to be worked out. | medium | confirmed as **low** |
| 3 | The start page promises that every prompt is open, but the conversation in which the program was written is not published. | medium | confirmed |
| 4 | The research prompts name the exact versions of the owner's Radarr and Sonarr. | medium | confirmed as **low** |
| 5 | The start page says in the present tense that nothing can be merged without the automatic check, but this lock does not exist until the owner sets it up on GitHub. | low | confirmed |
| 6 | The chart of the growing test collection claims to show every complete run, but it leaves out 8 of the 34. | low | confirmed |
| 7 | The overview calls the review by agents of the same AI model an independent review. | low | confirmed |
| 8 | The section for trying it out does not say that Bun has to be installed first, in which version, or where the command has to be run. | low | confirmed |
| 9 | The timeline and the raw data show when the owner slept and, to the millisecond, when they wrote. | low | **rejected** |
| 10 | A few remarks about the owner and their computer have remained in prompts and reports. | low | **rejected** |
| 11 | Some removals carry the wrong label, so it looks as if data of the real library had been left behind on the computer. | low | confirmed |
| 12 | Five subheadings in the report on round 6 show literal asterisks instead of bold text. | low | confirmed |
| 13 | The table of reasoning levels adds up to 880 answers, while the total is given as 881. | low | confirmed |
| 14 | The stated level change and the levels of the first four agents of round 6 contradict each other. | low | confirmed |

<details>
<summary><b>1.</b> The report on the design still contains numbers from the owner's real library and download queue, although the page says that such details were removed.</summary>

**Place:** docs/pruefberichte/entwurf.md:110, 272, 378, 390, 399, 443, 452, 465, 467, 513 (also 66, 154 and test/states.test.ts:122)

**What happens:** Anyone can read how many downloads were waiting in both real apps, how many of them were paused, roughly how many movies are open, how many root folders there are and that no recycle bin is set. None of this names a person, but it is exactly what line 16 says was removed ('Entfernt sind nur Pfade, Keys und Angaben zur echten Bibliothek, jeweils sichtbar markiert'), and it cannot be taken back after publication.

**Evidence:** Read in the file: :110 'queues of &lt;number&gt; and &lt;number&gt;'; :390 '&lt;number&gt; and &lt;number&gt; are above 20 even without the paused ones' and '&lt;number&gt; pausierte zählen nicht mit' (&lt;number&gt;); :378 and :452 '50 GB free mean little while &lt;number&gt; downloads are still to come'; :399 'Many of them have a paused download'; \[Sentence about the library of the owner removed.\] Sonarr has &lt;number&gt; searches due at once'; \[Sentence about the library of the owner removed.\] about &lt;number&gt; movies are still open' (&lt;number&gt;); :467 'Alle &lt;number&gt; offenen Filme'; :513 'Simulation with the numbers of section 8: &lt;number&gt; searches'; :272 'The user has &lt;number&gt; root folders in Radarr and &lt;number&gt; in Sonarr'; :66 and :154 'Design §8 (no recycle bin ...)'. That section 8 holds the real numbers is stated in prompts/entwurf/03-kritik-nutzen.md:47: 'Look at section 8 with their real numbers'. test/states.test.ts:122 uses the same &lt;number&gt;. Reasoned, not proven: that each single number is real, because section 8 itself is not in the repository.

**Suggestion:** Replace these passages with the usual marker or with invented round numbers, and use another number in test/states.test.ts:122.

**Second opinion (confirmed as medium):** Line 16 says details of the real library were removed. Several are still there: 'queues of &lt;number&gt; and &lt;number&gt;' (:110), 'The user has &lt;number&gt; root folders in Radarr and &lt;number&gt; in Sonarr' (:272), '&lt;number&gt; and &lt;number&gt; ... \[Sentence about the library of the owner removed.\] The sentences right beside them were removed (:106, :235, :388, :443), so these were simply missed. The statement on the page is therefore false, and publication cannot be undone. I rate it medium rather than high: these are only totals without titles, names or addresses, and KONZEPT.md:37 already publishes figures from a real library on purpose. The weaker places (no recycle bin at :66 and :154, the test number) are harmless once the rest is gone.

**How it was checked:** Read every named line with its surroundings, and the prompt prompts/entwurf/03-kritik-nutzen.md:45-47, which says that section 8 holds 'their real numbers'. Searched docs, prompts, src, test and dev for these numbers. That each single number is real is reasoned, because section 8 is not in the repository.

**Suggestion of the second opinion:** Use only the visible marker. Do not put in invented round numbers: the page is headed 'Originalwortlaut', so invented numbers would be a new false statement. Places to cover: :110, :272, :378, :390, :399, :443, :452, :465, :467, :513. Changing the number in test/states.test.ts:122 is optional but costs nothing.

</details>

<details>
<summary><b>2.</b> Three averages from the real Radarr list allow the share of movies with a file to be worked out.</summary>

**Place:** docs/pruefberichte/runde-03.md:710 (same topic at :714)

**What happens:** A sentence with details of the real library was removed there, but the average size per movie remains three times: overall, with a file and without a file. From these, anybody can calculate how much of the owner's movie list is really there.

**Evidence:** The text reads 'A saved real Radarr list has &lt;number&gt; bytes per movie on average when indented: &lt;number&gt; with a file and &lt;number&gt; without'. (&lt;number&gt; - &lt;number&gt;) / (&lt;number&gt; - &lt;number&gt;) = &lt;number&gt;, so about &lt;number&gt; % of the movies have a file.

**Suggestion:** Remove the overall average, or all three values.

**Second opinion (confirmed as low):** The calculation is right: (&lt;number&gt; - &lt;number&gt;) / (&lt;number&gt; - &lt;number&gt;) = &lt;number&gt;, so about &lt;number&gt; % of the movies have a file. This is a detail of the real library, and line 17 of the same page says such details were removed. It is low because only a ratio comes out. The size of the library is not given.

**How it was checked:** Read docs/pruefberichte/runde-03.md:706-714 and recalculated. The figures appear nowhere else in docs, prompts or src.

**Suggestion of the second opinion:** Removing only the overall average is not enough. The next sentence says the limit is reached 'at about &lt;number&gt; movies for that mix', and 100,000,000 / &lt;number&gt; = &lt;number&gt; gives the same average back. Replace both the &lt;number&gt; and the &lt;number&gt; with the visible marker. The two values with and without a file can stay.

</details>

<details>
<summary><b>3.</b> The start page promises that every prompt is open, but the conversation in which the program was written is not published.</summary>

**Place:** README.md:11

**What happens:** The highlighted box says 'liegt hier alles offen: jeder Test, jeder gefundene Fehler, jeder Prompt und jede Arbeitsstunde'. A reader takes that to include the instructions from the human to the AI that wrote the program. Only the 64 prompts to the reviewing and researching agents are there. The exception appears only on a subpage.

**Evidence:** docs/entwicklung.md:214: 'Das Gespräch zwischen Mensch und Hauptsitzung ist nicht veröffentlicht, weil es private Angaben enthält.' prompts/README.md:5 says the same. The sentence just above it, docs/entwicklung.md:212, also says 'Alles wird offengelegt, auch Prompts'.

**Suggestion:** In README.md:11 write 'jeder Auftrag an die prüfenden Agents' instead of 'jeder Prompt', and add: 'Nicht veröffentlicht ist nur das Gespräch mit der Hauptsitzung, weil es private Angaben enthält.' Adjust docs/entwicklung.md:212 in the same way.

**Second opinion (confirmed):** README.md:11 says without exception that 'jeder Prompt' is open. The instructions to the session that wrote the program are missing, and the README never says so. The exception stands only on two subpages (docs/entwicklung.md:214, prompts/README.md:5). It is a false statement in the most prominent box, on exactly the point the owner cares about.

**How it was checked:** Read README.md completely, docs/entwicklung.md:206-214 and prompts/README.md:5. Counted 64 prompt files, all of them for agents.

**Suggestion of the second opinion:** Write 'jeder Auftrag an die 64 Agents' instead of 'an die prüfenden Agents', because 8 of them did research and 3 criticised the design. Add the sentence about the unpublished conversation. docs/entwicklung.md:212 needs no change, because the exception stands directly below it at :214.

</details>

<details>
<summary><b>4.</b> The research prompts name the exact versions of the owner's Radarr and Sonarr.</summary>

**Place:** prompts/recherche/01 to 08 (all eight files), lines 30 and 32

**What happens:** The prompts say which versions run in the owner's home. This tells strangers which known weaknesses would fit, and prompts/README.md:7 says that details of the real library were replaced.

**Evidence:** A search for 'installation in question' finds all eight files. The lines read 'the installation in question is &lt;version&gt;' (Radarr) and 'installation in question is &lt;version&gt;' (Sonarr).

**Suggestion:** Remove the half-sentences about 'the installation in question' and keep only the versions that were examined.

**Second opinion (confirmed as low):** The facts are right: all eight prompts name &lt;version&gt; and &lt;version&gt; as 'the installation in question'. The effect is small. \[Sentence about the versions of the apps of the owner removed.\] No address or name is given. prompts/README.md:7 is not broken either, because it speaks of details of the library, not of app versions.

**How it was checked:** Searched for 'installation in question': 16 hits in 8 files, at lines 30 and 32. \[Sentence about the versions of the apps of the owner removed.\]

**Suggestion of the second opinion:** Do not delete the half-sentences silently. prompts/README.md:7 promises 'Unverändert im Wortlaut' with visible replacements. Replace only the two version numbers with a visible marker such as &lt;version&gt;, and add 'Versionen' to the list in prompts/README.md:7.

</details>

<details>
<summary><b>5.</b> The start page says in the present tense that nothing can be merged without the automatic check, but this lock does not exist until the owner sets it up on GitHub.</summary>

**Place:** README.md:59

**What happens:** 'Für Pull Requests ist eine automatische Prüfung vorbereitet. Erst wenn sie bestanden ist, lässt sich etwas übernehmen.' On the day of publication the second sentence is untrue: without the imported ruleset anything can be merged. The workflows have also never run, which the start page does not say.

**Evidence:** docs/ci.md:8: 'Diese Workflows sind geschrieben, aber noch nie gelaufen ... Die Sperre beim Merge greift erst nach der Einrichtung.' docs/ci.md:62: 'Ab dann gilt auf dem Hauptzweig ...'. docs/ci.md:5 has the same unconditional sentence, but the warning stands directly below it.

**Suggestion:** Write: 'Sie ist noch nie gelaufen. Erst nach der Einrichtung auf GitHub sperrt sie das Übernehmen, bis alles bestanden ist.'

**Second opinion (confirmed):** README.md:59 says 'Erst wenn sie bestanden ist, lässt sich etwas übernehmen.' According to docs/ci.md:8 and :62 this holds only after the ruleset has been imported by hand, and the workflows have never run. The word 'vorbereitet' softens only the first sentence. On the day of publication the second one is untrue.

**How it was checked:** Read README.md:59 and docs/ci.md:5, :8 and :58-66, and saw that .github/rulesets/main.json is only a file to import. docs/ci.md itself has the warning directly below its sentence and is fine.

</details>

<details>
<summary><b>6.</b> The chart of the growing test collection claims to show every complete run, but it leaves out 8 of the 34.</summary>

**Place:** docs/bilder/testwachstum-hell.svg:5 and testwachstum-dunkel.svg:5 (shown in README.md:54-57 and docs/tests.md)

**What happens:** The caption says 'Anzahl der Tests bei jedem vollständigen Lauf, in zeitlicher Reihenfolge'. Whoever counts the bars and compares them with the table 'Alle 34 vollständigen Läufe' directly below finds a contradiction. All omitted runs were successful, so the share of failed runs looks larger than it was.

**Evidence:** Counted in the SVG: 26 bars. Table in docs/tests.md: 34 runs. The sequence matches exactly if repeated successful runs with the same number of tests are drawn once (127 twice, 151 twice, 188 twice, 205 once, 446 once left out: 8). A search for an explanation in docs, daten/README.md and dev found none.

**Suggestion:** Add to the caption: 'Wiederholte erfolgreiche Läufe mit gleicher Testzahl sind zusammengefasst', or draw all 34.

**Second opinion (confirmed):** The caption says 'bei jedem vollständigen Lauf', but there are 26 bars against 34 rows in the table below. All 8 omitted runs were successful. The chart therefore shows 12 of 26 runs as failed, while it was 12 of 34. No explanation is given.

**How it was checked:** Counted the bars in both SVG files (26 each). Took the 34 rows from docs/tests.md and merged successful repeats with the same number of tests: this gives exactly 26 entries in the same order. Found no explanation in docs/tests.md, daten/README.md or dev.

</details>

<details>
<summary><b>7.</b> The overview calls the review by agents of the same AI model an independent review.</summary>

**Place:** README.md:37

**What happens:** Whoever only skims the table 'Auf einen Blick' reads 'Unabhängige Prüfung: 9 Runden mit 53 Agents'. The box further up says that no independent human has checked the program, and the list of what is missing names exactly this review. The same word is used for two different things.

**Evidence:** README.md:11 'aber noch kein unabhängiger Mensch' and the section 'Was noch fehlt': 'Eine Prüfung durch einen unabhängigen Menschen.' docs/entwicklung.md:28: 'Alles entstand mit einem einzigen Modell'.

**Suggestion:** Name the row 'Prüfung durch KI-Agents'. daten/laufzeiten.json also calls round 1 'unabhängige Sicherheitsprüfung'.

**Second opinion (confirmed):** README.md:37 names the row 'Unabhängige Prüfung', while :11 and :72 on the same page say that an independent check is still missing. The author and all reviewers are the same model (docs/entwicklung.md:28), and the main session gave them their tasks. The row does say '53 Agents' and the box is clear, so nobody is seriously misled. It is still a flattering label.

**How it was checked:** Read README.md:11, :37 and :72, docs/entwicklung.md:28 and docs/pruefrunden.md, and searched all documents for 'unabhängig'.

**Suggestion of the second opinion:** Renaming the row to 'Prüfung durch KI-Agents' is enough for the start page. If the name of round 1 is changed too, change it everywhere: docs/entwicklung.md:48, prompts/README.md:11, prompts/runde-01/01-sicherheitspruefung.md:7 and daten/laufzeiten.json:73. docs/sicherheitspruefung.md:23 also says 'Unabhängige Agents' but explains it there as 'ohne Vorwissen'.

</details>

<details>
<summary><b>8.</b> The section for trying it out does not say that Bun has to be installed first, in which version, or where the command has to be run.</summary>

**Place:** README.md, section 'Ausprobieren' (command at line 47)

**What happens:** Somebody who has just downloaded the folder and follows only this section gets an error that the command bun was not found. Bun is only mentioned with a link in line 6, and the required version only in the manual.

**Evidence:** ANLEITUNG.md:11: 'Du brauchst nur Bun ab Version 1.4.' The section in README.md does not mention it. With Bun 1.4.5 the command itself works: in a fresh copy the demo started, printed its address and a setup code, and the page answered with the login. What an older Bun does was not tried.

**Suggestion:** One sentence before the command: 'Installiere Bun ab Version 1.4, öffne ein Terminal im heruntergeladenen Ordner und starte:'

**Second opinion (confirmed):** The section 'Ausprobieren' gives only 'bun run demo'. The README names Bun once, in line 6, without a version. The section points to the manual only for using one's own apps, not for the demo. Somebody without Bun gets 'command not found'. It is small, because line 6 links to Bun and the manual states version 1.4.

**How it was checked:** Read README.md:42-50 and ANLEITUNG.md:9-17, and searched README.md for '1.4', 'install' and 'bun.sh': only line 6 matches. package.json has no entry for a minimum version. I did not try an older Bun.

</details>

<details>
<summary><b>9.</b> The timeline and the raw data show when the owner slept and, to the millisecond, when they wrote.</summary>

**Place:** docs/bilder/zeitstrahl-hell.svg:5, docs/bilder/zeitstrahl-dunkel.svg:5, daten/laufzeiten.json:12 ('abschnitte')

**What happens:** The pages openly say when work was done. The label 'Nachtpause' over the gap from about 02:41 to 09:34 goes further, because it states a night's rest. The 14 sections in the raw data begin when a message from the human arrived, so they also show the shorter absences exactly.

**Evidence:** Looked at the rendered picture: a grey area labelled 'Nachtpause'. daten/laufzeiten.json holds 14 pairs of times such as '2026-12-25T20:34:48.345Z'. docs/entwicklung.md explains that a section counts from the arrival of a message.

**Suggestion:** Label the area 'Pause' or leave the label out, and round the times in 'abschnitte' to whole minutes or longer steps.

**Second opinion (rejected):** The times are published on purpose and explained openly. docs/entwicklung.md:220-221 says that a section runs from the arrival of a message to the last answer and that waiting for the human is not counted, and :24 speaks of pauses in which nobody worked. 'Nachtpause' only names a gap at night on one single date and does not claim that anyone slept. The proposed change would hide nothing, because the gap stays visible in the picture and in the tables with the start times. This is a matter of taste.

**How it was checked:** Read the SVG source (grey area from 02:41 to 09:34), the 14 sections in daten/laufzeiten.json and docs/entwicklung.md:5, :24 and :216-226.

</details>

<details>
<summary><b>10.</b> A few remarks about the owner and their computer have remained in prompts and reports.</summary>

**Place:** prompts/entwurf/03-kritik-nutzen.md:45-47; docs/pruefberichte/runde-04.md:371 and 475; prompts/runde-04/07-anzweifeln-dokumente.md:140; docs/pruefberichte/runde-02.md:1430; prompts/runde-02/08-anzweifeln-dokumente.md:372

**What happens:** They describe the owner ('They run a home server, are not a programmer'), their purpose ('German audio is the main purpose for this user') and the equipment of the computer (17 GB of memory, 16 processors). Each is harmless by itself, but none is needed to understand the findings.

**Evidence:** Read at the places named. A search for names, user folders, machine names, session numbers, e-mail addresses and device brands found nothing further.

**Suggestion:** Shorten the sentences: 'the person who uses it', 'German audio is the main purpose', 'on the test computer'.

**Second opinion (rejected):** The report itself calls each remark harmless, and none identifies a person. The claim that none is needed is wrong for the computer. In runde-04.md:475 the 17 GB qualify a memory measurement. In runde-02.md:1430 '16 processors' is a worked example from reading the code ('14 copies'), not a statement about the owner's computer. That German audio matters is already published on purpose in KONZEPT.md:37. The pages promise the original wording and list exactly what was removed, and these remarks do not belong to that. Shortening them silently would break that promise.

**How it was checked:** Read all named places, plus runde-02.md:1432-1440, where the finding is marked plausible\_from\_reading and the check calculates 2, 6 and 14 lanes for 4, 8 and 16 processors. Read KONZEPT.md:37 and prompts/README.md:7.

</details>

<details>
<summary><b>11.</b> Some removals carry the wrong label, so it looks as if data of the real library had been left behind on the computer.</summary>

**Place:** docs/pruefberichte/runde-03.md:384 and 390; docs/pruefberichte/runde-06.md:865; prompts/runde-03/04-anzweifeln-keys.md:131 and 133

**What happens:** The marker '\[Satz mit Angaben zur echten Bibliothek entfernt.\]' stands where the text is about leftovers of the demo and of tests in the temporary folder. A reader understands 'Left behind: \[details of the real library\]' and 'It has already happened on this computer: \[details of the real library\]', which would be a serious leak that the report does not describe.

**Evidence:** runde-03.md:384 is about dev/demo.ts, whose data is invented, and :390 continues with 'four demo folders exist'. runde-06.md:865 is about test folders. Only reasoned from the context: what was removed is no longer visible.

**Suggestion:** Use '\[Angabe zum Computer entfernt.\]' at these places.

**Second opinion (confirmed):** In all places the text is about leftover folders of the demo or of tests. As it stands, a reader sees 'Left behind: \[details of the real library\]' and 'It has already happened on this computer: \[details of the real library\]'. That suggests a leak that did not happen, and it describes the project's own removal wrongly. What stood there can only be reasoned from the context.

**How it was checked:** Read runde-03.md:380-392, runde-06.md:865 and prompts/runde-03/04-anzweifeln-keys.md:125-135. The demo uses invented titles, :390 continues with 'four demo folders exist', and runde-06.md:865 continues with folders that could not be told apart from those of other reviewers.

**Suggestion of the second opinion:** Use the new label, and also add 'Angaben zum Computer' to the sentence at the top that lists what was removed (runde-03.md:17, runde-06.md:17, prompts/README.md:7). Otherwise that list becomes incomplete.

</details>

<details>
<summary><b>12.</b> Five subheadings in the report on round 6 show literal asterisks instead of bold text.</summary>

**Place:** docs/pruefberichte/runde-06.md:806, 808, 817, 819, 821

**What happens:** On GitHub the reader sees '**Read completely:**', '**Checked and found in order:**', '**Run:**', '**Left in the folder:**' and '**Not done:**' with the asterisks, because they are escaped.

**Evidence:** The source reads '\\*\\*Read completely:\\*\\*' and so on. Rendered with Bun's GitHub-style Markdown, the asterisks appear in the text.

**Suggestion:** Remove the backslashes in these five lines.

**Second opinion (confirmed):** The asterisks are escaped in these five lines, so they appear as text. It is only a matter of appearance, but visible and clearly unintended.

**How it was checked:** Rendered the five lines with Bun's Markdown: each gives '&lt;p&gt;**Read completely:**' and so on, without bold. The other escaped asterisks (runde-02.md:543, runde-03.md:729, runde-04.md:673) are in other sentences and are not subheadings, so only these five lines need the change.

</details>

<details>
<summary><b>13.</b> The table of reasoning levels adds up to 880 answers, while the total is given as 881.</summary>

**Place:** docs/entwicklung.md:32-34 against :18

**What happens:** 20 + 616 + 244 = 880, but line 18 and daten/laufzeiten.json say 881. One answer is missing from the split, on a page that says 'Geschätzt ist nichts' (line 218).

**Evidence:** Calculated from the table; daten/laufzeiten.json has 'antworten': 881 for the main session. The raw data does not show which level the missing answer had.

**Suggestion:** Assign the missing answer, or say below the table why it is not counted.

**Second opinion (confirmed):** 20 + 616 + 244 = 880, but docs/entwicklung.md:18 and daten/laufzeiten.json say 881. Nothing on the page explains the difference, although it says 'Geschätzt ist nichts'.

**How it was checked:** Added up the table and compared it with 'antworten': 881 in the raw data. The first period ends at 21:48 and the second starts at 21:54, but a section of work starts at 21:51:06. The missing answer probably lies there. That is reasoned, not proven.

</details>

<details>
<summary><b>14.</b> The stated level change and the levels of the first four agents of round 6 contradict each other.</summary>

**Place:** docs/entwicklung.md:33-36 against :147-150

**What happens:** The table says that `max` applied until 26.12. 11:43, and line 36 says 'Agents übernahmen das Level, das bei ihrem Start galt'. Four agents of round 6 started at 11:38 and are listed with `xhigh`. One of the statements cannot be right.

**Evidence:** Read in the tables; daten/laufzeiten.json also lists round 6 with 'xhigh'. Which statement is wrong cannot be seen from the repository.

**Suggestion:** Check the recording and correct the time of the change, or add why round 6 already ran with `xhigh`.

**Second opinion (confirmed):** The table gives `max` until 11:43, and line 36 says that agents took over the level valid at their start. Four agents started at 11:38:48 and 11:38:49 with `xhigh`. Both cannot be true. The difference is five minutes and changes no result.

**How it was checked:** Read docs/entwicklung.md:32-36 and :147-150 and listed start and level of all round 6 agents from daten/laufzeiten.json (10:38:48 to 10:38:49 UTC, all `xhigh`). All agents before round 6 have `max`. The repository does not show which statement is wrong.

</details>

## What was checked, even without a finding

<details>
<summary>Core</summary>

- Question 1, vanished files: both findings of round 9 are fixed for the scenarios in the report. My own runs gave (A) 61 shown and 21 refused, also in the dry run, (B) 39 shown and no search in the next 2 days, (C) 60 shown. For the season that a search re-reads, I rely on the new test: it passes and notices the old mistake.
- Question 1, page: all four findings are fixed for the scenarios in the report. I ran the late failure in both directions, the lost message in both cases (a) and (b), and the list that had to start again. With two apps of the same name, the focused 'Löschen' opens the window with the address of the second app. The gap in the hidden tab is covered by the existing test, which I ran. The cards under 'Hinweise' I only read.
- Question 2, vanished files: 8 random histories of 90 checks each, with files that vanish, come back and arrive, restarts, and confirmations while more files vanish. I compared them with a separate count of my own. The number shown was always right, no search went out while a loss was open, and confirming released exactly the counted files.
- Question 2, page: messages stay through failed looks and 'Noch einmal versuchen', and go away when another page is opened. Findings 2 and 3 above are what the corrections broke there.
- Question 3: making test/half-year.test.ts less strict is right. With the old rule, start value 310 for Sonarr fails with exactly one complaint: an episode that is not monitored is in the queue, and no monitored one. With the new rule it passes. A monitored episode in the queue is still noticed. An order for a single item that is not monitored is still caught by two other rules in the same check. That Sonarr turns down releases for episodes that are not monitored is from my knowledge of its source code, not run. It also matches KONZEPT.md:43.
- Question 4: every mistake belongs to exactly one part. I computed this from the real list with 386 entries: four parts of 97, 97, 96 and 96, and also for 1, 2, 3, 5 and 7 parts. The workflow uses 1 to 4 of 4. Wrong numbers (0/4, 5/4, 1/0) and '--part 2/4' with a space end with an error instead of looking like a success. On Linux there are two more entries, which I only read.
- All 386 entries of dev/prove-tests.ts still fit the present source text. I ran 14 of the new or changed entries, and all were noticed.
- Tests run on the unchanged code: 'files that vanish' (18 passed) and the half-year simulation with start value 310 for Sonarr. The searcher tests (102), states (22), page (18) and controls (6) I ran only with my possible fixes, and all passed.
- Only read, without a finding: the new limits by number instead of by age for 'attempts' and 'queued' in store.ts, and the address in the window for deleting a connection.
- Not checked: a real Radarr or Sonarr, a real browser, screen readers, Linux, the whole test suite, the rest of dev/prove-tests.ts, the type check, the sign-in, and whether the new tests that depend on time stay reliable on a very slow computer.
- The source files in my copy are back to their original state, and my temporary files are removed.

</details>

<details>
<summary>CI/CD</summary>

- Pinned versions: all six foreign actions belong to the named tags (compared with the public tag lists on github.com; codeql-action through its annotated tag). All inputs used exist in the action.yml of the pinned commits. The checksums of Gitleaks 8.30.1 and Actionlint 1.7.12 match the published checksum files, and the file names are right.
- Workflow structure, by reading: permissions of the called workflow fit within those of both callers, no concurrency deadlock (the called workflow sees the name of its caller), artifact names are unique within a run, the composite action is used after the checkout, exit codes with tee hold because of pipefail, the number 8 in the last job matches its `needs`, 4 parts match --part. jq is not installed here, so the jq expressions were only read.
- Merging in spite of a failure: skipped, cancelled and failed jobs all make "Freigabe" fail, a workflow that does not run leaves the check pending, and the daily and release runs report under another name ("Alles / Freigabe"), so they cannot stand in for it. I found no way around it except the one docs/ci.md names (a pull request that changes the check itself).
- Ruleset: the rule types and values are the ones I know from GitHub's interface; I did not compare every value with the documentation. The import itself could not be tried, neither on the page nor with gh. No bypass means that it applies to the owner as well, but an administrator can edit or delete the ruleset, so nobody is locked out for good. Dependabot is not blocked by the rules themselves; its pull requests run with read-only rights like those from forks, and I did not verify the CodeQL upload for that case beyond what I know.
- Secret search: I rebuilt the 222 default rules of Gitleaks 8.30.1 in a script and ran them over all files of the project: no hit. A control file with two invented keys was found. Not covered: the real program, its decoding of encoded text, and the commit history, which does not exist yet.
- The two tests that were always skipped on Windows, line by line against src/start.ts, boot.ts and guard.ts: both should pass on Linux. The one risk I saw, that the setup code appears before the worker has made the folder "secret", did not occur in 12 normal starts (25 to 47 ms ahead) or in 4 starts under heavy load. Only measured on Windows.
- Other platform points, by reading: socket path lengths under /tmp and in the mutation test, umask and rights, uid of the user "runner", time zone UTC, short Windows paths such as RUNNER\~1, line ends, spelling of all links and imports in capitals and small letters (645 checked by script), Linux packages in bun.lock, and in Bun's public source the deletion of the socket file and BUN\_FEATURE\_FLAG\_NO\_ORPHANS on Linux. Nothing found. Nothing was run on Linux.
- Mutation test on Linux: 388 mistakes, 97 per part. From the recorded test times I estimate about 4 minutes per part on this computer with two at once, far below the limit of 45. I read the mistakes in start, guard, vault, store and server for ones that only Windows would notice and found none.
- Timing on slow computers: test/robust.test.ts (largest library) and test/unwritable.test.ts were run on four processors with five other busy programs. The slowest step took 2191 of 4000 ms, all tests passed. The other time limits were only read.
- Tests that were run: start (26 passed, 2 skipped), unwritable, sessions, source, part of robust, the simulation with start values 1004 (Radarr) and 1004-1005 (Sonarr), which belong to the first CI run, the type check and dev/check-docs.ts. All passed. JUnit output together with --parallel works, and a -t that matches nothing ends with exit code 1.
- Safety of the CI: no untrusted text is put directly into a script, checkout keeps no credentials, rights are minimal for each job, no secrets are used, and the release job runs only after the whole check. Apart from finding 3 I found no unpinned download.
- Release workflow: tag comparison, ancestor check, archive, attestation inputs and `gh release create --draft --verify-tag` look right by reading. It was not run.
- SECURITY.md and the pull request template: the link in the template leads to the right address from a pull request, the anchor in SECURITY.md exists and "Bekannte Grenzen" is there. GitHub's documentation now calls the tab "Security and quality" instead of "Security"; it can still be found, so this is not listed as a finding.
- First steps of the owner: pushing everything, adding the licence text on the page and then importing the ruleset works in that order, and docs/ci.md says that the licence is easiest first. It requires that the branch is called main, because the workflow, the template and the release check name it. Until findings 1 and 2 are fixed, the first run on main is red.
- Not checked: `bun install --frozen-lockfile` and `bun audit` (no installs), the sign-in, the whole test suite, and anything on GitHub itself.

</details>

<details>
<summary>Figures</summary>

- Running times, recalculated from daten/laufzeiten.json with my own script and found right: main session 8:50 h (2:42 h thinking), 64 agents 17:25 h (7:25 h), together 26:15 h and 10:08 h, tool calls, tokens, wall-clock times, start and end in German time, sums per round, and all 64 agent rows in docs/entwicklung.md and prompts/README.md (one trivial rounding: "1 min" for 22 s of thinking).
- Findings: 223 in total, 12/73/33/32/13/26/18/10/6 per round, 2 high, 41 medium, 171 low and 9 rejected (if the two unchecked ones are counted as justified). The tables of all nine reports match daten/befunde.json in title, severity and verdict.
- Tests: 446, of which 444 passed, 0 failed and 2 skipped, test and check counts and durations of all 24 files, the eight areas, 193 runs with 12,280 tests and 63 with failures, and the 34 full runs match the raw data. The one test with 0 recorded checks does check something, it waits for a text and fails without it.
- Fehlerprobe: 386 entries, sections of the page add up, all are recorded as noticed, all names exist in dev/prove-tests.ts.
- 8,274 lines of program, 8,253 lines of tests, 26 packages in bun.lock, 16/2/2 in the Huntarr table: right.
- Pictures: texts and bar lengths of the light versions of denkzeit, zeitstrahl, befunde, tests and testwachstum fit the data, apart from the caption named in finding 12. The dark versions were not compared line by line.
- docs/pruefrunden.md, "Was gefunden wurde": the descriptions of the medium and high findings of rounds 1, 2, 3, 4, 7 and 8 were compared with the reports, and their content is right. For round 6 I checked mainly the severities and the two unchecked findings. The nine rejected findings are quoted correctly.
- "Wie es heute ist" was confirmed by reading the code for most rows, among them: whole-key recognition, 10 failed attempts in 10 minutes, real copies of shortened texts, limit of 200,000 entries over all lists, minimum versions, deleting ends a running check, whole seasons from two episodes, emergency stop in memory and stored later, only Retrievarr itself confirms a stop, connection restored within a minute, second start on the same port refused, reset command names the folder and stops without an account, whole check after a vanished file, left-out log lines are reported. Not every row was traced in the code.
- Huntarr table: the 20 numbered findings of the public review (read online) match numbering and content of the table, including that its summary speaks of 21. The tests named for each row exist and cover the topic. test/routes.test.ts also covers finding 7 (/api/setup/clear).
- The other entries of "Was die Agents ohne Erfolg versucht haben" are backed by the reports: redirecting a stored key, repeated setup, forged headers, similar paths and wrong methods, foreign websites, prepared titles, overtaking the emergency stop. Several of these were checked by the agents by reading only (runde-01.md:238-240).
- "Fünf Ebenen", rules in the source: test/source.test.ts really checks no runtime dependencies, no foreign server, only three search commands, no decrypting code in the web process. I ran this file (14 passed) and test/unwritable.test.ts (10 passed).
- The limits (no Linux, no containers, no human reviewer, no real search, CI never run) are named openly in README.md, docs/sicherheitspruefung.md, docs/ci.md and SICHERHEITSKONZEPT.md. Failed runs, the stopped agent and rejected findings are published, and the red run near the end is explained.
- Could not be checked: "vorher 992" of 1500 requests (docs/tests.md:763, docs/pruefrunden.md:113). No report and no raw data contains this number, the agents of round 7 measured the standstill at request 675 and 676.
- Could not be checked, because nothing in the project proves it: the table of the long simulations, the checks by hand (real library, look of the page, search for real keys), the split 1:15 h / 1:25 h, the three weak tests mentioned in docs/fehlerprobe.md, the reason given for the red run, and whether source, tests and Fehlerprobe belong to exactly the same state (all files of my copy have the same time stamp).
- Not done: the whole test suite and the whole Fehlerprobe (as instructed), the program on Linux, `bun audit`. The sign-in itself was not tested, finding 4 only concerns what the pages say about its review.

</details>

<details>
<summary>Privacy and readability</summary>

- Privacy, searched by script in all files: no user name, user folder, machine name, session number, e-mail address, UUID, device brand or key-like string of the owner. All IP addresses are private, documentation or special ranges. Movie and series titles in the sample data and the screenshot are invented as far as I can judge.
- Picture oberflaeche.jpg: viewed, shows only the demo. The file contains no Exif, XMP, Photoshop or path text.
- Rendering: all Markdown files were converted with Bun's GitHub-style renderer and searched for wrong table cells, unbalanced details, missing blank lines, open code fences, Markdown in summaries, visible entities or backslashes, accidental strikethrough, formulas, emoji codes, footnotes and stray HTML. Only the asterisks in finding 12 remained.
- All seven pictures were rendered in light and dark with a local headless browser: readable, same content, no cut-off text.
- Links: 'bun dev/check-docs.ts' checked 760 links in 178 documents, none leads nowhere.
- Demo: started with 'bun run demo' in a fresh copy with Bun 1.4.5. It started, printed address and setup code, and the page answered. The copy lay below a folder with node\_modules, but the demo imports only Bun, Node and its own files.
- Start page: purpose, limits, state and links are understandable within about a minute and the length is reasonable. The lines of program and tests (8,274 and 8,253), 10:37 h, 8:50 h, 17:25 h, 64 agents, 193 recorded runs, 12,280 tests and 63 runs with failures match the files and raw data.
- Rounds and findings: 53 agents, 223 findings, 214 justified and 9 rejected add up.
- German: README.md, ANLEITUNG.md, SECURITY.md, prompts/README.md, daten/README.md, docs/ci.md, docs/entwicklung.md, docs/pruefrunden.md and docs/sicherheitspruefung.md were read completely. In docs/tests.md I read the German text, in docs/fehlerprobe.md the beginning and end. I found no grammar or spelling mistakes worth reporting.
- Licence: there is no LICENSE file yet although AGPL-3.0 is named. docs/ci.md:66 openly lists this as a step, so it is not reported as a finding. It should be done before or right at publication.
- Not checked: the real display on GitHub, including the Mermaid diagram in docs/ci.md, which I only read. The workflows were not run.
- Not checked completely: docs/pruefberichte/recherche.md and the long verification prompts were searched by script and read only in part.
- Not run: any test, 'bun run check' and dev/prove-tests.ts. The sign-in was left out as instructed.
- Left behind by my check: \[Sentence about the computer removed.\] I did not delete it because it lies outside my folder and several similar ones exist. My temporary files inside the folder are removed.

</details>
