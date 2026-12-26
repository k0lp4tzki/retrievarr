# Round 12: a last look before the upload

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions: setup on GitHub, first run under Linux, privacy and the rights of others.

|  |  |
|---|---|
| Start | Dec 26, 16:54 (CET) |
| Duration | 43 min |
| Findings | 17, of which 14 were justified |
| Agents | 6, 1:12 h in total |
| Reasoning | level xhigh, 0:14 h of pure thinking time |
| Tool calls | 288 |
| Prompts | [prompts/round-12](../../prompts/round-12/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Setup on GitHub

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | While the repository is private, both CodeQL jobs and therefore "Freigabe" can never turn green, and no page says so. | medium | confirmed |
| 2 | "Einmal einrichten" has the wrong order for the plan and does not say that three of its five steps need a public repository. | medium | confirmed as **low** |
| 3 | No page tells the owner what becomes visible to everybody, for good, when the private repository is made public. | medium | confirmed |
| 4 | One sentence about the merge lock is wrong as soon as the repository is on GitHub, and about a dozen more become wrong with the first run or the licence file. | medium | confirmed |
| 5 | Whoever switches on CodeQL's "Default setup" on the page that step 3 opens blocks every merge, and docs/ci.md does not warn of it. | low | confirmed |
| 6 | The check does not start by itself for the first pull request of a stranger, although docs/ci.md says it runs for every one. | low | confirmed |
| 7 | SECURITY.md sends people to a button that does not exist until a later step of the setup, and names a tab that GitHub has renamed. | low | confirmed |
| 8 | The project's own condition for a public beta cannot be met before the repository is public. | low | **rejected** |
| 9 | package.json allows version 3 of the AGPL only, while three pages just say "AGPL-3.0". | low | **rejected** |

<details>
<summary><b>1.</b> While the repository is private, both CodeQL jobs and therefore "Freigabe" can never turn green, and no page says so.</summary>

**Place:** docs/ci.md:58

**What happens:** The plan is to look at and correct the first run in the private repository before publishing. On a free account, GitHub refuses the results of code scanning for private repositories. "Statische Analyse (javascript-typescript)" and "Statische Analyse (actions)" therefore end red at the upload, and "Freigabe" counts that as a failure, as intended. Nothing in the program or the workflow can correct this. The owner would look for a mistake that is not there. The daily check (04:23 UTC) and every pull request of Dependabot would be red as well, each with a full run.

The private phase also uses up a limited allowance: GitHub Free includes 12 USD of computing time per month, Linux costs 0.006 USD and Windows 0.010 USD per started minute. By its time limits, one run of the 15 jobs can cost at most about 2.40 USD. I estimate 0.40 to 0.50 USD, so the daily check alone could use up a month's allowance. Without a payment method, GitHub then blocks further runs.

**Evidence:** Read in GitHub's documentation. (1) "If you are on a GitHub Free or GitHub Pro plan, you can only use code scanning on repositories that are publicly available" (docs.github.com, code-security/reference/code-scanning/troubleshoot-analysis-errors/advanced-security-must-be-enabled). (2) Prices, rounding and the block: billing/reference/actions-runner-pricing and billing/concepts/product-billing/github-actions. Read in the source of codeql-action at the pinned commit 536ab0c: api-client.ts:417-464 turns this 403 into an error, and analyze-action.ts:451 calls setFailed. pruefung.yml:162-189 has no exception, and pruefung.yml:236 demands "success" from all eight groups. I parsed the workflow: 15 jobs, 385 minutes of time limits, 20 of them on Windows. The estimate per run is reasoned from the recorded test times, not measured on GitHub.

**Suggestion:** Add to docs/ci.md, before the steps: "Solange das Repository privat ist, sind die beiden Jobs „Statische Analyse“ und deshalb auch „Freigabe“ immer rot: CodeQL nimmt GitHub bei kostenlosen Konten nur in öffentlichen Repositorys an. Alle anderen Jobs müssen grün sein. Private Läufe verbrauchen außerdem das monatliche Freikontingent, auch die tägliche Prüfung." Leave the workflow as it is: a job that is skipped while private would rightly fail "Freigabe" too.

**Second opinion (confirmed):** I could not refute it. On GitHub Free, code scanning is only available for public repositories. The pinned action turns the resulting 403 into a failed step, and "Freigabe" accepts nothing but "success" from all eight groups. The workflow uses the default upload setting (always) and has no exception. The daily check calls the same workflow, so it is red every day too. Two limits. First, the plan to start private is written nowhere in the folder, I only have it from the finding. If the repository is created public, this does not arise. Second, the log names the cause ("Code Security must be enabled for this repository to use code scanning"), so the owner would not search entirely in the dark. The cost part holds as arithmetic: 12 USD a month is included, and 30 daily runs exceed it from 0.40 USD per run. Whether a run really costs 0.40 to 0.50 USD is an estimate that I could not confirm.

**How it was checked:** Read in github/docs: advanced-security-must-be-enabled.md, gated-features/code-scanning.md, actions-standard-runner-prices.md, actions-included-quotas.md and the billing page (use is blocked without a payment method). Read in codeql-action at commit 536ab0c: api-client.ts (isEnablementError, wrapApiConfigurationError), the catch block of analyze-action.ts with setFailed, and action.yml (upload: always). Parsed pruefung.yml with a script: 15 jobs, 385 minutes of time limits, at most 2.39 USD per run. Searched the pages for any mention of a private repository: none.

</details>

<details>
<summary><b>2.</b> "Einmal einrichten" has the wrong order for the plan and does not say that three of its five steps need a public repository.</summary>

**Place:** docs/ci.md:60

**What happens:** The section says the steps work as soon as the repository is on GitHub and are free for public ones. Somebody who starts with a private repository on a free account meets this:
- Step 1 (merge lock): rulesets are only available in public repositories there.
- Step 3 (private reports): exists only for public repositories.
- Step 4 (environment with a reviewer): can only be configured in public repositories.
- Step 5 (licence) belongs before all the others, as the text itself half admits.

Missing altogether:
- The branch must be called main. The workflow only starts for main, and Git may name the first branch differently.
- The new repository must be created empty, without README, .gitignore or licence.
- After publishing, "Prüfung" has to run once on main before the lock is imported. Until then main has no CodeQL result, and the rule blocks if the tool "is not configured for the repository".
- Step 2 only tries a pull request with a mistake. A lock that always blocks would pass that trial too. A harmless pull request that can be merged is needed as well.
- "Prevent self-review" must stay off in step 4, otherwise the only reviewer cannot approve their own release.

Small differences in names: GitHub's documentation now says Rulesets → Rulesets instead of Rules → Rulesets, and the button for the licence is "Choose a license template".

**Evidence:** Compared docs/ci.md:58-72 with docs.github.com. Rulesets: data/reusables/gated-features/repo-rules.md in github/docs ("available in public repositories with GitHub Free"). Private reports: "Owners and administrators of public repositories". Environments: "Users with GitHub Free plans can only configure environments for public repositories", and required reviewers likewise. Self-review: deployments-and-environments. Code scanning rule: available-rules-for-rulesets, "A required tool is not configured for the repository". Menu: data/reusables/repositories/repo-rulesets-settings.md. pruefung.yml:8 has branches: \[main\]. How GitHub treats a pull request that has its own CodeQL result while main has none is not documented. That part is reasoned, and the extra run avoids the question.

**Suggestion:** Put the steps in this order: 1. LICENSE into the first commit, branch main, empty private repository. 2. First run, all green except "Statische Analyse" and "Freigabe". 3. Settings → Danger Zone → Change visibility → public. 4. At once: Settings → Advanced Security → Private vulnerability reporting. 5. Actions → Prüfung → Run workflow on main, now everything must be green. 6. Import the ruleset. 7. Try it with two pull requests: one with a mistake (blocked) and a harmless one (can be merged). 8. Create the environment, "Prevent self-review" stays off. Above it: "Die Schritte 4, 6 und 8 gehen bei einem kostenlosen Konto nur, wenn das Repository öffentlich ist."

**Second opinion (confirmed as low):** The core is right: on GitHub Free, rulesets, private vulnerability reporting and environments with reviewers exist only for public repositories. The section only says that the steps are free for public repositories, which hints at this but does not say it. It is also right that step 2 tries only a pull request that must be blocked. A lock that blocks everything would pass that trial. Low, because the section concerns only the owner, GitHub itself shows on each page that the function is missing, and the text already says that the licence is easiest first. Some parts carry little weight: "Prevent self-review" is an optional box that nobody is told to tick, and the menu and button names are still easy to find. That the lock blocks as long as main has no CodeQL result is reasoned, as the finding says.

**How it was checked:** Compared docs/ci.md:58-72 with github/docs: repo-rules.md, environments.md, repo-rulesets-settings.md, manage-environments, deployments-and-environments, configure-for-a-repository, adding-a-license-to-a-repository, and code scanning merge protection ("A required tool is not configured for the repository"). Read pruefung.yml:8 (only main) and .github/rulesets/main.json (default branch, no bypass).

**Suggestion of the second opinion:** The order proposed is right, but eight steps are more than needed. Keep the five steps, put the licence first, and add one sentence above: "Die Schritte 2, 4 und 5 gehen bei einem kostenlosen Konto erst, wenn das Repository öffentlich ist. Der Hauptzweig muss `main` heißen, und „Prüfung“ muss dort einmal ganz bestanden sein, bevor du den Merge sperrst." (numbers after moving the licence to the front). Add to the trial: "Danach einen harmlosen Pull Request öffnen. Er muss sich übernehmen lassen." The remark on "Prevent self-review" can be left out.

</details>

<details>
<summary><b>3.</b> No page tells the owner what becomes visible to everybody, for good, when the private repository is made public.</summary>

**Place:** docs/ci.md:58

**What happens:** The private phase is meant for looking and correcting. But when the repository is made public, everything from that phase becomes public too: every commit, including the version before a correction, with the name and e-mail address of its author, every pull request, and the history and logs of all runs under Actions. A private detail that is removed by a second commit stays readable in the first one. Overwriting the history does not reliably help either, because GitHub can still show old commits under their number. For an owner who has kept private details out of this repository, this is the one step that cannot be taken back.

**Evidence:** docs.github.com, setting-repository-visibility, "Changing from private to public": "Actions history and logs will be visible to everyone". removing-sensitive-data-from-a-repository: after a rewrite, commits may still be accessible "Directly via their commit hashes in cached views on GitHub". setting-your-commit-email-address: the address set in Git "will be visible in any future commits you push", and GitHub offers a noreply address instead. A search of docs/ci.md, README.md, ANLEITUNG.md and SECURITY.md for noreply, Danger Zone and the commit address found nothing. The only mention of e-mail is the message about failed runs.

**Suggestion:** Add two notes to the section. Before the first commit: "In GitHub unter Settings → Emails „Keep my email addresses private“ einschalten und die dort genannte noreply-Adresse mit `git config user.email` eintragen. Name und Adresse stehen in jedem Commit." Before publishing: "Danach sieht jeder alle Commits, auch ältere Fassungen, alle Pull Requests und alle Protokolle unter „Actions“. Ist in der privaten Zeit etwas Privates hineingeraten, lösche das Repository und lege es mit einem neuen ersten Commit neu an, statt es nur zu korrigieren."

**Second opinion (confirmed):** The facts are right, and no page mentions them. When a repository is made public, its history and the logs under Actions become visible. After a rewrite, old commits can still be reachable by their number. The point about the commit address holds even without a private phase: every commit carries name and address, and nothing in the instructions says so. GitHub does list the consequences for code and logs when the visibility is changed, but it does not warn of the address in old commits. Medium, because the step cannot be reliably undone and the project otherwise takes care to keep private details out. The private phase itself is known to me only from the finding.

**How it was checked:** Read on docs.github.com: setting-repository-visibility ("Changing from private to public"), removing-sensitive-data-from-a-repository (cached views by commit hash), setting-your-commit-email-address. Searched README.md, ANLEITUNG.md, SECURITY.md, KONZEPT.md, SICHERHEITSKONZEPT.md and docs/\*.md for noreply, visibility and e-mail: the only hit is the message about failed runs in docs/ci.md:78.

**Suggestion of the second opinion:** The proposal says that the name is in every commit too, but sets only the address. Add `git config user.name` with the name that is meant to be public. The second note is good as proposed.

</details>

<details>
<summary><b>4.</b> One sentence about the merge lock is wrong as soon as the repository is on GitHub, and about a dozen more become wrong with the first run or the licence file.</summary>

**Place:** SICHERHEITSKONZEPT.md:136

**What happens:** Wrong at the upload:
- SICHERHEITSKONZEPT.md:136 says the CI "sperrt den Merge, sobald das Repository auf GitHub liegt". It does so only after the ruleset has been imported, and on a free account only in a public repository. docs/ci.md:8 says it correctly.
- docs/ci.md:60: see finding 2.
- SECURITY.md:3: see finding 7.
- README.md:11 and ANLEITUNG.md:111, "gehört … nicht ins Internet": the program is then on the internet, what is meant is access to its page.

Wrong after the first run:
- README.md:59 "Sie ist noch nie gelaufen"
- docs/ci.md:8 "noch nie gelaufen" and "Unter Linux liefen auch die Tests noch nie"
- docs/sicherheitspruefung.md:24 "Gelaufen sind sie noch nicht"
- docs/sicherheitspruefung.md:41 and :81, and SICHERHEITSKONZEPT.md:135: rights and signals only tested with imitated values, not under Linux
- docs/fehlerprobe.md:7 "Das ist noch nie geschehen"
- docs/pruefrunden.md:128 "Gelaufen ist die Prüfung noch nicht"
- SICHERHEITSKONZEPT.md:142 "Vorbereitet, aber noch nie gelaufen"
- SICHERHEITSKONZEPT.md:158 and ANLEITUNG.md:109 become ambiguous, because the tests then start the whole program under Linux

Out of date after the first run: docs/sicherheitspruefung.md:50 and :51 and SICHERHEITSKONZEPT.md:141 ("vorbereitet").

Wrong after the licence file: docs/ci.md:66 (step 5).

The import of the lock makes no further sentence wrong. README.md:59, docs/ci.md:5 and docs/ci.md:8 already speak of the time after the setup.

**Evidence:** Searched all pages outside the reports and prompts for GitHub, CI, Linux, Lizenz, "noch nie", "noch nicht", "vorbereitet", "sobald", Merge and Repository, and read each hit in its context. The workflow runs all tests, among them `start` with real Linux rights, and the whole mutation test on ubuntu-24.04 (pruefung.yml:44-107). dev/prove-tests.ts:45 adds the two Linux entries there. The reports and prompts are dated originals and should stay as they are.

**Suggestion:** Tie the statements to a date instead of "noch nie", for example:
- README.md:59: "Bis zum 26.12.2026 ist sie noch nie gelaufen, was seitdem lief, zeigt der Reiter „Actions“."
- docs/ci.md:8: "Stand 26.12.2026, vor dem Hochladen: Diese Workflows sind geschrieben, aber noch nie gelaufen, auch die Tests liefen noch nie unter Linux. Was seitdem lief, zeigt der Reiter „Actions“. Die Sperre beim Merge greift erst nach der Einrichtung."
- The same pattern ("Bis zum 26.12.2026 …") for docs/sicherheitspruefung.md:24, :41, :81, docs/fehlerprobe.md:7 and SICHERHEITSKONZEPT.md:135, :142. In docs/pruefrunden.md:128: "Gelaufen war die Prüfung damals noch nicht."
- SICHERHEITSKONZEPT.md:136: "Zusätzlich durchsucht die CI auf GitHub jeden Commit. Den Merge sperrt sie erst nach der Einrichtung."
- SICHERHEITSKONZEPT.md:141 and docs/sicherheitspruefung.md:50: "Auf GitHub sucht die CI danach, bei jedem Pull Request und täglich." docs/sicherheitspruefung.md:51: "CI vorhanden, signierte Images kommen mit Docker".
- SICHERHEITSKONZEPT.md:158 and ANLEITUNG.md:109: "Im Alltag wurde Retrievarr unter Linux noch nicht benutzt."
- README.md:11 and ANLEITUNG.md:111: "Bis dahin sollte seine Seite nicht aus dem Internet erreichbar sein."
- docs/ci.md:66: delete the step once LICENSE is part of the first commit.

**Second opinion (confirmed):** SICHERHEITSKONZEPT.md:136 promises that the CI blocks merging as soon as the repository is on GitHub. That contradicts docs/ci.md:8 and README.md:59: the lock exists only after the ruleset has been imported. Round 10 corrected the same mistake on the start page, and this place was missed. The "noch nie gelaufen" statements are true today, but the push to main starts the first run at once, so they are out of date within minutes of the upload. Two parts do not hold. "Gehört nicht ins Internet" (README.md:11, ANLEITUNG.md:111) plainly means running it where it can be reached from outside, so changing that is a matter of taste. And docs/ci.md:66 is a setup step that is done once, not a false statement.

**How it was checked:** Read every place named in its context and searched all pages outside reports and prompts for Linux, GitHub, "noch nie", "noch nicht", "vorbereitet" and "sobald". Found no further place. Checked that the workflow really makes them outdated: pruefung.yml runs all tests and the mutation test on ubuntu-24.04, test/start.test.ts:169 and :410 are skipped only on Windows, and dev/prove-tests.ts adds the two Linux entries outside Windows. Compared with finding 5 of round 10 (README.md:59).

**Suggestion of the second opinion:** Larger than needed. Before the upload: correct SICHERHEITSKONZEPT.md:136 as proposed, and date the two central statements (README.md:59 and docs/ci.md:8). Update the other places once, in the commit after the first run, with its real result. That tells readers more than a dozen sentences with "Bis zum 26.12.2026". Leave README.md:11 and ANLEITUNG.md:111 as they are.

</details>

<details>
<summary><b>5.</b> Whoever switches on CodeQL's "Default setup" on the page that step 3 opens blocks every merge, and docs/ci.md does not warn of it.</summary>

**Place:** docs/ci.md:64

**What happens:** Step 3 sends the owner to Settings → Advanced Security. The same page offers CodeQL's default setup, which looks like a sensible extra. Once it is on, GitHub refuses the results of the project's own CodeQL jobs and disables existing CodeQL workflows. Here the CodeQL job is part of pruefung.yml, so either "Freigabe" turns red or the whole workflow no longer starts and "Freigabe" is never reported. In both cases no pull request can be merged, not even by the owner, until the default setup is switched off and the workflow is enabled again.

**Evidence:** docs.github.com, troubleshoot-analysis-errors/results-different-than-expected: "When you enable default setup, this disables the existing CodeQL workflow file and blocks any CodeQL API analysis from uploading results." codeql-action at commit 536ab0c, upload-lib.ts:966, contains the matching error message. pruefung.yml:162-189 holds the CodeQL job. Which of the two outcomes occurs for a workflow with other jobs in it is reasoned, not tried.

**Suggestion:** Add to step 3: "„CodeQL analysis“ auf derselben Seite **nicht** einrichten („Default setup“). Das übernimmt schon die eigene Prüfung, und beides zusammen sperrt jeden Merge."

**Second opinion (confirmed):** Confirmed by GitHub's documentation and by the pinned action: with default setup switched on, results from the project's own CodeQL jobs are refused, and an existing CodeQL workflow is disabled. Either way "Freigabe" does not turn green, and the ruleset has no exception for the owner. The setting is on the page that step 3 opens. Low, because it needs an extra click that nobody asked for, GitHub documents a warning when somebody switches over from an own workflow, and it can be undone.

**How it was checked:** Read results-different-than-expected.md and the page on configuring default setup ("you will see a warning informing you that default setup will override existing code scanning configurations"). Read upload-lib.ts at commit 536ab0c: "CodeQL analyses from advanced configurations cannot be processed when the default setup is enabled" leads to an error. Read main.json: bypass\_actors is empty. Which of the two outcomes occurs here is reasoned, not tried.

</details>

<details>
<summary><b>6.</b> The check does not start by itself for the first pull request of a stranger, although docs/ci.md says it runs for every one.</summary>

**Place:** docs/ci.md:5

**What happens:** "Bei jedem Pull Request prüft GitHub Actions …" is not true for people who have never contributed: in public repositories GitHub waits until somebody with write access approves the run. After the import of the lock, such a pull request simply shows "Freigabe" as expected and nothing happens. An owner who is new to GitHub may take that for a fault. The click is also the moment to read changes under .github first.

**Evidence:** docs.github.com, managing-github-actions-settings-for-a-repository, "Controlling changes from forks to workflows in public repositories": "By default, all first-time contributors require approval to run workflows." Neither docs/ci.md nor the template for pull requests mentions it.

**Suggestion:** Add below the table "Der Weg eines Pull Requests" or in "Grenzen": "Beim ersten Pull Request eines Fremden startet die Prüfung erst, wenn du sie auf seiner Seite freigibst. Lies vorher, was er unter `.github`, in `test` und in `dev` ändert."

**Second opinion (confirmed):** By default, GitHub holds back the workflows of people who have never had anything merged into the repository until somebody with write access approves them. docs/ci.md:5 says "Bei jedem Pull Request" without this exception. The finding overstates the effect a little: the pull request does not simply show nothing, it offers a button "Awaiting approval" with "Approve workflows to run". The advice to read changes to the workflows before that click is useful, and GitHub gives it too.

**How it was checked:** Read managing-github-actions-settings-for-a-repository ("By default, all first-time contributors require approval to run workflows") and approve-runs-from-forks on docs.github.com. Searched docs/ci.md and the pull request template for a mention: none. The section "Grenzen" says to read changes under .github, test and dev closely, but only before merging.

</details>

<details>
<summary><b>7.</b> SECURITY.md sends people to a button that does not exist until a later step of the setup, and names a tab that GitHub has renamed.</summary>

**Place:** SECURITY.md:3

**What happens:** The only way to report offered is "Reiter „Security“, dann „Report a vulnerability“". Private reports are off by default and can only be switched on in a public repository. Between publishing and step 3 of docs/ci.md there is no private way at all, although SICHERHEITSKONZEPT.md:110 promises it "ab dem ersten öffentlichen Tag". The tab is now called "Security and quality". The promised answer within 3 days also depends on the owner getting a message: GitHub only notifies people who watch the repository with "All Activity" or "Security alerts" and have notifications switched on.

**Evidence:** docs.github.com: privately-reporting-a-security-vulnerability ("click Security and quality", then "Report a vulnerability"), and configure-vulnerability-reporting/configure-for-a-repository (public repositories only, Enable, section "Configuring notifications"). Round 10 noticed the new name of the tab and did not count it. The order and the notification are new.

**Suggestion:** SECURITY.md:3: "Reiter „Security and quality“ (früher „Security“), dann „Report a vulnerability“". docs/ci.md: make this the first step directly after publishing and add: "Danach oben im Repository Watch → Custom → Security alerts, damit dich Meldungen erreichen."

**Second opinion (confirmed):** The order is a small but real gap: the button appears only after private reporting has been switched on, that works only in a public repository, and docs/ci.md lists it third. SICHERHEITSKONZEPT.md:110 promises the way "ab dem ersten öffentlichen Tag", which is kept only if the step is done the same day. The old name of the tab hardly matters: round 10 saw it and did not count it, because the tab can still be found. The part about notifications depends on the route. Normally the owner watches a repository they created automatically, so nothing would be missing. But when a private repository is made public, GitHub removes all watchers, so after a private phase the owner really has to switch it on again.

**How it was checked:** Read on docs.github.com: configure-for-a-repository (public repositories only, section on notifications), privately-reporting-a-security-vulnerability ("Security and quality"), about-notifications ("you also automatically watch all repositories that you create and are owned by your personal account") and setting-repository-visibility (private to public: "Stars and watchers for this repository will be erased"). Read runde-10.md:797.

**Suggestion of the second opinion:** As proposed, but give the reason for the Watch step, otherwise it looks superfluous: "Beim Umstellen auf öffentlich löscht GitHub alle Beobachter, auch dich. Deshalb danach oben im Repository Watch → All Activity oder Custom → Security alerts wählen."

</details>

<details>
<summary><b>8.</b> The project's own condition for a public beta cannot be met before the repository is public.</summary>

**Place:** SICHERHEITSKONZEPT.md:121

**What happens:** The table "Freigabe" demands for the "Öffentliche Beta" a static analysis "ohne offene kritische Befunde". Static analysis is CodeQL, and on a free account its findings can only be stored and viewed once the repository is public. It has never run so far. If the first public version counts as a public beta, the project breaks its own rule on that day. If it does not, no page says so. README.md:6 only calls it "Vorabversion".

**Evidence:** SICHERHEITSKONZEPT.md:121 against finding 1. docs/sicherheitspruefung.md:24 says that static analysis has not run yet. No page defines "Öffentliche Beta".

**Suggestion:** Change the row to: "Öffentliche Beta \| Secret-Scan, Abhängigkeits-Scan und statische Analyse sind auf GitHub gelaufen und haben keine offenen kritischen Befunde. Bis dahin ist auch das öffentliche Repository nur eine Vorabversion."

**Second opinion (rejected):** The project says which stage it is at: README.md:6 calls it "Version 0.2 · Vorabversion", and SICHERHEITSKONZEPT.md section 11 is headed "Stand von Version 0.2". The table in section 10 has a row of its own for 0.2, and the public beta comes after it as a later stage. No page calls this version a beta, so publishing 0.2 breaks no rule of the project. The order public repository, then first scans, then beta is possible without contradiction. That the static analysis has not run yet is stated openly (docs/sicherheitspruefung.md:24, docs/ci.md:8). The title also goes too far: in a private repository only the upload of the results is refused, the analysis itself runs, and its result file could be kept with "upload: never". That last part is reasoned from the action's description, not tried.

**How it was checked:** Read SICHERHEITSKONZEPT.md sections 10 and 11, README.md:6, KONZEPT.md section 8 (stages 0.1, 0.2, 0.3, 1.0, no beta) and docs/sicherheitspruefung.md:24. Searched all pages for "öffentliche Beta": the only place is that table row. Read action.yml and the order of analysis and upload in analyze-action.ts at commit 536ab0c.

</details>

<details>
<summary><b>9.</b> package.json allows version 3 of the AGPL only, while three pages just say "AGPL-3.0".</summary>

**Place:** README.md:6

**What happens:** "AGPL-3.0-only" in package.json fits the licence text, and GitHub will show "AGPL-3.0". But the licence file itself does not say whether later versions are allowed. Its appendix even shows a sample text with "any later version". The pages people read (README.md:6, ANLEITUNG.md:130, KONZEPT.md:100) say "AGPL-3.0", which leaves that open. The "only" stands in a single line of package.json. The folder as it is today contains no licence text at all.

**Evidence:** package.json:6 has "AGPL-3.0-only". There is no LICENSE in the folder. Section 14 of the AGPL 3.0: if a program names no version, any published version may be chosen. GitHub recognises licences with Licensee. Its public source by default only looks at files such as LICENSE (project.rb: detect\_packages: false) and maps "-only" to the plain licence (matchers/package.rb). Comparable case: mastodon/mastodon has "AGPL-3.0-or-later" in package.json, and its GitHub page shows "AGPL-3.0 license".

**Suggestion:** Put LICENSE into the first commit, unchanged, and write in the three places "Lizenz \[AGPL-3.0, nur Version 3\](LICENSE)". The file and the links have to come in the same commit, because `bun run docs` fails for a link without a target.

**Second opinion (rejected):** There is no contradiction and no wrong statement. The three pages name a version, and section 14 of the licence settles that case: later versions may be chosen only if the program says "or any later version", and any version only if it names none. Neither applies here, and package.json says "only" explicitly. "AGPL-3.0" is also the short name that GitHub itself uses for this licence, so adding "nur Version 3" is a matter of taste. That the licence text is still missing is stated openly in docs/ci.md:66, with the advice to add it first. One point in the finding's favour: some tools read the old short form "AGPL-3.0" as "or later" (spdx-correct does). They read package.json, though, and that is unambiguous.

**How it was checked:** Read package.json:6, README.md:6, ANLEITUNG.md:130, KONZEPT.md:100 and docs/ci.md:66. Read section 14 of the licence text in github/choosealicense.com, the SPDX entries for AGPL-3.0, AGPL-3.0-only and AGPL-3.0-or-later in spdx/license-list-data, index.js of spdx-correct, and GitHub's list of licence names (licensing-a-repository).

</details>

## Running under Linux

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The time limits for the largest library (4000 ms and 1000 ms) are too tight for a runner with 2 processors, so "Alle Tests" can turn red at random | medium | confirmed |
| 2 | Two tests that are not about time use the 400 ms limit and report "timeout" instead of "unexpected\_answer" on a very busy computer | low | confirmed |

<details>
<summary><b>1.</b> The time limits for the largest library (4000 ms and 1000 ms) are too tight for a runner with 2 processors, so "Alle Tests" can turn red at random</summary>

**Place:** test/robust.test.ts:207

**What happens:** 'bun run test' starts six test files at once (package.json:12, --parallel=6). robust.test.ts measures the elapsed time of four plans of 200,000 entries each and allows 4000 ms for each one. That also counts the time in which the other five files use the processors. With 2 processors (standard runner of a private repository) this sometimes fails, although nothing is wrong with the program. 'Freigabe' needs every job, so the pull request is blocked until someone starts the job again. This applies to the Linux and the Windows job. With 4 processors (public repository) it passed in all my runs, but used up to 80 % of the limit. The limit of 1000 ms at line 221 has the same weakness, but I only saw it exceeded under heavier load.

**Evidence:** Measured under Windows, with the processes limited to 2 or 4 logical processors, so this imitates a runner and is not a run on GitHub.
(a) The six files that Bun starts first (arr, guessing, login, robust, sessions, switches; Bun gives each process a block of consecutive files) on 2 processors: one of two runs failed at robust.test.ts:207, 'Expected: &lt; 4000, Received: 5006'. The other run passed.
(b) The same six files on 4 processors: all three runs passed. In the two runs where I printed the times, the slowest plan took 3202 ms and 2730 ms.
(c) Only this part of the file on 2 processors, slowest plan: 1445 ms alone, 2543 ms with two copies at once, 8028 ms with four copies.
(d) Six copies at once on 2 processors: 4 of 6 failed at line 207 in one run and 6 of 6 in another. In the second run, 2 of 6 also failed at line 221 (1116 and 1207 ms).
Round 10 noted 2191 of 4000 ms on four processors, but did not try two.

**Suggestion:** Line 207: raise the limit, for example to 20\_000. With that value, all six copies from (d) passed this test. Line 221: about 3000 instead of 1000. Do not go much higher there: the two built-in mistakes that this test has to notice ('titles made for that hold up ...') took only about 4.8 s here, against 0.05 to 0.2 s without them.

**Second opinion (confirmed):** I could not refute it. The six named files do start at the same moment, and with two logical processors the limits were exceeded in both of my runs, although nothing is wrong with the program. GitHub gives ubuntu-24.04 and windows-2025 only 2 processors in a private repository and 4 in a public one. With 4 it passed here with a margin (slowest plan 3163 of 4000 ms). No entry of the Fehlerprobe relies on the 4000 ms limit, so raising it costs nothing there.

One consequence is overstated. In a private repository, 'Freigabe' would probably not turn green anyway, because GitHub requires a Code Security licence for CodeQL there (reasoned, not tried). What remains is a random red 'Alle Tests' in a private repository, and little reserve in a public one. \[Sentence about the computer removed.\]

**How it was checked:** Read test/robust.test.ts:192-225, package.json and .github/workflows/pruefung.yml, and looked up the runner sizes and the CodeQL licence on docs.github.com.

Order of the files: 24 empty stand-in files with the same names and --parallel=6. arr, guessing, login, robust, sessions and switches started within about 0.2 s of each other, each in its own process.

Times: a temporary copy of robust.test.ts that prints them, with the processes limited to certain logical processors under Windows.
- Alone on 2: plans 1012, 1055, 1533 and 2273 ms, titles 96 and 66 ms, passed.
- The six files on 2, run 1: line 207 failed with 4555 ms and line 221 with 1070 ms.
- The six files on 2, run 2: line 207 failed with 4624 ms, titles 694 and 180 ms.
- The six files on 4, one run: plans 2238, 1949, 2079 and 3163 ms, titles 280 and 227 ms, passed.

Both title mistakes built in together took 5061 to 6700 ms per command without a processor limit.

**Suggestion of the second opinion:** The proposed values fit my measurements: 20\_000 at line 207, and about 3000 at line 221, where the built-in mistakes took 5 to 6.7 s here. They are not enough for a reliable run on 2 processors, though. In one of my two runs, test/arr.test.ts:198 ('does not hold up the page or the other app', limit 500 ms) failed as well, with 1097 ms. Raise that limit too, for example to 5000. It would still notice an overview that waits for the hanging app, because the shortest regular limit for an answer is 10 s (src/worker/arr.ts:56).

</details>

<details>
<summary><b>2.</b> Two tests that are not about time use the 400 ms limit and report "timeout" instead of "unexpected_answer" on a very busy computer</summary>

**Place:** test/arr.test.ts:122

**What happens:** attempt() uses FAST (400 ms, line 18) unless another limit is given. That suits the test about apps that never answer. The zip bomb test (line 122) and the test 'that sends something else is refused' (lines 125-128) only want to know which error comes out. If the computer is busy for 400 ms, the time limit wins and the test fails without a defect. The test above them already avoids this with ms: 10\_000 and the comment 'Enough time, so that the size decides even on a busy computer.' It is less likely than finding 1. In the Fehlerprobe, 15 mistakes are judged by this whole file, so such a failure there would count as 'noticed' or, before the mistakes are built in, as 'Fails without any change'.

**Evidence:** Six copies of test/arr.test.ts at once on 2 logical processors: 2 of 96 tests failed, the zip bomb test after 456 ms and the other one after 557 ms, both with Expected 'unexpected\_answer', Received 'timeout'. Without load they take about 65 ms and 4 ms. In the more realistic mix of six different files on 2 processors, the zip bomb test took 121 to 205 ms and passed, so on GitHub I expect this only rarely. The effect on the Fehlerprobe is reasoned from dev/prove-tests.ts, I did not see it happen.

**Suggestion:** Give these two tests a generous limit, as in line 113, for example attempt('zip\_bomb', anything, { ...FAST, ms: 10\_000 }), and the same in the loop at line 126.

**Second opinion (confirmed):** The description of the code is right: both tests use FAST with 400 ms, although they only ask which error comes out, and the test above them avoids exactly this with 10 s. The zip bomb needs noticeable computing time, because the stand-in app packs 50 MB for every request and that counts towards the 400 ms.

I did not see either of the two tests fail. The zip bomb test did take longer than 400 ms under artificial load, so its reserve can be used up. For the second test the risk is much smaller: its answers took 54 ms at most. In the realistic mix of six different files both passed in all three of my runs. It is therefore a small weakness that will rarely show.

**How it was checked:** Read test/arr.test.ts:18 and 95-136, dev/fake-arr.ts:219-222 and dev/prove-tests.ts. 15 entries there are judged by the whole file, as stated.

Ran six temporary copies of arr.test.ts, limited to the group 'a badly behaving app', at once on 2 logical processors, three times. The zip bomb took 74 to 588 ms, 3 of 18 times more than 400 ms, always with 'unexpected\_answer'. 'garbage' took up to 54 ms, 'html', 'broken' and 'redirects' 0 to 1 ms.

In these three runs, the only failure was another test of the same group: 'does not hold up the page or the other app', once. The real file also ran three times in the mix of six different files (twice on 2 processors, once on 4). Both tests passed there.

**Suggestion of the second opinion:** The proposed change is right for these two tests, but it misses the one in this file that did fail here: line 198 allows 500 ms for the overview. It failed in one of two runs of the realistic mix on 2 processors (1097 ms) and once in the three runs with six copies. Raise that limit as well, for example to 5000.

</details>

## Privacy and readability

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The report of round 11 and the published prompt of its second opinion still point to the place that lets a reader narrow down the removed versions of the owner's own apps. | low | confirmed |
| 2 | One sentence in the report on the design still gives, in rounded form, a result that was removed four lines further down after round 11. | low | confirmed |
| 3 | Four pages say that the API key is readable in the network 'at every check' with http://, but with the search switched on it is sent far more often. | low | confirmed |
| 4 | The security review page gives the memory limit without saying that it applies per app. | low | confirmed |
| 5 | The research report says that quotes from the Radarr and Sonarr source are left out, but it contains literal lines of code, and their licence is not named. | low | confirmed |
| 6 | No page says that Retrievarr does not belong to Radarr, Sonarr or Huntarr. | low | **rejected** |

<details>
<summary><b>1.</b> The report of round 11 and the published prompt of its second opinion still point to the place that lets a reader narrow down the removed versions of the owner's own apps.</summary>

**Place:** docs/pruefberichte/runde-11.md:234-250 (also prompts/runde-11/05-zweitmeinung-datenschutz-und-l.md:66-76)

**What happens:** Kind of detail: the versions of the owner's Radarr and Sonarr. The numbers themselves are gone, but place, description, evidence, proposal and second opinion of finding 1 still name the document to look at and say what can be learned there. The second opinion demanded in its point 3 that this report must not repeat the pointer. That was done only in part. No name, address or access is revealed, but publication cannot be undone.

**Evidence:** Read runde-11.md:232-250 and the prompt at the lines named, then the document they refer to. The line number is replaced by a marker, the name of the document and the relation are not. That the versions can still be narrowed down is reasoned from these texts. I did not check it against the real apps.

**Suggestion:** In both files replace the sentences of finding 1 that name the other document or describe the relation by the usual marker '\[Satz mit Angaben zu den Versionen der eigenen Apps entfernt.\]'.

**Second opinion (confirmed):** The numbers and line numbers are gone, but place, evidence, proposal and second opinion of finding 1 in runde-11.md still name the other document and say what can be learned from it together with the removed sentence. The prompt repeats this. Point 3 of that second opinion (runde-11.md:246) asked for exactly this to be shortened. Only markers for the line number and for the quoted sentence were put in. Kind of detail: versions of the owner's own Radarr and Sonarr. The effect is small: no address, name or access is revealed, and the versions concerned are public releases. But every report header says these versions were removed, and publication cannot be taken back.

**How it was checked:** Read runde-11.md:232-250, prompts/runde-11/05-zweitmeinung-datenschutz-und-l.md:63-77, runde-10.md:571-587 and the document they name. Searched docs and prompts for all references to that document and for all version markers. That the versions can still be narrowed down is reasoned from the texts, not checked against the real apps.

**Suggestion of the second opinion:** The proposed fix is right but misses one place. runde-10.md:583 ('Wie nachgeprüft' of finding 4) also still names the same document, and point 2 of the second opinion in round 11 asked for that reference to go. Remove it there too, and shorten this finding in the same way when the report of this round is published.

</details>

<details>
<summary><b>2.</b> One sentence in the report on the design still gives, in rounded form, a result that was removed four lines further down after round 11.</summary>

**Place:** docs/pruefberichte/entwurf.md:399

**What happens:** Kind of detail: a result calculated from the owner's real library and queue. It was removed at line 403 because it says something about a proportion there. The description at line 399 still contains it as a round figure. No size, title or name comes out. The second opinion of round 11 believed that the result occurs nowhere else.

**Evidence:** Read entwurf.md:397-405 and finding 3 in runde-11.md:270-286. That the figure in line 399 comes from the same calculation is reasoned from the context, because the design itself is not in the folder.

**Suggestion:** Replace that one sentence in line 399 by '\[Satz mit Angaben zur echten Bibliothek entfernt.\]'.

**Second opinion (confirmed):** The sentence in line 399 still gives a rounded result of the same kind as the one that was removed in line 403 of the same finding. Round 11 (its finding 3) counted that result as a detail of the real library, because a rough proportion can be estimated from it. Its second opinion said the result occurs nowhere else, which is not true in substance. The rounded figure fits only a narrow band of proportions, so removing line 403 alone does not achieve its purpose. Only a rough ratio comes out: no size, title or name. That the figure comes from the real numbers is reasoned from the context, because the design is not in the folder.

**How it was checked:** Read entwurf.md:213, 397-405 and 513 and runde-11.md:270-286. Ran my own simulation of the described rule (random order, standstill at the fifth queued title, 1,000 titles, 4,000 runs for each of five proportions). It reproduces both invented examples in line 213, and the figure in line 399 fits only a narrow range. Searched docs, prompts and daten for the same statement: it stands only in line 399. The other number in that paragraph (reads per day) follows from the 15-second interval alone and is harmless.

</details>

<details>
<summary><b>3.</b> Four pages say that the API key is readable in the network 'at every check' with http://, but with the search switched on it is sent far more often.</summary>

**Place:** ANLEITUNG.md:62 (also SICHERHEITSKONZEPT.md:89, docs/sicherheitspruefung.md:13, src/web/public/words.js:464-465)

**What happens:** The manual defines a check as something that happens at the start, every six hours and on request. Someone whose app runs on another device without HTTPS therefore reads that the key crosses the network about four times a day. With the search switched on, every search and every look at the queue, the state of the app and the running command carries the key too. The statement sounds better than it is.

**Evidence:** src/worker/arr.ts:139 sets X-Api-Key on every request. Own test with the stand-in Radarr on 127.0.0.1, five simulated hours between two checks: 0 requests in the dry run, 180 requests with the key when the search was switched on (25 searches). The test file has been removed again.

**Suggestion:** Write 'bei jeder Prüfung und, wenn die Suche eingeschaltet ist, mehrmals je Suche' in the four places, and the same in the English text.

**Second opinion (confirmed):** The key goes out with every request, not only with checks. ANLEITUNG.md:30 defines a check as something at the start, every six hours and on request, so a reader understands about four times a day. That is only true in the dry run. The practical difference is small, because one intercepted request is enough and the advice (use HTTPS) stays the same. Still, the statement sounds better than it is, in four places that explain a security limit.

**How it was checked:** Read src/worker/arr.ts:136-150: the header is set for every request. Own temporary test with the stand-in Radarr and five simulated hours between two checks: 0 requests in the dry run, 180 with the search switched on (25 searches), all 180 with the key. Third run with a full queue, so the app was paused: 90 requests and no search at all. Searched all pages for the wording: exactly the four places named (words.js in German and English). No file in test or dev contains the wording.

**Suggestion of the second opinion:** 'mehrmals je Suche' is not complete either: a paused app is asked again every ten minutes although nothing is searched. Shorter and always true: replace 'bei jeder Prüfung' by 'bei jeder Anfrage an die App' in the four places, and 'at every check' by 'with every request to the app' in the English text. In ANLEITUNG.md one may add: 'bei eingeschalteter Suche also mehrmals pro Stunde'.

</details>

<details>
<summary><b>4.</b> The security review page gives the memory limit without saying that it applies per app.</summary>

**Place:** docs/sicherheitspruefung.md:74

**What happens:** The page says that memory use is limited today to about half a gigabyte permanently and a good gigabyte for a short time. The limit of 200,000 entries applies to each connected app, and up to 20 connections are allowed. With several hostile apps the use grows with each of them, so the total is not limited to the stated figures. SICHERHEITSKONZEPT.md:170 describes it for one app and says 'je App'.

**Evidence:** Read src/worker/library.ts:78 (200,000 entries) and src/worker/connections.ts:11 (20 connections). Measured with an own stand-in of 200,000 invented movies without files per app: 278 MB with one app, 456 MB with two, 638 MB with three (peak 823 MB). More than three apps were not measured.

**Suggestion:** Insert 'je App': 'Heute ist der Verbrauch je App begrenzt: ...'.

**Second opinion (confirmed):** docs/sicherheitspruefung.md:74 states the figures as a limit for the whole program. The code limits entries for each app, keeps one library per connection and checks connections at the same time, so the use grows with each app. The usual setup already has two apps. SICHERHEITSKONZEPT.md:170 is correct ('eine übernommene App', 'je App'), so only the short version on the review page is wrong. It matters very little, because several apps would have to be hostile at once.

**How it was checked:** Read library.ts:78, 258 and 357 (200,000 entries), connections.ts:11 (20 connections) and scanner.ts (one library per connection, checks in parallel). Measured with the real Scanner in a process of its own against a stand-in Radarr with 199,990 invented movies without files. Short titles: 122 MB after a forced clean-up with one app, 205 with two, 267 with three. Titles of about 285 characters: 281, 435 and 811 MB with one, two and four apps, and a peak of 998 MB with four. My absolute figures differ from those reported because the invented data differ, but the growth per app is confirmed. More than four apps were not measured.

</details>

<details>
<summary><b>5.</b> The research report says that quotes from the Radarr and Sonarr source are left out, but it contains literal lines of code, and their licence is not named.</summary>

**Place:** docs/pruefberichte/recherche.md:18

**What happens:** A reader is told that only the places are named. In fact the 'Nachgeprüft' parts quote single lines of code and messages from Radarr, Sonarr and .NET word for word. They are short and the file is named each time, so this is a wrong statement and a missing note rather than copied code. The source of Radarr and Sonarr is under GPL-3.0, which no page mentions.

**Evidence:** A script found 13 different literal code lines ending in a semicolon, for example at lines 327, 404, 459, 664, 1559, 1680, 1790 and 1844, plus an SQL statement at 1735. I compared the lines quoted at 327, 404 and 1680 with the public Sonarr source v4.0.20.3014 (CommandController.cs, ReleaseSearchService.cs): they are there literally. The LICENSE files of Radarr v7.1.2.11103 and Sonarr v4.0.20.3014 are the GNU GPL version 3. No passage longer than one line was found.

**Suggestion:** Change line 18 to: 'Längere Zitate daraus sind weggelassen. Einzelne Zeilen sind als Beleg zitiert, der Quellcode von Radarr und Sonarr steht unter GPL-3.0.'

**Second opinion (confirmed):** Line 18 says that quotes are left out and only the place is named. That is true for the evidence quote that belonged to each of the 146 statements. It is not true for the page as a whole: the 'Nachgeprüft' parts and a few statements quote single lines of source word for word. So the sentence is wrong. The missing note on the licence is only a courtesy: the quotes are single lines with their source named, and I found no copied code. No page or prompt names the licence of Radarr and Sonarr.

**How it was checked:** Read recherche.md at lines 18, 327, 404, 459, 664, 1559, 1680, 1735, 1790 and 1844. Compared the lines quoted at 327, 404 and 1680 with the public Sonarr source v4.0.20.3014: found literally in CommandController.cs (lines 43 and 73) and ReleaseSearchService.cs (line 184). The licence files of Radarr v7.1.2.11103 and Sonarr v4.0.20.3014 are the GNU GPL version 3. A script compared all 146 evidence quotes in prompts/recherche/05 to 08 with the report: 15 of them (very short ones included) also occur in it. The longest of the 146 has 148 characters.

**Suggestion of the second opinion:** The proposed sentence would be wrong again: it was not 'längere Zitate' that were left out, but the short evidence quotes, and all 146 of them are published in prompts/recherche/05 to 08. Write for example: 'Das Belegzitat zu jeder Aussage ist hier weggelassen und steht in den Prompts der Nachprüfung (05 bis 08). Einzelne Zeilen sind trotzdem wörtlich zitiert. Der Quellcode von Radarr und Sonarr steht unter GPL-3.0.'

</details>

<details>
<summary><b>6.</b> No page says that Retrievarr does not belong to Radarr, Sonarr or Huntarr.</summary>

**Place:** README.md:11

**What happens:** The name follows the same pattern as those projects, and the program works only with Radarr and Sonarr. A stranger who finds the repository is not told that it is an independent project without a connection to their makers. Only docs/entwicklung.md:238 says that it is no fork of Huntarr or Newtarr. Radarr and Sonarr are not mentioned there.

**Evidence:** Searched README.md, KONZEPT.md, ANLEITUNG.md, SECURITY.md, docs/\*.md and the texts of the page for words such as 'abhängig', 'offiziell', 'affiliat', 'gehört nicht zu'. The only hits concern the independent review and dependencies.

**Suggestion:** Add one sentence to README.md: 'Retrievarr ist ein eigenständiges Projekt und gehört nicht zu Radarr, Sonarr, Huntarr oder Newtarr.'

**Second opinion (rejected):** It is true that this sentence is missing, but no statement is wrong or embellished, and nothing suggests a connection. The most prominent box on the start page says that an AI wrote the program on behalf of one person. The text treats Radarr and Sonarr throughout as other programs that Retrievarr talks to, the logo is the project's own, and docs/entwicklung.md:238 says it is a new project from scratch and no fork of Huntarr or Newtarr. A note on independence is a common courtesy and does no harm, but leaving it out is a matter of preference and not a defect.

**How it was checked:** Searched README.md, KONZEPT.md, ANLEITUNG.md, SECURITY.md, SICHERHEITSKONZEPT.md, docs/\*.md and the texts of the page for words about independence, forks, official status and belonging. Read README.md from line 1 to 40 and from line 60 to the table of documents, docs/entwicklung.md:230-245 and src/web/public/logo.svg. I found no wording and no picture that claims or suggests a connection.

</details>

## What was checked, even without a finding

<details>
<summary>Setup on GitHub</summary>

- First push in a private repository, job by job: "Prüfung" starts 15 jobs (types, tests on Linux and Windows, 4 parts of the mutation test, 2 simulations, secrets, dependencies, 2 CodeQL, workflows, Freigabe). A free account may run 20 at once. Only the two CodeQL jobs and "Freigabe" must be red for a reason that is not a defect. I found no such reason in the other 12 by reading. None of this was run on GitHub.
- Computers: private repositories get 2 processors and 8 GB, public ones 4 processors and 16 GB, for ubuntu-24.04 and windows-2025 alike (docs.github.com/en/actions/reference/runners/github-hosted-runners). A test that runs out of time only in the private phase may therefore be the slower computer. dev/prove-tests.ts runs two at a time in both cases. From the recorded test times each part has about 270 to 350 seconds of test time, far below the limit of 45 minutes.
- Billing: public repositories pay nothing for standard computers. Windows no longer counts double but has its own price, 0.010 instead of 0.006 USD per started minute (docs.github.com/en/billing/reference/actions-runner-pricing).
- Permissions: new personal repositories give the token read access only, but the permissions written in the workflow count. All actions are allowed by default, and the setting "Require actions to be pinned to a full-length commit SHA" would fit as well (docs.github.com, managing-github-actions-settings-for-a-repository).
- Caches and artifacts: 500 MB of artifacts and 10 GB of cache are included. The two small test results with 14 days are far below that. Logs stay for 90 days.
- Syntax: all workflows, the composite action, dependabot.yml and zizmor.yml parse as YAML, the ruleset as JSON. "Freigabe" needs all eight other jobs, and the number 8 in its test is right. With a skipped, cancelled or failed job it fails, as intended. jq, actionlint and ShellCheck are not installed here, so those parts were only read.
- Check names: on a pull request the job reports as "Freigabe", which is what the ruleset asks for. The daily and release runs report as "Alles / Freigabe" and "Alles prüfen / Freigabe" and cannot stand in for it. A run started by hand does not count for a pull request either (docs.github.com, troubleshooting-required-status-checks).
- Concurrency group: outside of pull requests every run has its own group, and a called workflow sees the name of its caller. No run can block another.
- Ruleset: all rule types, fields and values match the REST documentation (docs.github.com/en/rest/repos/rules). 15368 as the number of the GitHub Actions app is confirmed by several public repositories, for example github.com/lusoris/fae/pull/79, not by GitHub's own documentation. The import itself was not tried.
- Merging for ever impossible? I found no such state: no approval by a second person is asked for, the owner can close discussions, dismiss alerts, and change or switch off the ruleset. Temporary blocks are finding 5 (default setup) and finding 6 (approval for strangers).
- Pull requests of strangers and of Dependabot: their token is read-only, but GitHub always accepts CodeQL results from runs started by pull\_request (docs.github.com, troubleshoot-analysis-errors/resource-not-accessible). The exception in the code scanning rule for Dependabot only concerns the default setup, so the rule applies to them here.
- Possible trouble, not counted as a finding because GitHub's pages disagree: the same page says that CodeQL can fail on main after a Dependabot pull request was merged with "Squash and merge", and recommends "Create a merge commit". The page on Dependabot and Actions says that the permissions key in the workflow raises the rights, which it does here. The ruleset allows both ways of merging. If main turns red after such a merge, this is the first thing to look at.
- Dependabot: Bun and the text file bun.lock are supported, and the waiting time of seven days is valid. It does not apply to security updates (docs.github.com, dependabot-options-reference). That the first look follows directly after the push is my knowledge, I did not find it in the documentation.
- Secret search: I ran 220 of the public rules of Gitleaks 8.30.1 in a script of my own over 196 files, including round 11: no hit, and a control key was found. One rule could not be converted. The real program was not run.
- Simulation: test/half-year.test.ts with four start values of the size that GitHub will use passed for Radarr, in 88 seconds on this busy computer. That was longer than the minute I was meant to keep to.
- Links: dev/check-docs.ts reports no broken link in the project's own files. It only complained about the documentation pages that I had saved in tmp-doku/, which is still in my folder.
- Not checked: anything on GitHub itself, the sign-in, the release workflow beyond reading, and the login of Git for Windows at the first push.

</details>

<details>
<summary>Running under Linux</summary>

- LIMIT OF THIS REVIEW: I had no Linux. Everything about Linux is reasoned from this code and from the public source of Bun 1.4.5. Slow runners were imitated under Windows by limiting the processes to 2 or 4 logical processors, while others also used the computer. The first run on GitHub can still show something else.
- Last correction, page 'Offen' (src/web/public/app.js:767): read together with pager(), show(), refresh() and wasRenewed(). It is right. A late part of a list with an old filter starts nothing, and a list that really changed still starts again. In that case next() still sets 'renewal' and 'grown', but on this page nothing reads them: 'open' is not in WITHOUT\_FIELDS, and wasRenewed() is only used by the plan and the history.
- Its test in test/states.test.ts passes. Its entry in dev/prove-tests.ts was noticed in every run: 4 of 4 with two at once and 6 of 6 with six at once on 2 processors.
- Last correction, dev/check-docs.ts:45: the only place in the documents with a backslash before '\](' is docs/pruefberichte/runde-11.md:122, which is meant as text. No real link is skipped at present. 'bun run docs': 450 links in 105 documents, 0 lead nowhere. In theory a link whose text ends with a backslash would be skipped too; there is none.
- Last correction, .github/actions/bun/action.yml: in Git Bash $SYSTEMROOT is set, and System32/tar.exe unpacked a zip that I made with Compress-Archive, with exit code 0 and the folder that the next line expects. Tried here on Windows 10, not on windows-2025. The two checksums and the version are those in https://github.com/oven-sh/bun/releases/download/bun-v1.4.5/SHASUMS256.txt
- Step 'Alle Tests': with GitHub's variables set, 'bun run test --reporter=junit --reporter-outfile=ergebnis.xml' ended with 0 if all passed and with 1 if one failed, and wrote ergebnis.xml both times. Tried with two small files, also with --parallel=6.
- Step 'Root wird abgelehnt', reasoned: GitHub runs bash with pipefail, so the exit code of src/start.ts gets through tee and is caught by '\|\| code=$?'. bun is called with its full path, sudo keeps the folder, refusing root is the first thing the program does, and the text fits. I found nothing that would fail, but could not run it.
- Fixed waits in tests: page, states, controls, races, secrets, start and unwritable ran as six copies at once on 2 processors without a failure. switches (six copies) and a mix of trouble, searcher, flow, library, routes and websites had no failure either, but I stopped both after 55 seconds, before they had finished.
- Fehlerprobe, wrongly 'MISSED' because of short waits: eight page mistakes that depend on waits of 5 to 1700 ms were repeated four times each with two at once on 2 processors, five of them six times with six at once. All were noticed every time.
- Fehlerprobe, time: two samples of 13 mistakes took 64 and 26 seconds with two at once on 2 processors, all noticed. One part has about 99 mistakes and 85 runs without a change, so I estimate well under 20 of the 45 minutes. A test that runs into its 60 seconds would count as 'noticed'; the comment in dev/prove-tests.ts:469 already says so, and I saw no such case.
- Langzeitsimulation: on 2 processors, 90 days with Radarr took 24 seconds, with a start value as large as GitHub's run numbers make it. 30 days took 10 seconds with Radarr and 25 with Sonarr. I estimate 60 to 75 seconds for 90 days with Sonarr, against 300 seconds per run and 30 minutes per job. I did not run 90 days with Sonarr.
- The two tests that only run on Linux (test/start.test.ts, rights of the data folder, and ending by signal) were read, not run. The second one expects the folder of the secret as soon as the setup code appears. In 169 starts here, up to six at once on 2 processors, it was always there first, at the closest 13 ms earlier.
- The two mistakes that are only built in on Linux were read, not run. I expect both to be noticed. On a developer's own Linux computer, 'a program that was killed leaves its two processes behind' would probably leave two processes running after the check; on GitHub the computer is thrown away. Reasoned only.
- Spelling of names: 266 relative imports and 449 links in documents compared with the exact names on disk, no difference in upper and lower case (the one hit is text inside a built-in mistake). No two files differ only in case.
- Sockets, reasoned with Bun's source (https://github.com/oven-sh/bun/tree/bun-v1.4.5): the paths are far below the limit of Linux, no abstract names are used, and stopping a server removes its socket file before the new one opens, so renewing a vanished socket is safe. On Linux, the children are ended together with a killed parent by prctl(PR\_SET\_PDEATHSIG).
- A used port: Bun's message contains 'in use', as the test expects. The tests choose ports from 20000 to 39999. Linux also gives out ports from 32768 upwards by itself, so a collision is possible but very unlikely. Not observed.
- Time zone and language: Intl is only used in src/web/public/words.js, and I found no test that sets or needs a certain time zone. bun.lock contains the Linux packages of TypeScript.
- Runner sizes: ubuntu-24.04 and windows-2025 have 4 processors and 16 GB for public repositories, 2 processors and 8 GB for private ones. Source: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- The documents say plainly that the workflows have never run and that nothing was tried under Linux (docs/ci.md, ANLEITUNG.md, SICHERHEITSKONZEPT.md). I found no statement there that claims more.
- Not checked: a real Linux or GitHub run, 'bun run typecheck' and 'bun install' (no packages were installed here), a full disk under Linux, the whole test suite in one run, the whole Fehlerprobe, CodeQL, Gitleaks, zizmor and Actionlint. The sign-in was left out as asked.

</details>

<details>
<summary>Privacy and readability</summary>

- Privacy, all files, with own scripts: no name, no user folder, no e-mail address, no session or account number, no name of an indexer, download client, group or device of the owner. Hex strings are checksums and commit numbers of actions or invented samples. IP addresses are private, documentation or special ranges. Titles in samples and tests are invented.
- Pictures: docs/bilder/oberflaeche.jpg has only a JFIF header, no EXIF, XMP, comment or trailing data, and shows the demo with an invented title and version 9.9.9. The SVGs contain no comments or metadata, no embedded fonts, no foreign logos and no foreign pictures. The light and dark versions differ only in colours.
- The other markers in entwurf.md, runde-10.md, runde-11.md and the prompts of rounds 10 and 11 were read with their surroundings. Apart from findings 1 and 2 nothing beside them gives a removed value of the real library. Remarks that rounds 10 and 11 discussed and judged harmless are not reported again.
- Not provable from the folder: whether the example scores in the concept and the sample data are invented. The same values are used throughout the invented data.
- Rights of others: no longer passages of foreign code or text and no foreign logos or fonts found. The Huntarr report and the Newtarr audit are linked in SICHERHEITSKONZEPT.md:174-175.
- Statements about others: the public Huntarr report numbers 20 findings and speaks of 21 in total, as the project says (https://github.com/rfsbraz/huntarr-security-review). The Newtarr audit is published in its own repository (https://github.com/elfhosted/newtarr/blob/main/SECURITY-AUDIT.md). The statement in KONZEPT.md:37 that Newtarr only looks for missing files and quality below the cutoff fits its current public source: Radarr by the rank of the quality, Sonarr through wanted/cutoff. The figures &lt;number&gt; and &lt;number&gt; from the real library cannot be checked here.
- Figures recalculated from daten/\*.json and found right: working and computing times, answers, tool calls, levels, durations of the rounds, 278 findings and their severities, round 11, 452 tests with 16.186 checks, 393 entries of the error test, 78 agents and prompts, 206 recorded runs and 37 complete ones.
- What is not published and why is stated consistently in README.md:11, prompts/README.md:5, docs/entwicklung.md:244 and docs/pruefberichte/entwurf.md:18. That nobody else checked the corrections of round 11 and of the sign-in is stated in docs/pruefrunden.md and docs/sicherheitspruefung.md.
- Markdown, 105 files, with own scripts: 451 relative links and pictures, 12 links to headings (one with an umlaut), spelling with upper and lower case, table columns, details and summary blocks, code fences, raw tags and leftover asterisks. Nothing broken. The one relative link that leads nowhere as a file, in .github/pull\_request\_template.md, is written for the address of a pull request and should work there. That is only reasoned.
- Could not check: the real display on GitHub, the Mermaid diagram there, the workflows and the ruleset (never run so far), and the name and e-mail address in the future commits. The folder contains no git data. The sign-in was left out as asked.
- Before the upload: the folder has no LICENSE file yet. docs/ci.md:66 lists it as a step for afterwards. GitHub explains that without a licence the default copyright laws apply and nobody may reproduce or distribute the work: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- Before the first commit: the e-mail address set in git becomes part of every commit. GitHub offers a noreply address for this: https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-email-preferences/setting-your-commit-email-address
- After publication: data removed later can remain in clones and forks and, through the commit hash, in cached views on GitHub: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- Headings as link targets: GitHub converts letters to lower case, turns spaces into hyphens and removes other punctuation: https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax
- My temporary files in the folder are removed, and no original file was changed. Only public pages on raw.githubusercontent.com, api.github.com and docs.github.com were read. Nothing about the project was sent.

</details>
