# Round 11: corrections from round 10

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions: program and CI/CD, figures and claims, privacy.

|  |  |
|---|---|
| Start | Dec 26, 15:59 (CET) |
| Duration | 23 min |
| Findings | 17, of which 17 were justified |
| Agents | 6, 0:44 h in total |
| Reasoning | level xhigh, 0:14 h of pure thinking time |
| Tool calls | 225 |
| Prompts | [prompts/round-11](../../prompts/round-11/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Core

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The new Bun action cannot unpack Bun on windows-2025, because the Git for Windows on that image no longer contains unzip, so "Alle Tests (Windows)" and with it "Freigabe" always fail | medium | confirmed |
| 2 | docs/ci.md says that Dependabot proposes new versions every week, but it never does so for Bun, Gitleaks and Actionlint, and no document says that they have to be renewed by hand | low | confirmed |
| 3 | On the page of open items, a late part of the list with the old filter still starts the new list again | low | confirmed |

<details>
<summary><b>1.</b> The new Bun action cannot unpack Bun on windows-2025, because the Git for Windows on that image no longer contains unzip, so "Alle Tests (Windows)" and with it "Freigabe" always fail</summary>

**Place:** .github/actions/bun/action.yml:21

**What happens:** The step "Bun holen" calls `unzip -q bun.zip` with `shell: bash`. On Windows runners that is the Bash of Git for Windows, and unzip only ever came from there. Version 2.56.1.windows.2 no longer ships it. The step therefore ends with "unzip: command not found" (exit code 127) after a correct download and a correct checksum. The Windows job is red in every run (pull request, main, daily, release), "Freigabe" stays red, and once the ruleset is imported nothing can be merged. The action used before did not need this program. It fails closed and the message is clear, so nothing bad gets through. This is new with the correction of round 10, CI/CD 3. Linux is not affected: unzip 6.0 is on the list of installed programs of ubuntu-24.04.

**Evidence:** (1) Public list of installed programs, actions/runner-images, Windows2025-VS2026-Readme.md (the image behind the label windows-2025, version 20261213.340.1): Git 2.56.1.windows.2, no unzip listed. (2) Issue 15504 of actions/runner-images, "unzip no longer available on PATH", with `runs-on: windows-2025` in its example: missing since image 20261207.335.1, open when I read it. (3) The release notes of Git for Windows on its main branch list "Restore the unzip utility" under the changes after 2.56.1(2), with a link to that issue, so a later image will have it again. (4) Tried: this computer has the same Git version 2.56.1.windows.2. I ran the lines from `cd` to `GITHUB_PATH` with a small stand-in archive under `C:/Program Files/Git/bin/bash.exe --noprofile --norc -eo pipefail`. Result: "bun.zip: OK", then "line 4: unzip: command not found", exit 127. I did not run it on a real runner.

**Suggestion:** Use the tar that comes with Windows, which reads zip files: `if [ "$RUNNER_OS" = Windows ]; then "$SYSTEMROOT/System32/tar.exe" -xf bun.zip; else unzip -q bun.zip; fi`. The Windows half was tried with the stand-in archive in the same Bash: exit 0, the folder is there and the path is written.

**Second opinion (confirmed):** The step calls unzip in the Bash of Git for Windows, and the Git version on the runner image behind windows-2025 no longer contains it. The Windows job therefore stops with exit code 127, and Freigabe turns red because it needs every job to succeed. The warning in docs/ci.md that the workflows have never run is general and does not name this. One limit to the title: "always" holds only for the present images. Git for Windows has already restored unzip for its next version, but on the day of this check only release candidates of it were out, and the newest Windows Server 2025 images listed still had the old one. It stays medium: it fails closed, the message is clear and the repair is one line, but it hits the very first run and would block every merge once the ruleset is imported. The proposed fix is right and small enough.

**How it was checked:** Read .github/actions/bun/action.yml and pruefung.yml. Fetched the public pages again: the README of actions/runner-images maps windows-2025 to the image windows-2025-vs2026. Its list of programs (20261213.340.1) shows Git 2.56.1.windows.2 and no unzip; the plain Windows2025 list shows the same. Issue 15504 is still open, and a contributor there says that unzip comes back with the next Git version. The release notes of Git for Windows list that change after 2.56.1(2). The release list shows 2.56.1.windows.2 as the newest stable version. The list for ubuntu-24.04 contains unzip 6.0. This computer has the same Git version and no unzip in its Bash. I took the script out of action.yml, left out only the download and ran it with a stand-in archive under bash --noprofile --norc -eo pipefail: "bun.zip: OK", then "unzip: command not found", exit 127. With the proposed line: exit 0, the folder is there and the path is written. Not run on a real runner.

</details>

<details>
<summary><b>2.</b> docs/ci.md says that Dependabot proposes new versions every week, but it never does so for Bun, Gitleaks and Actionlint, and no document says that they have to be renewed by hand</summary>

**Place:** docs/ci.md:79

**What happens:** The table says "Dependabot schlägt neue Versionen vor" without a limit. Bun, Gitleaks and Actionlint stand as a version number and a checksum in `env:` of a script. Dependabot only updates `uses:` lines with a repository and a commit, and the packages in package.json. The owner gets no proposal for the program that runs all the checks and may take the silence for "up to date". The types package @types/bun is proposed, while Bun itself stays at 1.4.5. The only hint is a comment inside action.yml.

**Evidence:** Read .github/dependabot.yml (ecosystems github-actions and bun only), .github/actions/bun/action.yml:23-26 and pruefung.yml:145-147 and 207-209. GitHub's documentation, data/reusables/actions/dependabot-version-updates-actions-caveats.md: Dependabot "only supports updates to GitHub Actions using the GitHub repository syntax" and ignores actions referenced locally. A search for "Dependabot" in all documents outside the reports and prompts found only this one line. That Dependabot really proposes nothing for them is reasoned from the documentation, not observed.

**Suggestion:** Add to the table row: "Das gilt für die Actions und die Entwicklungspakete. Bun, Gitleaks und Actionlint stehen mit Version und Prüfsumme fest in den Workflows und müssen von Hand erneuert werden."

**Second opinion (confirmed):** The sentence has no limit, but Dependabot can only see the uses lines and the packages in package.json. Bun, Gitleaks and Actionlint are plain values under env and are never proposed. The same page names these three as fixed with a checksum, but does not say that somebody has to renew them. The only hint is a comment in action.yml, and it covers Bun only. It is an omission, not a harmful error: old versions keep working, and bun audit still checks the packages. The proposed text is correct. zizmor is rightly left out of it, because its version comes with its action, which Dependabot does update.

**How it was checked:** Read .github/dependabot.yml (only github-actions and bun), action.yml, the env blocks of pruefung.yml and package.json. Searched all documents outside the reports and prompts for Dependabot, Gitleaks, Actionlint, 1.4.5 and wording about new versions: line 79 is the only statement on the subject. Read GitHub's text on the limits of Dependabot for actions, and the source of Dependabot itself (github\_actions/file\_parser.rb): it only goes through uses declarations and skips those that start with a dot. Read, not observed in a real repository.

</details>

<details>
<summary><b>3.</b> On the page of open items, a late part of the list with the old filter still starts the new list again</summary>

**Place:** src/web/public/app.js:766

**What happens:** This is the gap of finding 2 of round 10 (section Kern), on a page that the correction does not reach. `next` compares `turns`, but choosing another reason or typing a search on this page loads a new list without counting a turn. Someone clicks "Weitere anzeigen" and changes the filter before the answer is there. If the old list has changed in the meantime, the late answer calls `load(true)`. That loads the list with the new filter once more. Someone who had already loaded 100 entries of it is thrown back to 50, and the page says that the list has changed, although this one has not. It is very rare: the answer must be slow, and the library must have changed between the two parts. Nothing wrong is searched. The gap is older than the last corrections.

**Evidence:** Own test with the helper from states.test.ts: the second part with the old filter is held back and carries another mark, then another reason is chosen and its list is extended to 100 entries. Before the late answer: 101 table rows, no note. After it: 51 rows and the note "Sie beginnt deshalb von vorn." With the change below: 101 rows and no note.

**Suggestion:** Let only the newest list start again: replace `() => load(true),` by `async () => void (mine === latest && (await load(true))),`. Tried in a copy: my scenario is right, and all 18 tests in page.test.ts and all 26 in states.test.ts pass.

**Second opinion (confirmed):** next() only compares turns, and a new filter on this page loads a new list without counting a turn. A late part of the old list with another mark therefore calls load(true) for the new filter: the list falls back from 100 to 50 entries and claims to have changed, which is not true. It also happens with a typed search, and while the new list is still loading. It needs a slow answer and a library that changed between the two parts, because the mark is made of the entries found. So it is rare, and nothing wrong is searched or stored. No document mentions it. The proposed fix is right, small, and leaves the real new start untouched.

**How it was checked:** Read pager(), show() and open() in app.js, and findings and markOf in handlers.ts. Wrote my own test with the helper from states.test.ts and the answers checked against the schema. Present code: 101 table rows without a note before the late part, 51 rows with the note after it, the same with a typed search. While the new list was still loading: 51 rows with a wrong note. With the same mark nothing happens. With the fix: 101 rows and no note, no wrong note in the loading case, and a list that really changed still starts again with its note. With the fix in place, all 26 tests of states.test.ts and all 18 of page.test.ts pass. I did not run the type check, because the packages are not installed here. My test and the change are removed again.

</details>

## Figures

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The corrected sentence on what the agents were given still leaves out round 10, although all eight agents there had the findings of every earlier round | low | confirmed |
| 2 | The answer to "Lässt sich ein API-Key auslesen?" names only one remaining way, although the security concept names two more | low | confirmed |
| 3 | "Heute gelingt nichts davon" is too strong for filling the memory: a hostile app can still make the worker use more than one gigabyte | low | confirmed |
| 4 | The head of docs/tests.md does not match the tables on the same page: 67 against 62 seconds, and 16.183 against 16.182 checks | low | confirmed |
| 5 | Two parts of the finding about the raw data are still open: the split of the thinking time has no source, and one run still has a wrong 0 | low | confirmed |
| 6 | "Er soll jeden Verdacht am laufenden Programm nachstellen" is not what the assignments asked for | low | confirmed |
| 7 | The only recorded simulation with seven start values ran after round 10 and fits no row of the simulation table | low | confirmed |

<details>
<summary><b>1.</b> The corrected sentence on what the agents were given still leaves out round 10, although all eight agents there had the findings of every earlier round</summary>

**Place:** docs/pruefrunden.md:14

**What happens:** Step 1 "Frische Augen" now says: "In den Runden 8 und 9 kamen die Befunde der Vorrunde dazu." A reader concludes that the agents of round 10 did not know earlier findings. In fact the folder of all eight held the complete reports of rounds 1 to 9, and the agent for the core was pointed to the report of round 9. The last agent of round 6 also received the results of the other reviewers of its own round. This was a confirmed medium finding of round 10 (Zahlen 5), and docs/pruefrunden.md:131 says "Es steht dabei, was sie außerdem bekamen".

**Evidence:** Read prompts/runde-10/01-pruefen-kern.md:21-25 ("The folder is the repository exactly as it is to be published: program, tests, German documentation, reports of earlier review rounds, all prompts") and line 48 ("round 9, report in docs/pruefberichte/runde-09.md. Its six findings are said to be fixed", plus aenderungen.diff). The other prompts of round 10 that I opened (02, 04) contain the same introduction. prompts/runde-06/09-was-fehlt-noch.md, section "WHAT THE OTHERS DID", lists the findings of the others.

**Suggestion:** "In den Runden 8 bis 10 kamen Befunde früherer Runden dazu." Optionally add: "Der letzte Agent von Runde 6 kannte die Ergebnisse der anderen."

**Second opinion (confirmed):** The sentence names only rounds 8 and 9. All eight prompts of round 10 say that the folder contains the "reports of earlier review rounds", and the agent for the core is pointed to runde-09.md with its six findings. So the statement is incomplete for the newest round, in the very sentence that round 10 (Zahlen 5) had corrected. When that correction was proposed, round 10 was still running, which explains the gap. Low, because the prompts are public and linked in the same sentence. That the reports really lay in the folders is concluded from the prompts, the folders themselves are not in the repository.

**How it was checked:** Read docs/pruefrunden.md:14 and :131. Searched all eight files in prompts/runde-10 for "earlier review rounds": every one has it. Read 01-pruefen-kern.md:21-55. Compared the introductions of rounds 4, 5, 7, 8 and 9. Read prompts/runde-06/09-was-fehlt-noch.md from line 83: it holds what the four other reviewers covered, and their findings.

</details>

<details>
<summary><b>2.</b> The answer to "Lässt sich ein API-Key auslesen?" names only one remaining way, although the security concept names two more</summary>

**Place:** docs/sicherheitspruefung.md:13

**What happens:** The row says that no way through page, interface, log or error message is known, and names as the only exception "Wer Datenbank und Geheimnis hat, kann ihn lesen". The next row says that no key lies in plain text. A reader who only looks at this page does not learn that the key can be read in the network at every check if the address of the app starts with http:// and the app runs on another device, or that it goes to the wrong place if someone controls the name service. Each sentence is true by itself, but as an answer to this question the row sounds better than the known state.

**Evidence:** SICHERHEITSKONZEPT.md:89 ("ist er bei jeder Prüfung im Netzwerk lesbar"), :168 ("Bei einer gespeicherten Verbindung geht dabei ihr Key dorthin") and :169 (whoever poses as the app in the network gets the key). ANLEITUNG.md:62 says the same. A search for "http://", "unverschlüsselt" and "Namensdienst" in docs/sicherheitspruefung.md has no hit. Round 3 confirmed the missing note on http as a medium finding for the documents of that time (docs/pruefberichte/runde-03.md:299).

**Suggestion:** Add to the row: "Beginnt die Adresse einer App mit http://, ist er außerdem im Netzwerk lesbar, siehe Bekannte Grenzen."

**Second opinion (confirmed):** This is borderline. Every sentence in the row is true, ANLEITUNG.md:62 and SICHERHEITSKONZEPT.md:88-89, :168 and :169 state the network cases openly, and the page ends with a link to the known limits. What decides it: the row first limits itself to page, interface, log and error message, and then does name one way outside of that limit (database and secret). That reads like a complete list of what remains. The case left out, an app on another device with an http:// address, is an ordinary setup in a home network and more likely than the one that is named.

**How it was checked:** Read docs/sicherheitspruefung.md completely and searched it for http://, unverschlüsselt and Namensdienst: no hit. Read SICHERHEITSKONZEPT.md sections 6 and 11, ANLEITUNG.md:62 and runde-03.md, Keys 2 (confirmed as medium for the documents of that time).

**Suggestion of the second opinion:** The proposed sentence leaves out the condition "on another device" and the second case, typing the key into the page without HTTPS (SICHERHEITSKONZEPT.md:88). Its reference also fits badly: reading along is described in section 6, while "Bekannte Grenzen" covers the name service and posing as the app. Better: "Ohne HTTPS ist er außerdem im Netzwerk lesbar: beim Eintippen auf der Seite und bei jeder Prüfung einer App auf einem anderen Gerät, siehe \[Speicherung der Keys\](../SICHERHEITSKONZEPT.md#6-speicherung-der-keys)."

</details>

<details>
<summary><b>3.</b> "Heute gelingt nichts davon" is too strong for filling the memory: a hostile app can still make the worker use more than one gigabyte</summary>

**Place:** docs/sicherheitspruefung.md:65

**What happens:** The new sentence above the list says that none of the attempts succeeds today, and the entry in line 74 says that filling the memory with huge answers worked in rounds 1, 3 and 4. According to the project's own list of known limits, an app that has been taken over can still make the worker hold about half a gigabyte permanently and well over one gigabyte for a short time during a check. The attack is limited, not impossible. On a small home server this makes a difference.

**Evidence:** SICHERHEITSKONZEPT.md:170: "dauerhaft etwa ein halbes Gigabyte Speicher zu belegen und während einer Prüfung kurz gut ein Gigabyte. Gemessen ist das mit 200.000 Einträgen". For comparison, the earlier peaks were 2.7 GB (runde-01.md), 2,504 MB (runde-03.md) and 2,309 MB (runde-04.md), as cited in runde-10.md, Zahlen 3. I compared the documents and did not measure the memory again.

**Suggestion:** Extend line 74: "In den Runden 1, 3 und 4 gelang das mit riesigen Antworten. Heute ist der Verbrauch begrenzt, auf kurz gut ein Gigabyte."

**Second opinion (confirmed):** The absolute sentence does not agree with the project's own known limit (SICHERHEITSKONZEPT.md:170: about half a gigabyte permanently, briefly well over one). The attack is limited today, not without effect. My own simple attempt reached 450 MB permanently and a peak of 798 MB, and that was without any file data, so the documented figure is plausible. Low, because the limit is stated openly in the concept, which this page links to at its end.

**How it was checked:** Compared docs/sicherheitspruefung.md:65 and :74 with SICHERHEITSKONZEPT.md:170 and pruefrunden.md:91. Measured with my own script: a stand-in Radarr on 127.0.0.1 in a separate process sent 200,000 movies with long titles and folders, and loadLibrary() read them twice while the first result was still held. 47 MB before, 441 to 450 MB after each check, peak 798 MB during the second. I did not reproduce the value above one gigabyte. The script has been removed.

**Suggestion of the second opinion:** The proposed addition is right but leaves out the permanent part: "Heute ist der Verbrauch begrenzt: dauerhaft auf etwa ein halbes, kurz auf gut ein Gigabyte."

</details>

<details>
<summary><b>4.</b> The head of docs/tests.md does not match the tables on the same page: 67 against 62 seconds, and 16.183 against 16.182 checks</summary>

**Place:** docs/tests.md:5

**What happens:** (a) The head describes "Stand des letzten vollständigen Laufs" with 67 seconds. The last row of "Alle 35 vollständigen Läufe" (line 823) is the last full run and took 62 seconds. So the results of the single tests come from a run that is missing in the table and in daten/testlaeufe.json, although both claim to be complete. (b) The head says 16.183 checks, but the single tests add up to 16.182. This is the difference of one that round 10 confirmed (Zahlen 12c). The one line of explanation proposed there was not added to daten/README.md. What stands there explains only differences between runs, not within one run.

**Evidence:** Own script: daten/tests.json has sekunden 67.1071115 and pruefungen 16183, the sum over its 451 tests is 16182. The last entry with 24 files in daten/testlaeufe.json (2026-12-26T14:42:19Z) has 61.73 seconds, and no entry has 67.1. To see whether both times could come from one run, I ran plan, library and states together with --parallel=2 and the JUnit reporter: printed 7.25 s and 694 checks, JUnit file 7.254895 s and 693 checks. So the times of one run agree. The one missing check comes from test/states.test.ts (printed 351, JUnit 350).

**Suggestion:** Add the run behind tests.json to testlaeufe.json and the table (then 36 runs and 205 recorded ones), or take the head from the run of 15:42. Add one line to daten/README.md: one check in `states` lies outside the single tests.

**Second opinion (confirmed):** Both parts hold. (a) The head calls itself the last full run and says 67 seconds, while the last row of "Alle 35 vollständigen Läufe" says 62. No recorded run is close to 67.1 seconds, and both times of one run agree, so the single results come from a run that is missing in the list. (b) The single tests add up to 16,182. The one check comes from states: the printed sum counts it, the result file does not. Round 10 (Zahlen 12c) proposed a line about this in daten/README.md, and it is not there.

**How it was checked:** Own script over daten/tests.json and testlaeufe.json: summary 16183 and 67.1071115 s, sum over 451 tests 16182, 204 runs, 35 full ones, none within 0.6 s of 67.1. Ran states alone: 351 printed, 350 in the JUnit file, 6.94 s in both. Ran states, plan and condition with --parallel=2: 622 printed, 621 in the file, 7.33 s against 7.326 s.

**Suggestion of the second opinion:** Do not take the head from the run of 15:42: the durations in the tables per area come from the 67 second run (half-year 32.8 s = 21.88 + 10.96 in tests.json). Either add that run everywhere (36 full runs, 205 runs, 13.341 executed tests), or put one sentence below the table: "Die Einzelergebnisse oben stammen aus einem weiteren Lauf danach (67 s), der hier fehlt." Say "danach" only if that is so. The line in daten/README.md as proposed.

</details>

<details>
<summary><b>5.</b> Two parts of the finding about the raw data are still open: the split of the thinking time has no source, and one run still has a wrong 0</summary>

**Place:** daten/README.md:5

**What happens:** (a) The page now lists which figures come from elsewhere. The split of the main session's thinking time into 1:15 h for version 0.1 and 1:30 h for version 0.2 is missing there, although round 10 named it. It cannot be calculated from the data, so whoever recalculates finds neither the figure nor a note. (b) In the red run of 26.12. 15:05, "bestanden" is now null, but "uebersprungen" is still 0. README says that null stands where the output was cut off. All other 34 full runs have at least one skipped test, because some cannot run on Windows, so 0 is not a measured value.

**Evidence:** docs/entwicklung.md:218 and :220 give 1:15 h and 1:30 h. In daten/laufzeiten.json "hauptsitzung" holds only one total denkzeitMs, and its three levels contain only times and numbers of answers. The list in daten/README.md:7-10 names lines of code, checks by hand, simulation, packages, research and design. daten/testlaeufe.json:1913-1920: tests 446, bestanden null, fehlgeschlagen 5, uebersprungen 0. A script over all 35 full runs finds uebersprungen 0 only there.

**Suggestion:** Add a line to the list: "die Aufteilung der Denkzeit auf Version 0.1 und 0.2: aus den Aufzeichnungen der Sitzung", or put both values into laufzeiten.json. Set uebersprungen of that run to null.

**Second opinion (confirmed):** (a) The split of 1:15 h and 1:30 h cannot be calculated from laufzeiten.json, which has only one total (10,055,456 ms = 2:48 h) and three levels without thinking time. It is missing in the list of other sources, although round 10 named it. In its favour, docs/entwicklung.md:234 says that all values there come from the records of the session. (b) In the run of 15:05, uebersprungen is 0 next to bestanden null. Bun prints the lines in the order pass, skip, fail, so what cut off the first can have cut off the second. All other 34 full runs have at least one skipped test.

**How it was checked:** Read daten/README.md, the main session in laufzeiten.json and docs/entwicklung.md:205-245. Script over all runs: among the full ones only 2026-12-26T14:05:48Z has uebersprungen 0. Checked the order of Bun's output with a small test file of my own.

**Suggestion of the second opinion:** The proposal for (a) is right. For (b) it is incomplete: two partial runs have the same pattern, bestanden null and uebersprungen 0, namely 2026-12-26T10:08:33Z (25 tests) and 2026-12-26T11:49:02Z (95 tests). For the first, the 0 is probably wrong too, because the later run with 25 tests in one file (10:26:36Z) has 23 passed and 2 skipped. Set uebersprungen to null in all three.

</details>

<details>
<summary><b>6.</b> "Er soll jeden Verdacht am laufenden Programm nachstellen" is not what the assignments asked for</summary>

**Place:** docs/pruefrunden.md:15

**What happens:** Step 2 "Beweisen statt behaupten" sounds as if every finding had been reproduced on the running program. The assignments ask for this only where possible and expressly allow findings from reading. In rounds 2 to 5, 17 of 151 findings are marked as plausible from reading only. In round 10 the two medium findings on the workflows were "Read, not run", in the finding as well as in the second opinion.

**Evidence:** prompts/runde-01/01-sicherheitspruefung.md:69 ("Verify suspicions by experiment where you can") and :78 ("or it is only PLAUSIBLE from reading"). prompts/runde-06/01-pruefen-suche.md:77-78 ("best a small test or script ... otherwise the exact lines"). prompts/runde-07 to runde-09, first file each ("Read the code first; run something only to prove a suspicion"). prompts/runde-10 ("Say so if something is only reasoned"). Counted in the prompts of the second opinions: 134 times confirmed\_by\_experiment and 17 times plausible\_from\_reading. runde-10.md, CI/CD 1 and 2: "Read, not run".

**Suggestion:** "Er soll einen Verdacht möglichst am laufenden Programm nachstellen, sonst am Quellcode belegen und das dazusagen."

**Second opinion (confirmed):** The sentence describes the assignment, and no round asked for this without exception. Round 1 says "where you can" and allows "PLAUSIBLE from reading", round 6 accepts "otherwise the exact lines", rounds 7 to 9 accept what one "can derive completely from the code", and round 10 wants reasoning to be marked. 17 of the 151 findings of rounds 2 to 5 are marked as read only, and two of the medium findings of round 10 say "Read, not run". Low, because most findings did come with an experiment (134 of 151) and the prompts are open.

**How it was checked:** Read the relevant lines in the prompts of rounds 1, 2, 5, 6, 7, 9 and 10 and searched the first prompt of the others. Counted the marks in all prompts: 134 confirmed\_by\_experiment and 17 plausible\_from\_reading, together 151 = 73 + 33 + 32 + 13. Read runde-10.md:122, 128, 139 and 145.

**Suggestion of the second opinion:** The content of the proposal is right, but keep the second half of the present sentence: "Er soll jeden Verdacht belegen, möglichst am laufenden Programm, sonst am Quellcode, und notieren, was er sonst noch ohne Ergebnis versucht hat."

</details>

<details>
<summary><b>7.</b> The only recorded simulation with seven start values ran after round 10 and fits no row of the simulation table</summary>

**Place:** docs/tests.md:753

**What happens:** The table assigns "500 bis 506, 7 von 7" to the time "vor Runde 10", and for "letzter Stand" it lists only 600 to 605 with six runs per app. The raw data hold one long simulation with seven start values, and it was recorded about eleven minutes after round 10 had ended. Either the time in the row is wrong, or a run is missing in the table. A reader cannot tell which start values were tried with the last state.

**Evidence:** daten/testlaeufe.json:2003-2010: 2026-12-26T14:42:39Z (15:42 German time), 7 tests, 1 file, 21 checks, 177.97 s, all passed. That it is the simulation is reasoned: with SEEDS set, test/half-year.test.ts makes 3 checks per start value (as in the recorded runs with 13 tests and 39 checks), and no other test file takes about 25 s per test. Round 10 ended at 14:31:01Z (daten/laufzeiten.json). daten/README.md says that the simulation results come from their own output, so the other missing runs (400 to 413, 600 to 605) are not reported here.

**Suggestion:** Look up the start values of the run of 15:42, then correct the note in line 753 or add a row for it.

**Second opinion (confirmed):** The contradiction exists. The only row with seven runs of one app says "vor Runde 10", but the only recorded run with seven tests carries the time 15:42, and round 10 ended at 15:31. The recorded time is the end of a run, so this one began at about 15:39. That it is the simulation is reasoned, but well: 3 checks and about 25 s per test, and no other test comes near that. Not proven is that the row is wrong: the output of an earlier run could have been read late, or a run is missing in the table. Only the owner's records can settle it.

**How it was checked:** Script over daten/testlaeufe.json: exactly one entry with 7 tests (2026-12-26T14:42:39Z, 21 checks, 177.97 s). End minus duration gives matching starts for the paired simulations (10:41:03.9 and 10:41:03.7, 13:19:01.9 and 13:19:06.6), so the time is the end. That gives 14:39:41Z as the start here, and the last agent of round 10 ended at 14:31:01Z. test/half-year.test.ts:303-312 makes 3 checks per start value, as in the recorded runs with 13 tests and 39 checks. In tests.json only half-year and one lockout test take more than 10 s.

</details>

## Privacy and readability

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The removed versions of the owner's Radarr and Sonarr can still be read exactly, because the report of round 10 explains what they were. | medium | confirmed as **low** |
| 2 | The start page says that only the conversation with the main session is unpublished, but the reviewed design and other papers given to the agents are missing too. | medium | confirmed |
| 3 | One half-sentence calculated from the real numbers remained in the report on the design, and it gives away roughly what share of the open titles was waiting in the queue. | low | confirmed |
| 4 | The removed detail about the owner as a person stands uncut in the prompts of two other rounds, in almost the same sentence. | low | confirmed |
| 5 | The report of round 10 points to a line of a test as holding one of the removed numbers, and nothing says whether that number was changed. | low | confirmed |
| 6 | In the report on round 1 the first item of a list is swallowed by the label in twelve places, and one heading in round 10 shows literal backticks. | low | confirmed |
| 7 | A new sentence in the readme of the raw data says something else than it means. | low | confirmed |

<details>
<summary><b>1.</b> The removed versions of the owner's Radarr and Sonarr can still be read exactly, because the report of round 10 explains what they were.</summary>

**Place:** docs/pruefberichte/runde-10.md:581 (&lt;place&gt;)

**What happens:** In all eight research prompts and in finding 4 of round 10 the two version numbers were replaced by a marker. \[Sentence about the versions of the apps of the owner removed.\] Every report page and prompts/README.md:7 say that the versions of the owner's own apps were removed. So the correction does not work, and publishing cannot be undone.

**Evidence:** \[Sentence about the versions of the apps of the owner removed.\] The markers themselves are in place: 22 of them, in prompts/recherche/01 to 08 (lines 30 and 32) and in runde-10.md. I do not repeat the numbers.

**Suggestion:** In runde-10.md:581 replace the sentence that begins with '&lt;start of the sentence&gt;' by a visible marker, for example '\[Satz mit Angaben zu den Versionen der eigenen Apps entfernt.\]'. \[Sentence about the versions of the apps of the owner removed.\]

**Second opinion (confirmed as low):** Confirmed. \[Sentence about the versions of the apps of the owner removed.\] I rate it low, not medium: the second opinion in round 10 rated the open naming of both versions in eight prompts as low, and what is left is a weaker form of that. No address, name or access is revealed. It should still be fixed before publication, because it cannot be taken back.

**How it was checked:** \[Sentence about the versions of the apps of the owner removed.\] Counted the markers: 16 in the eight research prompts, 4 in runde-10.md, 2 in prompts/runde-10/05, so 22. Searched docs, prompts, src, test and dev for other hints at the installed versions and found none.

**Suggestion of the second opinion:** The proposed marker is right but not enough. (1) Replace the whole sentence that begins with '&lt;start of the sentence&gt;', up to '&lt;end of the sentence&gt;' (2) \[Sentence about the versions of the apps of the owner removed.\] (3) The report on this round must not repeat the pointer: this finding itself names the lines and describes the relation, so shorten its place, description and evidence in the same way, in the report and in the published prompt of the second opinion.

</details>

<details>
<summary><b>2.</b> The start page says that only the conversation with the main session is unpublished, but the reviewed design and other papers given to the agents are missing too.</summary>

**Place:** README.md:11

**What happens:** The highlighted box says that everything is open here and 'Nicht veröffentlicht ist nur das Gespräch mit der Hauptsitzung'. The design of version 0.2 (entwurf-02.md), about which three agents raised 36 objections, is not in the folder. Neither are the fact lists (fakten.txt, fakten2.txt) or the lists of changes that agents received in rounds 4, 5, 8, 9 and 10 (changes.diff, aenderungen.diff). No page says so. Whoever wants to check the objections finds references such as 'Design §3.7' or 'Design lines 37-38' that lead nowhere. The word 'nur' is new since round 10 and is not true.

**Evidence:** Searched the folder for entwurf\*, fakten\* and \*.diff: only docs/pruefberichte/entwurf.md and the folder prompts/entwurf exist. docs/pruefberichte/entwurf.md cites the design by section or line at least 19 times. The prompts of rounds 4, 5, 8, 9 and 10 name the lists of changes. A search for 'nicht veröffentlicht', 'nicht enthalten' and similar words in README.md, docs, prompts/README.md and daten/README.md finds only the conversation.

**Suggestion:** In README.md:11 write for example: 'Nicht veröffentlicht sind das Gespräch mit der Hauptsitzung, weil es private Angaben enthält, und Arbeitsunterlagen der Agents wie der Entwurf von Version 0.2.' Add one sentence at the top of docs/pruefberichte/entwurf.md that the design itself is not included. Or publish the design with its section 8 marked as removed.

**Second opinion (confirmed):** The sentence 'Nicht veröffentlicht ist nur das Gespräch mit der Hauptsitzung' is untrue. The design of version 0.2, both fact lists and the lists of changes are not in the folder. The 36 objections cite the design by section or line, and a reader cannot look any of that up. docs/pruefrunden.md:14 does say that agents also received lists of changes and earlier findings, but no page says that these files or the design are missing. It stands in the most prominent box and concerns the promise of complete openness. The similar gap in round 10 was also rated medium.

**How it was checked:** Searched the folder by file name for the design, the fact lists and \*.diff: only docs/pruefberichte/entwurf.md and the folder prompts/entwurf exist. Counted 36 objections and 19 references of the form 'Design §/line(s)/section' in entwurf.md. Found the lists of changes named in the prompts of rounds 4, 5, 8, 9 and 10. Searched README.md, KONZEPT.md, docs, prompts/README.md and daten/README.md for statements about what is not included: they name only the conversation.

**Suggestion of the second opinion:** Use the first proposal: the new sentence in README.md:11 and one sentence at the top of docs/pruefberichte/entwurf.md. Add half a sentence to prompts/README.md:5, because readers meet the missing file names in the prompts. I would not publish the design afterwards: its section 8 holds the real numbers, and other sections may refer to them, so that would open a new privacy risk.

</details>

<details>
<summary><b>3.</b> One half-sentence calculated from the real numbers remained in the report on the design, and it gives away roughly what share of the open titles was waiting in the queue.</summary>

**Place:** docs/pruefberichte/entwurf.md:403 (with the comparison values in line 213)

**What happens:** The start of the sentence was removed as a detail of the real library, but its result is still there: after how many searches the app stands still, in what range, and out of how many possible searches. Line 213 gives the same result for two invented shares. By comparing them, anybody can estimate the real share of open titles in the queue. The number of possible searches comes from the same calculation. The list of places in round 10 did not contain line 403. In line 513 the result of a simulation with the real numbers was removed, so the treatment is not consistent. docs/pruefrunden.md:132 says that these numbers have been removed.

**Evidence:** Read lines 213, 403 and 513. Rebuilt the described rule in a short script (random order, standstill as soon as five queued titles are at the front, 20,000 runs each, with 120, 540 and 2000 titles). The two examples of line 213 come out about right, and the median and range in line 403 fit only a narrow band of shares, whatever the size of the library. That the half-sentence was calculated with the real numbers is reasoned from the removed beginning and from line 513, because the design is not in the folder.

**Suggestion:** In line 403 extend the marker to the end of that sentence, up to and including 'possible.'

**Second opinion (confirmed):** The calculation holds. The remaining result in line 403 fits only a narrow band of shares, almost regardless of the size of the library, and line 213 supplies two values for comparison. In line 513 the result of a simulation with the real numbers was removed, so line 403 was simply missed. That it was calculated with the real numbers is reasoned, but well supported by the removed beginning of the same sentence. The effect is very small: only a rough ratio comes out, with no size, titles or names. Round 10 counted a comparable ratio (its finding 2) as real and low.

**How it was checked:** Read entwurf.md lines 213, 403 and 513 and all other marked places in that file. Wrote my own simulation of the described rule (random order, standstill at the fifth queued title, 6,000 runs each, 120, 540 and 2,000 titles, ten shares). It reproduces both examples in line 213 (means of about 41 to 45 and 11 to 12). The median and range in line 403 fit only a few neighbouring shares. The half-sentence occurs nowhere else in docs, prompts or daten.

</details>

<details>
<summary><b>4.</b> The removed detail about the owner as a person stands uncut in the prompts of two other rounds, in almost the same sentence.</summary>

**Place:** prompts/runde-04/04-angreifen-dokumente.md:51-53 and prompts/runde-05/03-pruefen-dokumente.md:52-54, against prompts/entwurf/03-kritik-nutzen.md:45 and prompts/runde-06/04-pruefen-seite.md:87

**What happens:** Two prompts show '&lt;Angabe zur Person&gt;' where the person who runs the home server is described. Two other prompts describe the reader of the documents as a private person who runs a home server and add one characteristic, about the person's knowledge or occupation, at the same point of the sentence. A reader who compares the four places can guess the removed words. The marker therefore hides nothing and rather draws attention to the detail.

**Evidence:** Read all four places. The same characteristic also appears, in a more general form, in prompts/runde-02/03-pruefen-seite.md:39 and prompts/runde-07/03-pruefen-seite-und-texte.md:84, and in quotes from these prompts in the reports. That the removed words are the same is reasoned from the parallel sentences and not proven.

**Suggestion:** Decide one way for all places: either put the same marker into the two prompts of rounds 4 and 5 (and where their wording is quoted), or put the original words back in the two marked places, because the detail is harmless and already readable.

**Second opinion (confirmed):** The two marked places and the uncut sentences of rounds 4 and 5 run parallel, and the marked sentence of round 6 also matches wording in round 7. The marker therefore very probably hides nothing. That the removed words are the same is not proven. The uncut places describe 'the reader' or 'a normal user', which is a target group and not expressly the owner. The detail is harmless, and round 10 (finding 10) rejected removing it. So this is only an inconsistency at the lowest level: no statement in the documents becomes clearly false.

**How it was checked:** Read all six named prompts at the given lines, and runde-10.md:675-689 with the rejected finding 10. Searched all documents and prompts for the marker and for the characteristic. The marker stands in two prompts and in the two quotes of round 10. The characteristic also appears in general form in the prompts of rounds 2 and 7 and in quotes in rounds 2, 4 and 5.

**Suggestion of the second opinion:** Prefer the second proposal: put the original words back in the two prompts and in the two quotes in runde-10.md:681 and prompts/runde-10/05, if the owner agrees. That matches the rejection of finding 10 and the promise of original wording. More markers would cut general descriptions of the audience and draw even more attention to the detail. If the owner wants the detail gone, rounds 4 and 5 and their quotes need the marker too.

</details>

<details>
<summary><b>5.</b> The report of round 10 points to a line of a test as holding one of the removed numbers, and nothing says whether that number was changed.</summary>

**Place:** docs/pruefberichte/runde-10.md:520 and prompts/runde-10/05-zweitmeinung-datenschutz-und-l.md:74, against test/states.test.ts:122

**What happens:** The report says that test/states.test.ts:122 uses the same number as the removed one from the real download queue. That line still holds a queue size today. If it was not changed, the removed value can be read there. If it was changed, the published report calls an invented number a real one. A stranger cannot tell which is true and will take the number for real. The second opinion had called the change optional.

**Evidence:** Read runde-10.md:520 and 528 and the test. Line 122 is still the case 'queue\_full' with a number of downloads. No page says what became of it. I cannot tell from the folder which of the two cases applies, so this needs a look by whoever made the correction.

**Suggestion:** Make sure that the number in the test is an invented one. In both places replace the sentence 'test/states.test.ts:122 uses the same &lt;Zahl&gt;.' by the marker, and shorten ':122' in the mentions at runde-10.md:518 and 522 and in the prompt in the same way.

**Second opinion (confirmed):** Confirmed. The report says that test/states.test.ts:122 uses the same number as a removed one, and that line still holds a queue size today. Either the removed value can be read there, or the report makes an invented number look real. The folder does not show which of the two is true, and docs/pruefrunden.md:132 only says that the numbers in a report were removed. The effect is tiny: one total without any context, which the second opinion in round 10 called harmless.

**How it was checked:** Read runde-10.md:516-528, prompts/runde-10/05 lines 60-77 and test/states.test.ts:100-135. Searched src, test, dev, docs, prompts and daten for the number in the test: as a queue size it appears only in this one line. Searched the documents for a note on whether it was changed and found none.

**Suggestion of the second opinion:** Smaller and more open: make sure that the number in the test is invented (it stands twice in line 122, as the value and in the expected sentence). Then say so once, for example in docs/pruefrunden.md:132: 'Auch die Zahl in test/states.test.ts ist heute erfunden.' The original wording of the report and the prompt can then stay, and no reader takes the number for real. Removing the references in several places would only be needed if the number stayed.

</details>

<details>
<summary><b>6.</b> In the report on round 1 the first item of a list is swallowed by the label in twelve places, and one heading in round 10 shows literal backticks.</summary>

**Place:** docs/pruefberichte/runde-01.md:41, 62, 79, 99, 116, 135, 148, 162, 175, 189, 202, 216; docs/pruefberichte/runde-06.md:670; docs/pruefberichte/runde-10.md:133

**What happens:** The lines read '**Was passiert:** - Main case: ...'. On GitHub the dash appears as text in the middle of the line, and the list only begins with the second item. In line 41 and 79 the sub-points of the first item then stand on the same level as the later main points, so it is no longer visible that they belong to the main case. In runde-10.md:133 the title inside &lt;summary&gt; contains backticks. Markdown is not applied there, so the reader sees them as characters.

**Evidence:** Converted all 98 Markdown files with Bun's GitHub-style renderer and searched the result. For runde-01.md:41 it gives '&lt;p&gt;&lt;strong&gt;Was passiert:&lt;/strong&gt; - Main case: ...&lt;/p&gt;&lt;ul&gt;&lt;li&gt;The input check ...', with 'Same effect, too many connections' as a sibling of the sub-points. For runde-10.md:133 it gives '&lt;summary&gt;... every `uses: ./...` in the project&lt;/summary&gt;'. It is the only summary with backticks. Not viewed on GitHub itself.

**Suggestion:** Put a blank line after the label and begin the first item on its own line. In runde-10.md:133 use &lt;code&gt;uses: ./...&lt;/code&gt; or leave the backticks out.

**Second opinion (confirmed):** Confirmed. In all twelve places in runde-01.md and in runde-06.md:670 the first item ends up as running text with a dash in it, and the list starts only with the second item. In runde-01.md:41 and 79 the sub-points of the first item then stand on the same level as the later main points, so the structure is lost. In runde-10.md:133 the backticks stand inside raw HTML and remain visible. The text stays readable, so low. Round 10 treated the literal asterisks in the report on round 6 in the same way.

**How it was checked:** Rendered runde-01.md:41-49 and 79-90, runde-06.md:670-672 and runde-10.md:132-136 with Bun's Markdown renderer (Bun 1.4.5) and read the HTML. Searched docs, prompts and the main documents for the pattern: exactly these 13 places. Searched all &lt;summary&gt; lines for backticks, asterisks and backslashes: only runde-10.md:133. Not viewed on GitHub itself.

</details>

<details>
<summary><b>7.</b> A new sentence in the readme of the raw data says something else than it means.</summary>

**Place:** daten/README.md:5

**What happens:** 'Andere Quellen haben nur wenige Angaben:' is read in German as 'other sources contain only a few details'. What is meant is that only a few of the figures come from other sources, and the list below names them. Whoever reads the sentence as it stands does not understand the list that follows.

**Evidence:** Read daten/README.md:5-10. The list names figures (lines of code, checks by hand, packages, research) and where each comes from, so the intended meaning is the second one.

**Suggestion:** Write: 'Nur wenige Angaben stammen aus anderen Quellen:'

**Second opinion (confirmed):** The sentence is grammatically ambiguous. The intended meaning is possible, but the usual reading takes 'Andere Quellen' as the subject, and then it says that other sources contain little. That is more than a matter of taste, because the first reading is the wrong one. The finding exaggerates the effect, though: the sentence before it and the list, which names a figure and its source in each item, quickly make clear what is meant. Nothing false is claimed, so this is at the very bottom of low.

**How it was checked:** Read daten/README.md:1-20 and compared the sentence with the four items of the list. Searched docs, prompts and daten for the same wording: it appears only here.

</details>

## What was checked, even without a finding

<details>
<summary>Core</summary>

- Kern 1 is corrected. Full size directly on the store, as in the report: after 16 rounds with new numbers each time, 200,000 known files, 3 MB on disk, about 0.13 s per round, and the 25 lost files are still in the list.
- Kern 1, with the limit set to 2000 in a copy and the stand-in Radarr: 40 checks over ten days, each with 200 other movies. The loss stayed at 25 and the list stopped at 2000. A loss of 30 that stayed open for ten days stayed at 30, went to 0 when the files came back and was counted again afterwards. The second reviewer's case (21 lost, 30 others absent for one check and then really missing) still gives 51. Confirming only 21 is then refused, and confirming the right number works.
- Kern 1, reasoned from library.ts: one check accepts at most 200,000 items, so what is there now and what is missing now always fit into the limit. Only older numbers are cut off.
- Kern 2 is corrected. The two cases with a late answer are covered by the new tests. I also ran the late failure with 100 entries loaded: the page looked 14 times in 300 ms before and 15 times after, with 50 rows.
- Kern 3 is corrected. Also tried without a finding: the new start fails, it hangs while another app is opened, and it hangs while the tab is hidden.
- Kern 4 is corrected, also under 'Verlauf', which has no test of its own: the focus stayed on the second of two links with the same name.
- No entry in dev/prove-tests.ts is outdated (392 on Windows). I ran the twelve new and changed entries one by one, and each mistake was noticed.
- Slow computer: I ran the new page tests while the process was stopped again and again for up to about 45, 120 and 225 ms, three times each, and all passed. Four of the built-in mistakes were noticed in every run at two of these levels as well. I found no decision in the new tests that depends on a few milliseconds.
- Both checksums in action.yml are identical to the lines for bun-linux-x64.zip and bun-windows-x64.zip in the public SHASUMS256.txt of release bun-v1.4.5.
- The rest of the Bun step, tried in Git Bash on Windows: a wrong checksum ends it with exit code 1, `cd` into a Windows path works, and a path entry with mixed slashes is found by the next Bash. The temporary folder is only emptied at the beginning and end of a job, according to GitHub's documentation.
- The comment for zizmor stands exactly where the documentation of version 1.33.1 shows it (`run: | # zizmor: ignore[rule] reason`), and it is needed, because github-env reports every such line in a composite action. .github/zizmor.yml is found automatically, and `rules.self-repository.disable` is valid for that version. I also read adhoc\_packages.rs in full and searched four other audits for places that concern the new step, and found nothing.
- The other CI/CD findings: number 1 (the sudo line) was read only. Number 5: run\_id is unique for each run in a repository, and the random numbers of the simulation work with values of that size. Number 6: outside of pull requests every run has a group of its own. Numbers 4, 7 and 8: docs/ci.md now says what the reviewers asked for. Number 3 is corrected apart from my finding 1.
- docs/ci.md and SECURITY.md otherwise match the workflows, including the statement about checksums for Gitleaks, Actionlint and zizmor and the reference to 'Bekannte Grenzen'. The link check only complained about files that I had added myself.
- Not possible here: running the workflows, actionlint, ShellCheck or zizmor, running anything under Linux, and the type check, because nothing was to be installed or downloaded. What I say about these tools comes from their public source and documentation. I did not check again whether the commits of the foreign actions belong to the versions named next to them.
- My temporary files are still in my folder: tmp-check/ and test/tmp-own.test.ts. A command of mine that contained a deletion with a wildcard was blocked by a safety check and was not run. I then worked without deleting anything.

</details>

<details>
<summary>Figures</summary>

- Section "Zahlen" of round 10: findings 1, 2, 3, 4, 6, 7, 9, 10 and 11 are corrected, and the new wording fits the reports, prompts, data and code (finding 3 with the limit in my finding 3). Finding 5 is corrected except for round 10 (my finding 1), finding 8 except for two remains (my finding 5), finding 12 except for part (c) (my finding 4).
- Section "Datenschutz und Lesbarkeit", findings about statements: 1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13 and 14 are corrected. The passages named there in entwurf.md, runde-03.md, runde-06.md, the research prompt I opened and prompts/runde-03/04 now carry visible markers with a fitting label, and all reports name the extended list of what was removed. I found no private detail left in the passages I read, but I did not search the whole repository for private details.
- German summaries for round 10 in docs/pruefrunden.md: all seven medium findings are there and described correctly. "Wie es heute ist" matches .github/workflows/pruefung.yml (line rewritten with tee), .github/zizmor.yml (rule switched off with a reason), .github/actions/bun/action.yml (fixed version and checksum for Linux and Windows), README.md and entwurf.md. Exception: the row about what agents were given, see my finding 1. The two rejected findings are quoted correctly.
- Key message of round 4, in docs/pruefrunden.md and docs/sicherheitspruefung.md: fits runde-04.md:34-50. In src/worker/connections.ts:88-91 the stored key now counts only as a whole, for keys longer than 40 characters their first 40.
- Recalculated with my own script and found right: main session 9:27 h with 2:48 h thinking (16 sections add up exactly), 72 agents 18:24 h with 7:45 h, together 27:51 h and 10:33 h, 18:23 h by the clock, 11:13 h without breaks, answers, tool calls and tokens, sums, thinking time and duration of all 12 passes, all 72 rows in docs/entwicklung.md and in prompts/README.md, levels 20 + 616 + 304 = 940 answers.
- Findings: 261 in total, 12/73/33/32/13/26/18/10/6/38 per round, 2 high, 48 medium, 200 low, 11 rejected, 250 justified including the two that were never checked a second time. The table of the German summaries has 50 rows as stated. 61 review agents plus 8 for research and 3 for the design make 72, and there are 72 prompt files.
- Tests: 451, of which 449 passed and 2 skipped, numbers of tests and checks of all 24 files, 204 recorded runs with 12.890 tests and 66 with failures, all 35 rows of the full runs. Fehlerprobe: 392 entries on the page and in the data, 394 in dev/prove-tests.ts, the two missing ones are those named on the page. 8.277 lines of program (without one svg and one json file) and 8.356 lines of tests.
- Research and design: 85 confirmed, 53 incomplete, 8 wrong (146) and 36 objections, counted in the reports. Huntarr table: 16 done, 2 partly, 2 with Docker.
- Pictures: bar lengths and texts of zeitstrahl, denkzeit and testwachstum (27 bars, repeats merged as the caption says) fit the data, those of befunde and tests I compared by their figures. The dark versions are identical to the light ones except for colours. Two sections of the main session of 6 and 3 seconds are not drawn in the timeline, which is invisible at that scale.
- No outdated figures of the state before round 10 remain in the pages, the source or the pictures. dev/check-docs.ts: 421 links in 98 documents, none leads nowhere.
- Tests run: plan and library (66 passed), states (26 passed), and these three together. My temporary files are removed.
- Supported only in part: "seitdem stimmen alle überein" for the 1470 cases (docs/tests.md). No repeat of exactly these cases is recorded, but the second opinion in runde-10.md compared 32,832 combinations with today's code and found no deviation.
- Could not be checked, because nothing in the repository proves it: 992 answered requests before the correction of the console, the four weak tests named in docs/fehlerprobe.md, the reason given for the red run, the checks by hand, most of the long simulations, the split 1:15 h and 1:30 h, and whether source, tests and Fehlerprobe belong to exactly the same state.
- Not checked: the sign-in (as instructed), the CI/CD beyond the four statements named above, the findings of section "Kern", whether GitHub shows the pages correctly, the whole test suite and the whole Fehlerprobe. No website was opened.

</details>

<details>
<summary>Privacy and readability</summary>

- Privacy, searched with my own script in all text files: no user name, user folder, machine name, session number, UUID, e-mail address, scratch path or device brand of the owner. All IP addresses are private, documentation or special ranges. Drive paths occur only as invented samples in two tests.
- The key-like strings I saw belong to the demo, which invents them at every start.
- Markers: for every marker I searched all other files for the same neighbouring words without a marker. No uncut copy of a removed passage was found. The leaks in findings 1, 3, 4 and 5 come from other sentences.
- docs/pruefberichte/runde-03.md:710: one of the three removed averages (size of a movie with a file) can still be calculated from the limit and the number of movies beside it. Round 10 had judged that this value may stay. The share of movies with a file can no longer be calculated from it, so I do not report it.
- docs/pruefberichte/entwurf.md: that both queues are above the default limit, that the owner's apps have no recycle bin, and on which day the open movies had last been searched can still be read or concluded. Round 10 called the recycle bin harmless. I agree and only name it here.
- docs/pruefberichte/runde-02.md, runde-03.md and runde-06.md: read all removed sentences with their surroundings. Nothing beside them gives a number of the real library. The labels for the computer are now right.
- Details of the computer that remain (Windows version, amount of memory in one measurement, number of leftover demo folders) are harmless and were already discussed in round 10.
- Real titles: searched for database ids and about 30 well-known titles, no hit. The titles in the sample data and in the picture look invented. Not provable for every single title.
- docs/bilder/oberflaeche.jpg viewed: only the demo, and no readable text or metadata beyond the normal header. The texts of all SVG files were read. The timeline now says 'Pause'.
- daten/\*.json: only times, counts, titles of findings and names of tests. No paths, no session numbers.
- Rendering: tables, details and summary tags, code fences, blank lines around HTML, literal entities or backslashes and visible double stars checked in all 98 Markdown files. The five subheadings of round 6 are bold now. Apart from finding 6 nothing is broken.
- 'bun dev/check-docs.ts': 421 links in 98 documents, none leads nowhere.
- First commands: 'bun run demo' works in the untouched copy without 'bun install' (Bun 1.4.5). It printed the address and a setup code, and the page answered after about 2 seconds. 'bun run start' also starts, with its data folders set inside my copy. With a very long path for temporary files the start fails with ENAMETOOLONG, which the report of round 6 already mentions. An older Bun was not tried.
- Texts read completely: README.md, ANLEITUNG.md, KONZEPT.md, SECURITY.md, docs/ci.md, docs/sicherheitspruefung.md, docs/pruefrunden.md, daten/README.md. In docs/tests.md, docs/fehlerprobe.md, docs/entwicklung.md, prompts/README.md and SICHERHEITSKONZEPT.md I read the running text in larger parts. Apart from findings 2 and 7 the new sentences are correct German and understandable for somebody who knows Radarr and Sonarr.
- Not checked: the real display on GitHub, including the Mermaid diagram, and the long research report and long second-opinion prompts, which I searched by script and read only in part. The figures themselves and the sign-in were left out. No tests were run.
- My temporary files and folders in the copy have been removed, and both programs I started have ended.

</details>
