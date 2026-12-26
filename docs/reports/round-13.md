# Round 13: corrections from round 12

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions: guide and texts, corrected tests.

|  |  |
|---|---|
| Start | Dec 26, 18:19 (CET) |
| Duration | 1:16 h |
| Findings | 15, of which 15 were justified |
| Agents | 4, 1:28 h in total |
| Reasoning | level xhigh, 0:11 h of pure thinking time |
| Tool calls | 207 |
| Prompts | [prompts/round-13](../../prompts/round-13/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Guide and texts

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Step 1 sets the name and e-mail address of the sender for one local folder only. It does not say so, cannot work in the given order, and is undone by the way out that step 4 recommends. | medium | confirmed |
| 2 | Step 2 says "hochladen" without saying how, although the guide is meant for somebody who has never done it. | low | confirmed |
| 3 | Steps 7 and 9 leave out the last click that saves, so somebody who follows them literally has neither the merge lock nor the release approval. | low | confirmed |
| 4 | The advice on what to check before publishing stands after the click that publishes. | low | confirmed |
| 5 | The trial in step 8 does not say to wait, although at first the merge button is locked for every pull request. | low | confirmed |
| 6 | The list of what the merge lock demands leaves out that a pull request has to be up to date with main. | low | confirmed |
| 7 | A remainder of the removed reference to the versions of the owner's own apps is still there in two files. | low | confirmed |
| 8 | Three details about the owner's computer and account stand unmarked in the new files of round 12, although the pages say that details about the computer were removed. | low | confirmed |
| 9 | docs/pruefrunden.md says that statements about the first run now carry a date, but on three pages they do not. | low | confirmed |
| 10 | In docs/tests.md the text around the list of full runs no longer fits the list. | low | confirmed |
| 11 | The approval for strangers is not limited to their first pull request. | low | confirmed |

<details>
<summary><b>1.</b> Step 1 sets the name and e-mail address of the sender for one local folder only. It does not say so, cannot work in the given order, and is undone by the way out that step 4 recommends.</summary>

**Place:** docs/ci.md:64 (step 1), together with docs/ci.md:65 and :67 (steps 2 and 4)

**What happens:** `git config user.email` without `--global` belongs to a single local repository. In step 1 that repository does not exist yet: `git init` only becomes necessary in step 2 and is not mentioned there. Somebody who follows the order literally therefore gets an error from Git, and the address already stored on the computer stays in force.

The same happens in step 4. If something private slipped in, the owner should delete the repository and create it anew "mit einem neuen ersten Commit". That needs a fresh local repository, and the settings from step 1 are gone with the old one. If another address is stored globally, it then stands in the new first commit and becomes public with it. This is exactly what step 1 is meant to prevent, and it cannot be taken back.

Nothing in the guide says to check the sender before the push. The safety net that GitHub offers for this is not mentioned either.

**Evidence:** docs.github.com, setting-your-commit-email-address, "Setting your email address for a single repository": first change to the local repository, then `git config user.email`. This overrides the global setting "in this one repository, but will not affect any other repositories". docs.github.com, blocking-command-line-pushes-that-expose-your-personal-email-address: the option "Block command line pushes that expose my email" checks the most recent commit at each push. adding-locally-hosted-code-to-github starts with `git init -b main`. A search of docs/ci.md finds no `git init`, no `--global` and no check of the sender. I did not run Git, as instructed, so the error message in step 1 and the loss of the setting in step 4 are reasoned from this documentation. The second case only does harm if another address is stored globally.

**Suggestion:** In step 1, also switch on „Block command line pushes that expose my email“. Move the two `git config` commands into step 2, after `git init -b main` in the project folder and before the first commit. Add: „Prüfe vor dem Hochladen mit `git log --format="%an %ae %cn %ce"`, ob dort nur steht, was jeder sehen darf.“ In step 4 add: „Die Einstellungen aus Schritt 1 gelten nur für den alten Ordner `.git`, setze sie danach neu.“

**Second opinion (confirmed):** The main point holds. Without --global, `git config` writes to the repository of the current folder. The delivered folder has no .git, and the page never mentions `git init`. Followed in the given order, step 1 ends with "fatal: not in a git directory" and stores nothing. Two parts are weaker than described. (a) This first failure is loud, so the owner would notice it. (b) Step 4 loses the setting only if a new local .git is created. A new first commit made inside the old one keeps it. The harm in step 4 also needs another address stored globally. That case is reasoned, not tried, but it would be silent and could not be taken back, and it affects exactly what step 1 is meant to protect. So medium is defensible, at the lower end.

**Suggestion of the second opinion:** In step 1 leave only the GitHub settings ("Keep my email addresses private" and "Block command line pushes that expose my email") and noting the noreply address. Put all commands in one block in step 2: git init -b main, the two git config lines, git add, git commit, then `git log --format="%an %ae %cn %ce"` as a check, then the push. Step 4 then only needs "… lösche das Repository und den Ordner `.git` und beginne wieder bei Schritt 2", which repeats the settings by itself. The look at git log is the important part: GitHub's block checks only the most recent commit, and only for addresses that are stored as private in the account.

</details>

<details>
<summary><b>2.</b> Step 2 says "hochladen" without saying how, although the guide is meant for somebody who has never done it.</summary>

**Place:** docs/ci.md:65

**What happens:** Every later step names the menu or the button. The upload itself, the first thing the owner has to do, has neither a command nor a link. The obvious way in the browser does not work in one go, because the folder has 220 files and GitHub accepts 100 at a time. Several uploads would also mean several commits, each starting a full run in the private phase that uses up the allowance.

**Evidence:** Counted 220 files in the folder as delivered. docs.github.com, adding-a-file-to-a-repository: "You can upload up to 100 files to GitHub at the same time." pruefung.yml starts on every push to main. docs.github.com, adding-locally-hosted-code-to-github, lists the commands that are missing here.

**Suggestion:** Add the commands to step 2: `git init -b main`, the two `git config` commands from step 1, `git add .`, `git commit -m "Version 0.2"`, `git remote add origin ADRESSE`, `git push -u origin main`. A link to GitHub's page on adding local code would also do.

**Second opinion (confirmed):** The facts hold: 220 files, at most 100 per upload in the browser, and neither a command nor a link for the upload, while most other steps name the menu. The premise that the guide is meant for somebody who has never done it is written nowhere in the folder, and step 1 already expects somebody who uses `git config`. What remains is a small gap. It has the same cause as finding 1: `git init` is missing.

**Suggestion of the second opinion:** Settle it together with finding 1 through one block of commands in step 2, plus the link to GitHub's page on adding local code. One correction needs one change, not two.

</details>

<details>
<summary><b>3.</b> Steps 7 and 9 leave out the last click that saves, so somebody who follows them literally has neither the merge lock nor the release approval.</summary>

**Place:** docs/ci.md:73 (step 7) and docs/ci.md:75 (step 9)

**What happens:** Step 7 ends with selecting the file and then says "Ab dann gilt auf dem Hauptzweig …". After the file is selected, GitHub only shows the imported ruleset. It takes effect with "Create". Step 9 ends with entering the reviewer, but the rule is only stored with "Save protection rules". For step 7 the trial in step 8 would reveal the gap. For step 9 nothing does: the first release would run without asking anybody.

**Evidence:** docs.github.com, managing-rulesets-for-a-repository, "Importing a ruleset": step 5 "Open the exported JSON file", step 6 "Review the imported ruleset and click Create". docs.github.com, manage-environments: "Select Required reviewers", enter the people, then "Click Save protection rules". A search of docs/ci.md for Create, Save and Speichern finds nothing.

**Suggestion:** Step 7: „… auswählen und unten mit „Create“ bestätigen.“ Step 9: „… eintragen und mit „Save protection rules“ speichern.“

**Second opinion (confirmed):** Both final clicks are in GitHub's documentation and missing in the guide, and step 7 says "Ab dann gilt" directly after choosing the file. One consequence is overstated: without the approval rule in step 9 the workflow still publishes nothing. It only creates a draft, which a person has to publish (docs/ci.md:89, `--draft` in veroeffentlichen.yml). What would be lost is the question before the draft is created.

</details>

<details>
<summary><b>4.</b> The advice on what to check before publishing stands after the click that publishes.</summary>

**Place:** docs/ci.md:67 (step 4)

**What happens:** The step first gives the path to "Change visibility", then says what everybody can see from then on, and only at the end what to do if something private slipped in. Whoever works through it sentence by sentence reads the warning when the repository is already public. Deleting it no longer helps reliably then, because others may have copied it. docs/pruefrunden.md:149 says that the guide states this "vor dem Umstellen". That holds for the section, not for the order within the step.

**Evidence:** Read docs/ci.md:67 and docs/pruefrunden.md:149. docs.github.com, setting-repository-visibility, "Changing from private to public": the code is visible to everyone, anyone can fork it, and Actions history and logs are visible to everyone.

**Suggestion:** Turn the step around: „**Öffentlich schalten.** Sieh vorher alle Commits und Protokolle durch, denn danach sieht sie jeder, auch ältere Fassungen, und wer will, kopiert sie. Ist etwas Privates dabei, lösche das Repository und … Erst dann: Settings → General → Danger Zone → Change visibility.“

**Second opinion (confirmed):** The order is as described: the path to the switch comes first, then the consequences, and what to do about private content comes last. No sentence tells the reader to look through commits and logs before switching. Low is right, because it is one short step that most people read as a whole. docs/pruefrunden.md:149 ("vor dem Umstellen") is therefore at best half true.

</details>

<details>
<summary><b>5.</b> The trial in step 8 does not say to wait, although at first the merge button is locked for every pull request.</summary>

**Place:** docs/ci.md:74 (step 8)

**What happens:** Directly after opening, the button is locked for the faulty pull request and for the harmless one, because the checks are still running. Somebody who looks at once takes the first trial as passed although it has shown nothing yet. With the harmless one they think the lock is broken. The trial only means something once "Freigabe" is red for the first and green for the second. The step also does not say what kind of mistake the check notices (a wrong word in a text is not enough), or that the faulty pull request has to be closed afterwards.

**Evidence:** docs.github.com, available-rules-for-rulesets, "Require code scanning results": merging is prevented while "a required tool's analysis is still in progress". The ruleset also demands "Freigabe", which waits for all eight other groups of jobs (pruefung.yml, needs). Read from the documentation and the workflow, not tried on GitHub.

**Suggestion:** „Einen Pull Request mit einem absichtlichen Fehler öffnen, etwa einem Verweis auf eine Datei, die es nicht gibt. Warte, bis „Freigabe“ rot ist: Der Knopf zum Übernehmen muss gesperrt bleiben. Schließe ihn. Danach einen harmlosen: Sobald „Freigabe“ grün ist, muss er sich übernehmen lassen.“

**Second opinion (confirmed):** A pull request cannot be merged while the required check has not finished and while CodeQL is still running. A look right after opening therefore shows a locked button for any pull request, and the first half of the trial proves nothing. The step also does not say which kind of mistake the check notices. That the owner would think the lock is broken for the harmless one is only a guess.

</details>

<details>
<summary><b>6.</b> The list of what the merge lock demands leaves out that a pull request has to be up to date with main.</summary>

**Place:** docs/ci.md:73 (step 7), against .github/rulesets/main.json (strict\_required\_status\_checks\_policy: true)

**What happens:** The ruleset uses the strict form: after every merge, all other open pull requests count as out of date. They have to be updated and pass the whole check again before they can be merged. The page never mentions this. The owner will meet it as soon as Dependabot has opened several pull requests: after the first merge the others are locked although their "Freigabe" is green.

**Evidence:** main.json contains "strict\_required\_status\_checks\_policy": true. docs.github.com, available-rules-for-rulesets, table on required status checks, row Strict: "The topic branch must be up to date with the base branch before merging." dependabot.yml groups only the Actions, so the development packages come as separate pull requests. A search of docs/ci.md for "aktuell", "neuest" and "up to date" finds nothing.

**Suggestion:** Add to step 7: „… und nur auf dem neuesten Stand von `main`. Nach jeder Übernahme brauchen die übrigen Pull Requests deshalb „Update branch“ und einen neuen Durchlauf.“

**Second opinion (confirmed):** The ruleset uses the strict form, and step 7 lists what applies on main without mentioning it. The described situation can occur: Dependabot can have up to three pull requests open here, one for the Actions and one for each of the two development packages. GitHub's documentation names only the regular schedule and conflicts as reasons for Dependabot to update an open pull request by itself, so the others can stay locked for days.

</details>

<details>
<summary><b>7.</b> A remainder of the removed reference to the versions of the owner's own apps is still there in two files.</summary>

**Place:** docs/pruefberichte/runde-11.md:238 and prompts/runde-11/05-zweitmeinung-datenschutz-und-l.md:71

**What happens:** Kind of detail: the versions of the owner's Radarr and Sonarr. Finding 1 on privacy in round 12 asked for the pointer to be removed in both files. The sentences before and after it were replaced by markers, but a number that belongs to the removed reference was left standing between two markers. So the correction is not complete. docs/pruefberichte/runde-12.md:319 additionally names these lines. No address, name or access is revealed, and rounds 11 and 12 rated the same matter as low, but publishing cannot be undone.

**Evidence:** Read both places. A search of docs and prompts finds the remainder exactly there, and nowhere else in this meaning. I did not check anything against the real apps.

**Suggestion:** Replace the whole passage between the two markers in both files, so that one single marker is left. When this report is published, the place can stay, because nothing will be left there.

**Second opinion (confirmed):** The remainder stands between two markers in both files, exactly at the places named, and nowhere else in the folder. By itself it says nothing to a reader and it names no address, name or access. But it belongs to the passage that was meant to be removed, and it leaves a broken sentence. It costs nothing to remove now and cannot be taken back later.

**Suggestion of the second opinion:** As proposed: one single marker for the whole passage in both files. It must happen before the first commit, because older versions stay readable. The report on this round should be published only after that.

</details>

<details>
<summary><b>8.</b> Three details about the owner's computer and account stand unmarked in the new files of round 12, although the pages say that details about the computer were removed.</summary>

**Place:** docs/pruefberichte/runde-12.md:262; prompts/runde-12/02-pruefen-betrieb-unter-linux.md:68-69; prompts/runde-12/01-pruefen-einrichtung-auf-github.md:54-55

**What happens:** Kinds of detail: the type of device, its number of processors, and the kind of GitHub account together with the tools installed for it. Each is harmless and identifies nobody. But docs/pruefberichte/runde-12.md:17 and prompts/README.md:7 say that details about the computer were replaced, each visibly marked. That is not true for these places. Round 10 rejected a similar finding (its number 10) partly because the pages did not promise it. Now they do.

**Evidence:** Searched all seven new files with a script for user folders, e-mail addresses, IP addresses, long numbers, drives and device words, then read the hits. Apart from these three places there was nothing private: the only IP address is 127.0.0.1, and the paths are replaced.

**Suggestion:** Put the usual marker „\[Angabe zum Computer entfernt.\]“ in the first two places and a similar one in the third. Or change the sentence on the pages to say that only details that could identify somebody were removed.

**Second opinion (confirmed):** Only partly right. The two details about the computer stand there unmarked, although the sentence at the top lists details about the computer among what was removed. The third place is about the kind of GitHub account, not the computer, so it does not contradict that sentence, and docs/ci.md:60 speaks of a free account anyway. The finding also overlooks similar places: docs/pruefberichte/runde-12.md:456 (operating system) and runde-10.md:681 and 687 (equipment of a computer). Nothing here identifies anybody, so the only defect is a sentence that sounds more complete than it is.

**Suggestion of the second opinion:** Do not add markers. They would take away what makes the measurements understandable, and the sentence would still not be true because of the other places. Add one word to the sentence at the top of the reports and in prompts/README.md:7: "… und einzelne Angaben zur echten Bibliothek und zum Computer".

</details>

<details>
<summary><b>9.</b> docs/pruefrunden.md says that statements about the first run now carry a date, but on three pages they do not.</summary>

**Place:** docs/pruefrunden.md:151; undated: docs/pruefrunden.md:129, docs/sicherheitspruefung.md:24 and :81, docs/fehlerprobe.md:7

**What happens:** The row on round 12 reports as done: "Aussagen über den ersten Lauf tragen ein Datum". Only README.md:59 and docs/ci.md:8 were changed that way. SICHERHEITSKONZEPT.md:135 and :142 have at least a date at the top of the page. The places named here have none: "Gelaufen sind sie noch nicht", "Das ist noch nie geschehen", "Gelaufen ist die Prüfung noch nicht". The push to main starts the first run at once, so they are out of date soon after the upload. The second opinion of round 12 had advised updating them once after the first run. The setup guide does not mention that either.

**Evidence:** Searched all pages outside reports and prompts for "noch nie", "noch nicht", "Gelaufen", "vorbereitet" and "26.12.2026" and read each hit. pruefung.yml starts on push to main and runs the tests and the error test under Linux.

**Suggestion:** Correct the row: „… und die zwei wichtigsten Aussagen über den ersten Lauf tragen ein Datum. Die übrigen werden nach dem ersten Lauf berichtigt.“ Name them in step 3 or 6 of docs/ci.md. Or date them now.

**Second opinion (confirmed):** The row reports the dating as done without any limit, but only README.md:59 and docs/ci.md:8 were dated, and SICHERHEITSKONZEPT.md has a date at the top. The four places named have none. The list is not complete either: docs/sicherheitspruefung.md:41 and ANLEITUNG.md:109 also speak of Linux without a date. The second opinion of round 12 advised dating only the two central statements and updating the rest after the first run. So the work was done as advised, but the row describes it too broadly, and the remaining step is written down nowhere.

**Suggestion of the second opinion:** Correct the row: "Der Satz ist berichtigt, und die zwei wichtigsten Aussagen über den ersten Lauf tragen ein Datum." Add to step 3 of docs/ci.md: "Berichtige danach die Stellen, die sagen, dass noch nichts gelaufen ist: docs/sicherheitspruefung.md, docs/fehlerprobe.md, docs/pruefrunden.md, SICHERHEITSKONZEPT.md und ANLEITUNG.md." Step 3 is the right place, because after step 7 each change needs a pull request.

</details>

<details>
<summary><b>10.</b> In docs/tests.md the text around the list of full runs no longer fits the list.</summary>

**Place:** docs/tests.md:784 and the list below it ("Alle 46 vollständigen Läufe")

**What happens:** (1) "Rot ist auch ein Lauf kurz vor Schluss. Fünf Tests scheiterten" means the run at 15:05. That is number 33 of 46, about three hours before the end. Two later runs were red as well, at 17:43 with two and at 17:57 with one failure. The paragraph does not mention them, and somebody who looks for the red run shortly before the end finds those instead.
(2) The list calls itself complete, but the run that the top of the page rests on (16.190 checks, 133 seconds) is not in it. The last one listed has 16.189 checks and took 122 seconds. No page explains this.

**Evidence:** Own script over daten/testlaeufe.json: all 46 rows match the file, the 15:05 run is number 33, and no run has 16190 checks. daten/tests.json: 16190 checks, 133.3 seconds, 0 failed.

**Suggestion:** (1) „Rot ist auch der Lauf um 15:05 Uhr.“ and add: „Die roten Läufe um 17:43 und 17:57 Uhr gehören zur Probe mit wenig Rechenleistung, siehe oben“, if that is so. (2) Add the last run to the list, or say below it that the run at the top was recorded separately.

**Second opinion (confirmed):** Both parts hold. (1) The run with five failures is number 33 of 46, about three hours before the last one, and two later runs are red as well. The page explains those two only indirectly, in the row "Kleiner Rechner": two and one failures match its "Drei Tests scheiterten". That they belong together is reasoned from the numbers and times. (2) The run at the top (16.190 checks, 133 seconds) is missing in the list. The run at 17:57 also took about 133 seconds, but it had one failure and 16.188 checks, so it is another one. Round 11 already confirmed the same gap for an earlier state, so it has come back.

**Suggestion of the second opinion:** (1) "Rot ist auch der Lauf vom 26.12. um 15:05 Uhr." and at the end: "Die beiden späteren roten Läufe gehören zur Prüfung „Kleiner Rechner“ oben." (2) One lasting sentence below the table, so that it does not come back with each update: "Die Einzelergebnisse oben stammen aus einem weiteren Lauf, der hier nicht aufgeführt ist." Both only if the owner's records confirm it.

</details>

<details>
<summary><b>11.</b> The approval for strangers is not limited to their first pull request.</summary>

**Place:** docs/ci.md:100

**What happens:** "Beim ersten Pull Request eines Fremden startet sie erst, wenn du sie auf seiner Seite freigibst." In fact GitHub asks for approval until something by this person has been merged. If the first pull request is closed or still open, the second one waits too. The owner, told that only the first one waits, may take that for a fault.

**Evidence:** docs.github.com, managing-github-actions-settings-for-a-repository: "Only users who have never had a commit or pull request merged into this repository will require approval to run workflows." That is the setting for first-time contributors, which the same page names as the default.

**Suggestion:** „Solange von einem Fremden noch nichts übernommen wurde, startet sie erst, wenn du sie auf der Seite seines Pull Requests freigibst.“

**Second opinion (confirmed):** GitHub ties the approval to whether anything by this person has ever been merged into the repository, not to the number of the pull request. A second one from the same person waits as well if the first is still open or was closed without merging. The sentence in the guide is right for the usual case and too narrow for this one. The effect is small, because the pull request itself shows that it waits for approval.

</details>

## Tests

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The test "does not hold up the page or the other app" does not notice if the apps are read one after the other, so that a hanging app holds up the check of the other one. | medium | confirmed as **low** |
| 2 | The test "of an app that answers just quickly enough every time does not go on forever" has only one slow answer, so it does not notice a time limit that starts anew with every request. | low | confirmed |
| 3 | In "is looked at again as soon as its library was read again" the step is already over when the check begins, although the comment says that the check ends while a step is still busy. | low | confirmed |
| 4 | The test "lets nothing through any more, not even what was already on its way to the app" presses the emergency stop at the very first requests of a step, not while the item is being read again, as its comment says. | low | confirmed |

<details>
<summary><b>1.</b> The test "does not hold up the page or the other app" does not notice if the apps are read one after the other, so that a hanging app holds up the check of the other one.</summary>

**Place:** test/arr.test.ts, lines 189-217 (loop 200-207, assertion 209); the matching place in the program is scanAll() in src/worker/scanner.ts, line 53

**What happens:** The program itself is right: every app is read on its own. But the half of the test about "the other app" proves nothing, for two reasons. (1) Both apps were already read once before the click on 'scan.start' (await browser.settled()). The state 'done' of the healthy Radarr, which the loop and line 209 wait for, may therefore still be that of the earlier check. Whether a new one took place is never asked. (2) The list of connections is sorted by kind, then name (src/worker/store.ts, line 158), so Radarr always comes before Sonarr. The hanging app is the Sonarr and thus the last in the list. Even if checks ran one after the other, it could not hold up the Radarr. The other half, that the page does not wait, is really tested.

**Evidence:** Mistake built into a copy: scanAll() became async with 'await this.scan(id)' in the loop. The test passed. With the same mistake, all tests of arr, switches, controls, flow, page, races, states, sessions, secrets, unwritable, robust, library and start passed too, as did the part of trouble that I ran. searcher, half-year and the sign-in tests were not run with it, but by text search they do not use scan.start or scanAll. Counter-checks: if only the first app is read, the test fails (Expected "running", Received "done"). If the overview waits for the checks, it fails (10,023 ms instead of &lt; 5000). If the click waits, it fails as well.

**Suggestion:** Both changes are needed, either one alone still lets the mistake through. Make the hanging app the first in the list, for example two Radarrs named A (hanging) and B (healthy), and look them up by name. Remember B's scan.checkedAt before 'scan.start' and wait in the loop until it is greater, then assert that. Tried in a copy: passes with the right program (once alone, five copies at once on two processors), fails with the mistake (checkedAt unchanged). An entry in dev/prove-tests.ts would keep it that way.

**Second opinion (confirmed as low):** I could not refute it. The loop and the assertion in test/arr.test.ts (200-210) only ask for state 'done' of the healthy Radarr, which it already has from the check before the click (browser.settled()). Connections are also listed by kind, then name (src/worker/store.ts:158), so the hanging Sonarr always comes last and cannot hold up the Radarr even if the apps are read one after the other. Half of the test's name is therefore unproven. SICHERHEITSKONZEPT.md:62 also states 'Hängender Testserver blockiert nichts' as the mandatory test. I would lower medium to low. The program is right (scanAll starts every check on its own, scanDue uses Promise.all), and the other half of the test, that the page does not wait, still works. The mistake that would slip through only delays a check: a silent app is given up after 10 s (SHORT in src/worker/arr.ts:56), a very slow one after 30 minutes at the latest. Round 4 rated a comparable test gap about open commands (finding 12) 'niedrig'.

**Suggestion of the second opinion:** The proposed fix is right, and both parts are needed. It can be smaller, without two apps of the same kind and without a lookup by name: swap the kinds, so that the hanging app is the Radarr (always first in the list) and the healthy one is the Sonarr with demoData(). Remember the Sonarr's scan.checkedAt from browser.settled(), leave the loop once it is greater, then assert that it is greater and that the Radarr is still 'running'. Tried in a copy: passes with the right program (once alone, four at the same time), fails with checks that run one after the other. An entry in dev/prove-tests.ts with the async scanAll() would keep it that way.

</details>

<details>
<summary><b>2.</b> The test "of an app that answers just quickly enough every time does not go on forever" has only one slow answer, so it does not notice a time limit that starts anew with every request.</summary>

**Place:** test/arr.test.ts, lines 257-266 (line 260: arr.gate = Bun.sleep(5000)); in the program src/worker/scanner.ts, line 81

**What happens:** The program is right: one limit applies to the whole check. The test wants to show exactly that for an app whose single answers are all in time. But arr.gate is one single promise. It delays the requests of the first five seconds together, and the limit of 300 ms ends the check during the very first wait. The case in the name, many answers that are each quick enough but too long in total, never occurs. The test does notice if there is no limit for the whole check at all.

**Evidence:** Mistake built into a copy: instead of one AbortSignal.timeout(longest) for the whole check, every request got a limit of its own of the same length. The test passed (0.7 s), and so did all of arr. library, secrets, flow, controls, switches, page, unwritable, races and robust passed too. By text search, only this test sets a short limit for a check (parameter 'longest'), so I did not run the remaining files with it.

**Suggestion:** Slow down every answer instead of the first one: connected(arr, 1000) and arr.onRequest = () =&gt; Bun.sleep(200) in place of the gate. Tried in a copy: passes with the right program (once alone, six copies at once on two processors), fails with the limit that starts anew (4727 ms alone, 4760 to 4839 ms under load, limit 4000) and also without any limit (4745 ms). More series or a slightly longer delay would widen the distance to the limit of 4000 ms.

**Second opinion (confirmed):** I could not refute it. With arr.gate = Bun.sleep(5000) and a limit of 300 ms, the check ends during its very first request, so 'answers just quickly enough every time' never happens. A limit that starts anew with every request goes unnoticed. In favour of the test: the 5 s are within the program's own limit of 10 s for a single answer, so it does prove that a limit for the whole check exists beyond the limits for single answers. The more likely mistake (no such limit at all) is noticed, and dev/prove-tests.ts:157 has an entry for it. Low is right.

**Suggestion of the second opinion:** The proposed fix works. I would add expect(arr.seen.length).toBeGreaterThan(1), so that the test itself shows that several answers arrived in time before the limit ended the check. That line is reasoned from the measured 13 requests, not run as an assertion.

</details>

<details>
<summary><b>3.</b> In "is looked at again as soon as its library was read again" the step is already over when the check begins, although the comment says that the check ends while a step is still busy.</summary>

**Place:** test/searcher.test.ts, lines 510-525 (comment line 516, lines 518-520); in the program src/worker/searcher.ts, line 254

**What happens:** The program is right: a step notes at its beginning which check of the library it has seen, so a check that ends during the step is looked at right afterwards. The test wants to prove this case. But at that moment the plan is empty, so the step ends without a single request to the app, before the check has sent its first one. The two never overlap. If the program noted the date of the check only at the end of a step, the new check would count as seen, and the app would rest for up to ten minutes (REST) although there is something to search. That would delay a search, not send a wrong one.

**Evidence:** Measured in the same situation as in the test: when the step was over, the check was 'running' and had sent 0 requests, afterwards 5. Mistake built into a copy: checkedAt is read after the step instead of before it. This test passed, and so did the other groups of searcher.test.ts that I ran in four parts, trouble.test.ts in two parts, both half-year simulations, switches, controls, unwritable and flow. No test noticed it. Not run with this mistake: arr, page, states, races, sessions, secrets, robust, start.

**Suggestion:** Let a check take place while the step really waits for the app. Tried in a copy as an additional test: 25 downloads in the queue so that the step ends with 'nothing now', and in arr.onRequest at the first '/health' (only a step asks for it) advance the clock by a minute and await scanner.scan(id). Then empty the queue, advance the clock by a minute, take another step and expect one search. Passes with the right program (once alone, six copies on two processors) and fails with the mistake (Expected length 1, Received 0; once alone and in all six copies). Correct the comment in line 516 or replace the test.

**Second opinion (confirmed):** I could not refute it. The plan is empty in this test, so the step ends with 'nothing due' without any request, before the check that starts right after it has sent its first one. The comment in test/searcher.test.ts:516 ('The check ends just while a step is still busy with the old library') is therefore wrong, and the case that src/worker/searcher.ts:254 guards against is not tested there. The test still proves that a new check ends a break, which is what the entry in dev/prove-tests.ts:352 is about. The program is right, and the mistake would only delay a search by up to ten minutes.

**Suggestion of the second opinion:** The proposed additional test is right. Keep the present test as well, because the entry in dev/prove-tests.ts:352 relies on it, but simplify it: await the check without a step beside it and drop the comment in line 516. The new test then covers the overlap and can get its own entry in dev/prove-tests.ts.

</details>

<details>
<summary><b>4.</b> The test "lets nothing through any more, not even what was already on its way to the app" presses the emergency stop at the very first requests of a step, not while the item is being read again, as its comment says.</summary>

**Place:** test/searcher.test.ts, lines 910-924 (comment line 912, arr.listGate and Bun.sleep(20))

**What happens:** The program is right and the emergency stop is guarded twice: it ends the step under way, and it is asked about once more at the moment of sending. But the comment "Everything was asked and the item is just being read again" is wrong. arr.listGate already holds back the first answers of the step. Waiting longer than the fixed 20 ms changes nothing about that. So the late moment that name and comment promise is not tested here. The effect is small, because a neighbouring test covers the moment of sending.

**Evidence:** Measured in the same situation: 20, 200 and 1000 ms after the start of the step, the app had only been asked for queue/details, health and command, never for a movie. Mistake built into a copy: the stop no longer ends the step and is only looked at before the item is read again, no longer when sending (neither in searcher.ts nor in store.begin). This test passed although a search could then go out after the stop. The neighbouring test "is asked about once more in the moment of sending" noticed the mistake. The run of trouble.test.ts with it was cut off by my own limit of 50 s, so I have no verdict from there.

**Suggestion:** Wait for the request itself instead of 20 ms: in arr.onRequest, hold back the path '/movie/&lt;number&gt;', report that it has arrived, and only then press the stop. Tried in a copy: passes with the right program, fails with the mistake (a search was sent). Otherwise at least correct the comment.

**Second opinion (confirmed):** The facts are right: arr.listGate holds back every answer except system/status, so the stop is pressed during the first three requests, and the comment in test/searcher.test.ts:912 is wrong. The finding leaves out one thing. test/trouble.test.ts:57-87 ('the emergency stop holds, whatever the program is just waiting for') presses the stop at every single request of a step, including the moment in which the movie is read again. So the late moment is covered in the test suite, only not by this test. What remains is a wrong comment and a test that shows less than it says.

**Suggestion of the second opinion:** The proposed fix is good and small: in arr.onRequest hold back '/movie/&lt;number&gt;', wait until it has arrived, press the stop, then let the answer through. Tried in a copy: passes with the right program, fails with the mistake in about half a second (one MoviesSearch was sent). It adds something that the trouble test does not have, because there the held answer only arrives after the step has ended. If the test is to stay as it is, correcting the comment is enough, because test/trouble.test.ts:57-87 already covers the moment of reading again.

</details>

## What was checked, even without a finding

<details>
<summary>Guide and texts</summary>

- docs/ci.md, steps 1 to 9, compared with today's pages on docs.github.com (visibility, commit address, blocking pushes, private vulnerability reporting, rulesets, code scanning rule, environments, manual run, approval for forks, billing, scheduled workflows). Correct: the menu names, which steps need a public repository, the red CodeQL jobs in private, what becomes visible, that watchers are erased, "Watch → All Activity", the warning about the CodeQL default setup, 60 days without activity.
- Can the owner end in a state where nothing can be merged? I followed one suspicion in particular: the daily check stores CodeQL results on main under another workflow name than pull requests do. In a public project with the same structure (nova-imperium-game/nova-polis, pull request 859) that blocked every merge for days. It does not apply here, because pruefung.yml gives both the same explicit category (/language:…), and GitHub compares by category. That project's own check turned green once the categories matched, although the workflow name still differed. Not tried with this repository.
- The order run by hand, then import, then trial is right. The ruleset has no exception for the owner, but the owner can change or switch it off, so no lock is permanent.
- Sentences on http://: ANLEITUNG.md:62, SICHERHEITSKONZEPT.md:89, docs/sicherheitspruefung.md:13 and words.js:464-465 (German and English) agree with each other and with src/worker/arr.ts, which sends the key with every request. No page still says 'bei jeder Prüfung'.
- Memory limit 'je App' in docs/sicherheitspruefung.md agrees with SICHERHEITSKONZEPT.md. SICHERHEITSKONZEPT.md:136 and README.md:59 on the merge lock agree with docs/ci.md. SECURITY.md names the tab and the button as GitHub does today. The sentence on independence in README.md is there.
- recherche.md line 18: the four prompts 05 to 08 contain 146 evidence quotes, as the page says of its statements. I did not compare the literal lines with the source of Radarr and Sonarr again.
- Counts by own script: 295 findings, 281 valid (2 high, 54 medium, 225 low), 14 rejected, 12 rounds with 73 agents, 84 agents and prompts, 56 rows in the German list. Round 12: 17 findings, 14 valid, 6 agents, 43 min, 1:12 h, 0:14 h of thinking, 288 tool calls. README.md, docs/pruefrunden.md, docs/sicherheitspruefung.md, docs/entwicklung.md, runde-12.md and daten/\*.json agree. Two findings of round 6 have no verdict in the raw data, and the page says so.
- All 17 titles, severities and verdicts in runde-12.md match daten/befunde.json.
- docs/tests.md: 223 recorded runs, 18.028 tests, 68 with a failure and all 46 rows match the raw data. Row 'Kleiner Rechner': the changed limits are in test/robust.test.ts and test/arr.test.ts, and the raw data contain three failures and afterwards two complete passes of 251 and 271 seconds. The raw data do not record how many processors a run had, so that part and the two mistakes missed by the error test cannot be checked from the folder.
- runde-12.md and prompts/runde-12 searched by script and read: no name, address, user folder, e-mail address, session number or real title. Finding 2 on privacy no longer leads to a value, because the sentence it describes has been removed.
- bun dev/check-docs.ts: 482 links in 112 documents, none leads nowhere. My temporary files are removed.
- Not checked: anything on GitHub itself, Git commands (not allowed), the sign-in, and the program beyond the places named. I ran no tests, because this topic is about texts.

</details>

<details>
<summary>Tests</summary>

- How it was checked: mistakes were only built into copies inside my own folder, and those copies and all my own files are deleted again. The project files in the folder were not changed. Load means several copies of a test at once, bound to two processors, under Windows. Other work was going on on the same computer, so all times are rough values.
- Without a mistake, no test failed, neither alone nor under load. Under load with four copies: robust (the corrected tests), arr, states (list that starts again), secrets (another program is reading), half-year Radarr, page, unwritable, controls, flow, condition, races, login, most of searcher and a large part of trouble; half-year Sonarr with two copies. Parts of arr, page and unwritable also with eight copies, the list tests of states with up to twelve. For switches with four copies there is no verdict, because my own limit of 50 s cut it off.
- Memory test (robust): notices if episodes stay in memory as they were sent, if cut-off text keeps the whole answer, if the text of every item, the bytes of every answer or all languages are kept (28.5 to 33.8 MB, limit 10 MB). JSON.parse is put back in 'finally'. The mistake 'episodes stay in memory' was also noticed in ten of ten runs under load.
- Time for a plan (robust, 20 s): four quadratic or copying variants of my own and one with an array instead of a set did not pass, all were still running when I stopped them after 50 s. Measured alone 0.5 to 1.25 s, with eight copies on two processors up to 12.6 s. Side note without a finding: the comment in line 221 says 'Under a second here'. The fourth plan took 1.05 to 1.25 s in five runs here, but the computer was not idle.
- Titles that take long to compare (robust, 3 s): both mistakes from dev/prove-tests.ts and one of my own (5.9 to 6.2 s) are noticed, also under load. Alone 0.04 to 0.14 s, with eight copies up to 1.9 s.
- arr, 'never answers or never finishes' (5 s): needs 0.4 to 0.6 s with eight copies. 'Sends without end' (limit 10 s): 0.7 to 1.1 s alone, up to 5.7 s with eight copies, up to 9.6 s with fourteen copies on two processors. Only that extreme load comes near the limit, nothing failed.
- arr, all 16 matching mistakes of dev/prove-tests.ts: noticed without load. Under load 15 noticed, one run was cut off by my own limit. 'A failed check goes on in the background', whose test waits a fixed 200 ms, was always noticed, also with 8 and 12 copies.
- states, 'a list that had to start again says so for a while': notices if the note vanishes at once, if it stays for ever and if the list never looks again. The three matching mistakes were noticed in 21 of 21 runs under load.
- secrets, 'a key can be deleted while another program is reading the file': notices the matching mistake (ten of ten under load), a waiting time of 200 ms instead of 3 s and a journal kept in memory. If the journal file never appears (WAL), the test does not hang for ever but fails by the time limit. Bun then ends the reading process, and no process of mine was left.
- stage.ts, does waiting in pass() hide a problem: no case found. A step that hangs or throws makes the test fail. In an experiment I let a whole check with 25 vanished files end during each of the six name lookups of a step, the last of them directly before sending. No search went out in any of the six cases, and the 25 vanished files were reported. So searcher.ts does hold back at the moment of sending (isExamined, then once more in store.begin). Removing isExamined is noticed by the test about files that vanish.
- Two steps at once for the same app (guard removed): not noticed by searcher, trouble, half-year, unwritable, flow, page and races, but by switches and controls, so it is covered. A lane that stays busy after a stop is noticed by trouble. A change that does not start a step at once is noticed by searcher.
- Searches of one app after the other instead of independently: passed in arr, switches, controls and part of searcher. One test in trouble failed, but probably only because my change also altered how an error is passed on. I did not follow this up, and I know of no test that claims this independence for searches, so it is not a finding.
- With stage.ts as it was before the correction, the parts of searcher and trouble that I ran passed with three copies on two processors. I could therefore not reproduce the original failure, nor refute it.
- Other built-in mistakes of dev/prove-tests.ts under load on two processors: 151 runs from states, page, controls, unwritable, races, flow, switches, robust, arr and parts of secrets and start were noticed. Four more were cut off by my own limit and five were not begun. Another 86 runs, repetitions of the entries for the corrected tests and 28 entries for searcher, were all noticed. Not a single mistake was overlooked. Any failure counted as noticed, without looking at each reason.
- package.json: 'bun test --parallel' without a number is understood correctly and uses as many processes as there are processors (8 here). A time limit given to a single test, such as the 300 s of half-year, takes precedence over the general one. Both tried.
- Left behind: after passing runs of arr, robust, half-year Radarr and the corrected tests of secrets and states, an empty temporary folder of its own was empty again. Folders did remain in my test folder after the many runs with mistakes. I assume they come from runs that failed or that I cut off, but did not check each one.
- Not checked: the sign-in (left out as agreed, only login.test.ts ran under load), the whole test suite and all of dev/prove-tests.ts in one go, Linux and macOS, real GitHub runners, real Radarr or Sonarr. The statement in docs/tests.md about two complete runs with 450 passed tests was not repeated.

</details>
