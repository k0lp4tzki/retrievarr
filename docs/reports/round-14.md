# Round 14: the English version

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions: texts, program and checks, figures and privacy.

|  |  |
|---|---|
| Start | Dec 26, 21:38 (CET) |
| Duration | 21 min |
| Findings | 19, of which 19 were justified |
| Agents | 6, 0:40 h in total |
| Reasoning | level high, 0:06 h of pure thinking time |
| Tool calls | 173 |
| Prompts | [prompts/round-14](../../prompts/round-14/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## English texts

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The security review says the reported file race is fixed and "what is checked is also what is read", but the permission check still goes by file name. | medium | confirmed as **low** |
| 2 | Two rows in the table of complete test runs are the jobs of the first GitHub run, but the page shows them as runs during the development. | low | confirmed |
| 3 | The development page says the reasoning-level records overlap "at one point", but they now overlap at a second one, and the logo and translation are assigned to the wrong period. | low | confirmed |
| 4 | The start page promises every hour of work and every prompt, but one more helper agent is left out of all figures, and only the prompts page admits it. | low | confirmed |
| 5 | In the findings of round 7, "The same thing happened again after 64 KB of log" seems to refer to vanished files, but means the halted console window from round 6. | low | confirmed |
| 6 | The single prompt pages do not say that they quote German texts and old file names; only the overview of the prompts and the reports do. | low | confirmed |

<details>
<summary><b>1.</b> The security review says the reported file race is fixed and "what is checked is also what is read", but the permission check still goes by file name.</summary>

**Place:** docs/security-review.md:32 (section "What CodeQL found", first row); same claim in the comment at src/worker/vault.ts:48

**What happens:** The page states: "Fixed. The file is opened once, and what is checked is also what is read." That is true only for the question whether it is a file (fstatSync on the open file). Whether other users can read it is judged by privateFile(file), which calls statSync and chmodSync with the path. If the file is exchanged between opening and this check, the permissions of the new file are judged while the secret of the old one is used. The practical risk is as small as the page says, because someone must already be able to write in the private folder. But the statement about a security fix is not true as written.

**Evidence:** Read src/worker/vault.ts (Vault.open) and src/shared/guard.ts (privateFile, closeToOthers, system.rights = statSync(path)). Then ran a small script in my copy. It replaced system.me and system.rights with stand-ins and exchanged master.key at the moment the permissions were asked for. Output: "rights of the name: 600"; "secret used is the first file (mode 644): true"; "secret used is the second file (mode 600): false". So a file simulated as open to others was accepted. Permissions were simulated on Windows, not tried on Linux.

**Suggestion:** Either check and close the permissions through the open file (fstatSync and fchmodSync on the descriptor), or limit the sentence and the code comment: whether it is a file is checked on the opened file, its permissions still by name.

**Second opinion (confirmed as low):** The statement holds for only one of the two checks. Whether it is a file is asked of the open file (fstatSync(opened)). Whether others can read it is judged by privateFile(file) through statSync and chmodSync on the path. If the file is exchanged in between, the rights of the new file are judged and the content of the old one is used. So "what is checked is also what is read" (docs/security-review.md:32) and the comment "What is judged is also what is read, even if someone exchanges the file in between" (src/worker/vault.ts) are too strong. I lower it to low. The type check and the reading are really repaired, and the page itself says that only someone who can already write in the private folder could use the hole. Such a person could also simply put another key file there.

**Suggestion of the second opinion:** Smallest correct step before the upload: limit both sentences. Page: "Fixed. The file is opened once, and whether it is a file is checked on what is then read. Its permissions are still checked by name." Adjust the comment in vault.ts the same way. Checking the rights through the open file (fstatSync, fchmodSync) is the cleaner solution, but privateFile and the stand-ins in the tests work with paths, so it needs changes and a test there.

</details>

<details>
<summary><b>2.</b> Two rows in the table of complete test runs are the jobs of the first GitHub run, but the page shows them as runs during the development.</summary>

**Place:** docs/tests.md, section "The way there", table "All 51 complete runs", the two rows "Dec 26, 21:20"; records/test-runs.json, four entries with time 2026-12-26T20:20:31.813Z; records/README.md, row test-runs.json

**What happens:** The page says that the tests ran during the development and that these runs were recorded. The row with 16,205 checks in 41 s cannot come from the Windows computer used for all other rows. It and its neighbour with 108 s come from GitHub, and nothing says so. A reader may take 41 s for a sudden speed-up. The time also seems to be when the log was read, not when the tests ran. The total of 240 runs includes the GitHub jobs too.

**Evidence:** records/test-runs.json has four entries with exactly the same millisecond: 453 tests with 453 passed and 0 skipped (16,205 checks, 40.87 s), twice 4 tests with 12 checks, and 453 tests with 451 passed and 2 skipped (108.04 s). That matches the GitHub jobs Linux, two simulations and Windows in docs/ci.md. On Windows two tests are always skipped (test/start.test.ts:169 and 410, skipIf(isWindows)), so 0 skipped is impossible there. That the time is the moment of reading is reasoned from the identical timestamps. I did not open the run on GitHub.

**Suggestion:** Mark the two rows as "first run on GitHub, Linux" and "Windows" with the real time of that run, or leave the four entries out of the list and the totals. Say in records/README.md that they come from the GitHub log.

**Second opinion (confirmed):** The two rows "Dec 26, 21:20" are the Linux and the Windows job of the first run on GitHub. Neither docs/tests.md nor records/README.md says so at this place. The text calls them runs "during the development", and records/README.md names the GitHub logs as a source only for other results. The four entries are also part of the 240 runs and 20,620 tests. The 41 s stand without explanation between 153 s and 108 s from other computers. One point of the evidence is weaker than it sounds: identical timestamps are normal in this file, because the time belongs to the recorded output of a command. The assignment to GitHub does not depend on it.

**Suggestion of the second opinion:** Keep the rows and mark them, for example "first run on GitHub, Linux" and "first run on GitHub, Windows". Add half a sentence above the table that the time is when the output was recorded and that four of the 240 runs come from GitHub. Add the same to the row test-runs.json in records/README.md. Nothing has to be removed from the totals then.

</details>

<details>
<summary><b>3.</b> The development page says the reasoning-level records overlap "at one point", but they now overlap at a second one, and the logo and translation are assigned to the wrong period.</summary>

**Place:** docs/development.md, section "Model and reasoning level": table row "Dec 26, 21:26 to Dec 26, 21:36" and the paragraph after it

**What happens:** The page explains one overlap, the first four agents of round 6. There is a second: seven agents (the logo verdict and all six for the translation) already ran with `high` from 21:23, while the main session is listed with `xhigh` until 21:26. The table also places "Translation into English, logo" only from 21:26, although the four logo drafts started at 21:19 and the translation at 21:23. The sentence was true in the German version and became wrong with the new agents.

**Evidence:** records/runtimes.json: main session level xhigh until 2026-12-26T20:26:54Z, high from 20:26:59Z. Agents with level high start at 20:23:30, 20:23:31 (two), 20:23:54, 20:24:55, 20:25:09 and 20:26:38. The four logo drafts (xhigh) start at 20:19:14 and 20:19:15. Times are UTC, the page shows one hour more.

**Suggestion:** Write "At two points the records overlap" and name the second one. Add the logo and the start of the translation to the row of the period before.

**Second opinion (confirmed):** "At one point the records overlap" is no longer true. Seven agents already ran with `high` while the main session is recorded with `xhigh` until 21:26:54: the verdict on the logo and all six for the translation. The table also names translation and logo only from 21:26, although the logo drafts started at 21:19 and the translation at 21:23. The last translation agent started at 21:26:38, before the listed period begins.

**Suggestion of the second opinion:** "At two points the records overlap: ..." and add: "The verdict on the logo and the six agents for the translation already ran with `high` from 21:23, while the main session still reports `xhigh` until 21:26." In the table, add "logo, start of the translation" to the `xhigh` row and write "Rest of the translation into English" or similar in the last row.

</details>

<details>
<summary><b>4.</b> The start page promises every hour of work and every prompt, but one more helper agent is left out of all figures, and only the prompts page admits it.</summary>

**Place:** README.md:11 ("every hour of work and every prompt for the 99 agents" and the list of what is not published); docs/development.md:5 and section "How it was measured"; the admission is only in prompts/README.md:5

**What happens:** prompts/README.md says that one helper "is left out of all lists and figures". So there was a further agent whose runtime, tokens and prompt are missing. The start page lists what is not published and does not name it. The development page gives totals for "99 other agents" and does not mention it either. Someone who reads only those two pages gets a statement that is too strong.

**Evidence:** Read the three pages. A search for "helper" in README.md, docs/\*.md and records/README.md finds nothing about it. records/runtimes.json has exactly 99 agents.

**Suggestion:** Add half a sentence to the "Not published are" sentence in README.md and to "How it was measured" in docs/development.md, for example: "One helper that only looked up GitHub help pages is not counted."

**Second opinion (confirmed):** prompts/README.md:5 says that one helper is left out of all lists and figures. The start page promises "every hour of work" and lists what is not published without naming it. docs/development.md gives totals and "99 other agents" and, under "How it was measured", says nothing about the omission. The wording "every prompt for the 99 agents" is literally true, and the omission is disclosed on one page, so nothing is hidden. But "every hour of work" and the totals are incomplete without a hint where they stand.

**Suggestion of the second opinion:** One sentence under "How it was measured" in docs/development.md: "One helper that only looked up help pages of GitHub is not included in any figure." On the start page, a short addition to the sentence "Not published are" is enough.

</details>

<details>
<summary><b>5.</b> In the findings of round 7, "The same thing happened again after 64 KB of log" seems to refer to vanished files, but means the halted console window from round 6.</summary>

**Place:** docs/review-rounds.md, section "What was found", "Round 7", second row

**What happens:** The row directly above is about vanished files that were searched for six hours. "The same thing" therefore reads as if files vanished again. What is meant is the last row of round 6: selected text in the Windows console halted the program. Nobody can understand the finding without opening the report. The German page has the same flaw.

**Evidence:** docs/reports/round-07.md, finding 1 of its second area: "Text marked in the Windows console still stops the worker once 64 KB of log have piled up, and then the emergency stop does not get through".

**Suggestion:** Name the matter: "Selected text in the Windows console still halted the program once 64 KB of log had piled up, and the emergency stop did not get through."

**Second opinion (confirmed):** In the table of round 7, "The same thing happened again after 64 KB of log" stands directly below the row about vanished files, under its own heading. Read normally, it refers to that row. What is meant is the last row of round 6, the selected text in the Windows console. The right column does not clear it up either.

**Suggestion of the second opinion:** The proposed text says "halted the program", which is not exact. According to the report, only the worker stood still, while the web process still answered /health. Better: "On Windows, selected text in the console window still halted the worker once 64 KB of log had piled up, and the emergency stop did not get through."

</details>

<details>
<summary><b>6.</b> The single prompt pages do not say that they quote German texts and old file names; only the overview of the prompts and the reports do.</summary>

**Place:** prompts/\*/\*.md (all 99 pages), for example prompts/round-02/04-review-documents.md:26

**What happens:** Your brief says that each page of prompts and reports carries this note. That is true for all 15 reports, but for none of the 99 prompt pages. docs/development.md links directly to these pages ("A click on the name opens the complete prompt"), so a reader lands on names such as KONZEPT.md, which no longer exist, without an explanation.

**Evidence:** Searched all files for the sentence of the note ("until December 26, 2026"): found in every docs/reports/\*.md, in none of the 99 files prompts/\*/\*.md. 82 of the 99 contain at least one old German file or folder name from a list I searched for.

**Suggestion:** Put one line above "## Prompt" on each page, with the same link to docs/development.md#old-file-names that the reports have.

**Second opinion (confirmed):** None of the 99 prompt pages explains the German texts and old file names, while the reports do. docs/development.md links directly to the single pages, so readers can arrive there without having seen the overview. The effect is small: every page links to the overview at the top, which has the note, and no published text claims that the note is on every page. That statement is only in the task for the reviewers.

**Suggestion of the second opinion:** One short line above "## Prompt": "The original words. Until December 26, 2026, the documents were in German, see \[old file names\](../../docs/development.md#old-file-names)." It is only needed on pages written before the translation. If the pages are generated, add it there.

</details>

## Program and checks

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | "What is checked is also what is read" is not true for the permissions of the secret file: they are still checked and changed by name, and the description of the hole is not exact. | medium | confirmed |
| 2 | The sharpened test about slow titles can still pass with the mistake built in, if the computer becomes less busy between the two measurements. | low | confirmed |
| 3 | No test and no built-in mistake protects the correction for CodeQL: reading by name again, and waiting at a pipe, both go unnoticed. | low | confirmed |
| 4 | The comment "Linux opens a folder like a file, Windows does not" is wrong for the Bun version in use. | low | confirmed |

<details>
<summary><b>1.</b> "What is checked is also what is read" is not true for the permissions of the secret file: they are still checked and changed by name, and the description of the hole is not exact.</summary>

**Place:** docs/security-review.md line 32; src/worker/vault.ts lines 46-51; src/shared/guard.ts lines 11-16, 30-38 and 59-63

**What happens:** Only the question "is it an ordinary file?" and the reading use the handle. privateFile(file) still does statSync, chmodSync and statSync by path. If the file is exchanged between the opening and privateFile, the rights of the new file are judged, but the old one is read. The race that CodeQL named is therefore smaller, not gone. CodeQL should stay silent about it, because its query does not count chmod as a use and does not connect the two files. A green result would not prove the statement.

Two more details in the same table row are not exact:
(a) "only someone who can already write in the private folder" assumes that the folder is checked. privateDir is only called when the secret is newly created. With an existing file named in RETRIEVARR\_SECRET\_FILE, the folder is neither checked nor closed.
(b) "Twice ... first checked and then opened by its name" fits only one of the two reports. By the query, the other pair in the old code is existsSync followed by writeFileSync with the flag 'wx'. That call refuses an existing file, so an exchange there could only make the start fail.

The practical danger is small: whoever can exchange the file can also put a key of their own there before the start. The defect is the statement.

**Evidence:** Ran a script on Windows with simulated rights (system.me = 1000) that exchanges the file inside the first call of system.rights. Result: only the new file was judged (0600), and the key in use came from the old file, which was never judged. Second script: an existing key file in a folder reported as 0777 was opened without complaint, and system.rights was asked only about the file. Searching src for privateDir and requireOwnFolder shows no other check of this folder. Read FileSystemRace.ql on raw.githubusercontent.com: chmod is not in its list of uses, and exists followed by a read is excluded, which leaves exactly the two pairs described for the old code. CodeQL itself was not run, so its silence is reasoned.

**Suggestion:** Either judge and change the rights through the handle as well (fstatSync and fchmodSync on `opened`, with matching functions in `system`), or correct the sentence and the comment in vault.ts, for example: "The file is opened once; its kind and its content come from that handle. Its permissions are still checked by name." Also say that the folder is only checked when the program creates the secret, and that one of the two reports concerned the creation, which already refused an existing file.

**Second opinion (confirmed):** The literal sentence in docs/security-review.md line 32 and the comment in vault.ts line 46 are disproved in the very situation they name. Kind and content come from the handle, but privateFile(file) in line 50 asks for and changes the rights by name. In my run the rights of the new file were judged and the content of the old, never judged file was used.

The race that CodeQL reported (stat, then read) is really fixed. Only the check of the rights is left. The practical danger is close to nothing: whoever can exchange the file could just as well put a key of their own there. So this is a wrong security statement, not a usable hole.

Both details are also right, but each alone would be low. (a) Vault.open checks the folder only when it creates the secret. (b) One of the two reports must concern existsSync followed by writeFileSync with 'wx', which refuses an existing file, so "opened by its name" and "exchanged" do not fit it.

**Suggestion of the second opinion:** Correcting the text is enough. Table: "Fixed. The file is opened once, and its kind and content come from that one opening. Its permissions are still checked by name. One of the two reports concerned creating the file, which already refused an existing one. The hole was small: only someone who can write in the folder of the secret could have used it, and they could also put a secret of their own there." Change the comment in vault.ts line 46 in the same way. If the statement is to stay as it is, let system.rights and system.close also accept the handle (fstatSync, fchmodSync) and pass `opened` to privateFile. The tests that simulate rights by path then have to be adapted.

</details>

<details>
<summary><b>2.</b> The sharpened test about slow titles can still pass with the mistake built in, if the computer becomes less busy between the two measurements.</summary>

**Place:** test/robust.test.ts, "may have titles that take very long to compare as in a dictionary" (`dictionary / 2`)

**What happens:** The slow way is measured once, before the two commands. With the mistake built in, a command takes about as long as this measurement (ratio 1.03 to 1.07), so a limit of one half leaves only a factor of 2. If other work ends after the first measurement, the command runs two to three times as fast and stays below the limit. That happens easily when tests run in parallel, and the mutation tests themselves run several at once. In the other direction there is far more room than needed: the correct program reached at most 0.021.

The test has also become expensive. The slow way alone took 10 to 13 seconds here and 34 seconds under heavy load. The limit of 60 seconds per test is the only realistic way for the correct program to fail on a very slow or very busy computer (reasoned, not reached here).

**Evidence:** Without added load: correct program 13,135 ms against 206 and 133 ms (second run 13,419 against 224 and 93). Mistake in plan.ts: 10,594 against 11,296 ms. Mistake in handlers.ts: 10,429 against 10,709 ms. `bun dev/prove-tests.ts 'titles made for that'`: 2 of 2 noticed. With the mistake in handlers.ts and 12 busy processes that ended after 15 seconds: 15,887 against 5,721 ms, ratio 0.36. With 16 busy processes that ended after 24 seconds, the unchanged test file reported "1 pass, 0 fail" although the mistake was built in. Correct program with 16 busy processes: 34,056 against 728 and 93 ms.

**Suggestion:** Use a clearly smaller limit, such as `dictionary / 10`. That leaves about a factor of 5 to the correct program and would have caught the 0.36. In addition, the slow way could be measured before and after, using the smaller value. Fewer titles (for example 3,000) would shorten the test and keep it away from the 60 seconds.

**Second opinion (confirmed):** With the mistake built in, the test can pass if the load ends after the first measurement. I reproduced it. It needs heavy load that stops at a bad moment: in six other runs with load that ended at a fixed time the mistake was still noticed, with ratios from 0.51 to 0.88. Without load it is noticed clearly (0.97). The correct part of the program never exceeded 0.019, so the limit can be much stricter.

The remark about the cost is overstated for a computer that is not busy: the whole test took 3.6 seconds here, not 10 to 13. The 60 seconds are therefore a distant concern.

**Suggestion of the second opinion:** Only change the limit to `dictionary / 10`. That would have caught my 0.277 and the reported 0.36, and still leaves about a factor of 5 to the correct program. A second measurement of the slow way is not needed and would nearly double the duration. Fewer titles are optional.

</details>

<details>
<summary><b>3.</b> No test and no built-in mistake protects the correction for CodeQL: reading by name again, and waiting at a pipe, both go unnoticed.</summary>

**Place:** src/worker/vault.ts lines 15 and 51; dev/prove-tests.ts lines 135, 178 and 179; test/secrets.test.ts lines 318-330

**What happens:** The new behavior is that the content comes from the opened handle and that a pipe does not make the start wait. In prove-tests.ts only the search texts of three existing entries were adapted, and no entry was added. The project's own pull request template asks for a test and a built-in mistake for new behavior.

**Evidence:** In a copy I replaced `readFileSync(opened, 'utf8')` with `readFileSync(file, 'utf8')` and removed O\_NONBLOCK. test/secrets.test.ts and test/start.test.ts: 44 pass, 2 skip, 0 fail. This ran on Windows, where O\_NONBLOCK does not exist, so the pipe part is only confirmed by the absence of any test with a pipe in secrets.test.ts and start.test.ts.

**Suggestion:** Add a test that exchanges the file through `system.rights` while it is being judged and expects that the judged file is the one read, plus a matching entry in dev/prove-tests.ts. On Linux, add a test with a named pipe.

**Second opinion (confirmed):** Both parts of the correction can be taken back without any test noticing. dev/prove-tests.ts has no entry for reading through the handle or for opening without waiting, and no test uses a named pipe. The project's own pull request template asks for a test and a built-in mistake for new behavior. The practical importance is small, because the hole itself was small.

**Suggestion of the second opinion:** The proposed test works, also on Windows: exchange the file by renaming inside system.rights and expect that the content of the file opened first is used. It must not claim that the judged file is the one read, because that is false as long as finding 1 is only corrected in the text. Add an entry to dev/prove-tests.ts that turns `readFileSync(opened, 'utf8')` into `readFileSync(file, 'utf8')`. For the pipe, add a test that is skipped on Windows, and put its built-in mistake into NOT\_ON\_WINDOWS, otherwise it would be reported as missed there.

</details>

<details>
<summary><b>4.</b> The comment "Linux opens a folder like a file, Windows does not" is wrong for the Bun version in use.</summary>

**Place:** src/worker/vault.ts lines 19-20

**What happens:** Bun 1.4.5 opens a folder on Windows as well. The folder is then recognized by fstatSync, not by the EISDIR branch that the comment explains. The behavior is right (the message "must name a file" appears), only the reason given is not.

**Evidence:** `openSync('src', 'r')` and `openSync('src', constants.O_RDONLY)` on Windows with Bun 1.4.5 both returned a handle, and `fstatSync(...).isDirectory()` was true, also with an absolute path and with a trailing slash. With an output added to the EISDIR branch, that branch did not run for a folder. The built-in mistake "a folder is taken for the secret", which only changes the fstatSync line, is noticed on Windows, which confirms the same.

**Suggestion:** Correct the comment, for example: "Some systems and versions refuse to open a folder at all." Or remove the branch if it is not needed on any supported system.

**Second opinion (confirmed):** With Bun 1.4.5, the version the project uses, Windows opens a folder for reading just like Linux. The comment is wrong, and the EISDIR branch it explains is not reached for a folder. The behavior is right, because fstatSync recognizes the folder and the same message appears.

**Suggestion of the second opinion:** Remove the comment together with the EISDIR line. fstatSync(...).isFile() covers the case on Windows as tested, and on Linux according to the comment itself. If the branch is to stay as a precaution, write: "Some systems refuse to open a folder at all."

</details>

## Figures

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | New sentences allowed a conclusion about a private detail. | medium | confirmed |
| 2 | Several pages say in the present tense that all tests pass on Linux, but the only run shown there tested an older state, and code with a Linux-specific path was changed afterwards. | medium | confirmed as **low** |
| 3 | The security review says of the CodeQL fix that 'what is checked is also what is read', but the permissions are still checked by file name. | medium | confirmed |
| 4 | The table of old file names does not say that README.md in the earlier rounds means today's GUIDE.md. | medium | confirmed as **low** |
| 5 | The table of old file names leaves out renamed prompts, reports and data files that the reports mention often. | low | confirmed |
| 6 | The page says the records of the reasoning level overlap at one point, but it happens a second time with seven agents. | low | confirmed |
| 7 | README.md and docs/development.md speak of 99 agents and complete openness without saying that one more helper was left out. | low | confirmed |
| 8 | The seeds of the simulation on GitHub are called 'chosen at random', but they are calculated from the number of the run. | low | confirmed |
| 9 | In the raw data, the 12 findings of round 1 have a severity after a second opinion that never took place. | low | confirmed |

<details>
<summary><b>1.</b> New sentences allowed a conclusion about a private detail.</summary>

**Place:** two pages

**What happens:** Removed here, because the text would repeat what the finding is about.

**Suggestion:** Remove the sentences.

**Second opinion (confirmed):** Confirmed by the second reviewer.

</details>

<details>
<summary><b>2.</b> Several pages say in the present tense that all tests pass on Linux, but the only run shown there tested an older state, and code with a Linux-specific path was changed afterwards.</summary>

**Place:** README.md:35; GUIDE.md:109; SECURITY-CONCEPT.md:158; docs/security-review.md:90

**What happens:** The run on GitHub belongs to the first upload. Since then src/worker/vault.ts was rewritten and now contains branches that only matter on Linux (O\_NONBLOCK, and 'Linux opens a folder like a file, Windows does not'). Four test files changed as well: flow, page, robust and secrets. This state has only run on Windows so far. 'On Linux, all tests pass on GitHub' and, in the README row about the current state, 'All of them passed on Linux' therefore claim more than the run shows. docs/tests.md:5 and docs/ci.md word it correctly by naming the first run.

**Evidence:** The public run page shows run #3 for commit 5831eaf, 'Version 0.2', the first commit with 0 parents. A diff of german/src and german/test against this folder shows the changes in vault.ts, flow.test.ts, page.test.ts, robust.test.ts and secrets.test.ts. The last complete run in records/test-runs.json (20:35 UTC) has 451 passed and 2 skipped, so it ran on Windows.

**Suggestion:** Write 'All of them passed on Linux in the first run on GitHub, with the state of the first upload' and link to docs/ci.md#the-first-run. Alternatively, update the sentences after the next run has passed.

**Second opinion (confirmed as low):** The only run of the checks on GitHub tested the first upload. After that, src/worker/vault.ts was changed, with branches that matter on Linux, and so were four test files, among them the sharpened test in robust.test.ts. README.md:35 puts 'All of them passed on Linux' directly beside the figures of the later run on Windows, and GUIDE.md:109, SECURITY-CONCEPT.md:158 and docs/security-review.md:90 use the present tense. This claims more than was shown. I rate it low: nothing indicates that the new state fails on Linux, the difference in the program is one function, three of the four test files only got new example titles, and docs/ci.md and docs/tests.md name the first run correctly.

**Suggestion of the second opinion:** Tie all four sentences to the run, for example 'All of them passed on Linux in the \[first run on GitHub\](docs/ci.md#the-first-run)', and 'On Linux, all tests passed in the first run on GitHub, but nobody has used ...'. Such a sentence stays true after later runs.

</details>

<details>
<summary><b>3.</b> The security review says of the CodeQL fix that 'what is checked is also what is read', but the permissions are still checked by file name.</summary>

**Place:** docs/security-review.md:32; the same claim as a comment in src/worker/vault.ts ('What is judged is also what is read'); cause: privateFile(file) in Vault.open and closeToOthers in src/shared/guard.ts

**What happens:** Only the check whether it is a regular file uses the opened file (fstatSync). The check of the permissions, and the chmod if needed, go through the path again (statSync and chmodSync). If the file is exchanged in between, the permissions of the new file are judged while the content of the old one is read. As before, only someone who can already write in the private folder can do this, so the risk is small. The statement that it is fixed is still too strong.

**Evidence:** Own script with the replaceable 'system' object from guard.ts: it exchanged the file at the moment the permissions were asked for. Result: permissions judged of file B, secret read from file A. No page says that CodeQL has confirmed the fix. I could not check that without signing in.

**Suggestion:** Judge the permissions on the opened file too (fstatSync, and fchmodSync to close it), with the replaceable functions taking the descriptor. Otherwise limit the sentence: 'The file is opened once, and its kind and content come from the same file. Its permissions are still checked by name.'

**Second opinion (confirmed):** Only the check for a regular file uses the opened file. privateFile(file) goes through closeToOthers to statSync and chmodSync with the path. If the file is exchanged in between, the permissions of one file are judged and the content of another is read. The sentence 'what is checked is also what is read' and the comment in vault.ts are therefore wrong for the permissions. The practical risk is small, as the page itself says, because the attacker must already be able to write in the private folder. But the statement describes a security fix for exactly this kind of gap.

**Suggestion of the second opinion:** The smallest correct step is to limit the text and the comment: 'The file is opened once, and its kind and content come from the same file. Its permissions are still checked by name.' If the code is changed instead, use fstatSync and fchmodSync on the descriptor for the secret only. privateFile is also used with a path for the two databases, so that form has to stay, and the mutation entry 'others can read the secret' in dev/prove-tests.ts has to be adapted. Call it fixed for CodeQL only after its next run.

</details>

<details>
<summary><b>4.</b> The table of old file names does not say that README.md in the earlier rounds means today's GUIDE.md.</summary>

**Place:** docs/development.md, section 'Old file names' (from line 312)

**What happens:** In the reports of rounds 2 to 8 and in the translation prompts, README.md is the guide for users. The separate ANLEITUNG.md only appears from round 10 on. Anyone who follows the table looks for places such as README.md:71 in today's start page, where they do not exist. The reports link to exactly this section for help.

**Evidence:** Counted per report: rounds 2 to 8 name README.md 55 times and ANLEITUNG.md never; from round 10 on both occur. docs/reports/round-02.md:1080 names README.md:71 for the instructions on a forgotten password, which are in GUIDE.md today. prompts/translation/01-translate-guide-and-texts.md says of README.md: 'This is the guide for users'.

**Suggestion:** Add a row such as '`README.md` in rounds 2 to 8, in the design criticism and in the translation prompts \| `GUIDE.md`'.

**Second opinion (confirmed as low):** In the reports of rounds 2 to 8, README.md is the guide for users, which is GUIDE.md today. The table does not say so, although every report links to it for old file names. README.md also still exists, so a reader ends up on the wrong page without noticing. Low instead of medium: it only affects looking things up in historical reports, whose line numbers no longer match anyway.

**Suggestion of the second opinion:** Add one row: '`README.md` in rounds 2 to 8 and in the criticism of the design \| `GUIDE.md`'. The translation prompts explain it themselves, so they need no mention.

</details>

<details>
<summary><b>5.</b> The table of old file names leaves out renamed prompts, reports and data files that the reports mention often.</summary>

**Place:** docs/development.md, section 'Old file names'

**What happens:** Missing are the folders prompts/runde-NN, prompts/recherche and prompts/entwurf, the reports runde-NN.md, recherche.md and entwurf.md, and the JSON files in daten/. For the folders docs/pruefberichte/ and daten/ only the folder is translated, so a reader looks for records/laufzeiten.json, which does not exist. The rows that are there are all correct.

**Evidence:** Compared the file lists of both folders. Occurrences in docs/reports and prompts, counted with grep: daten/laufzeiten.json 25, daten/testlaeufe.json 16, docs/pruefberichte/entwurf.md 17, docs/pruefberichte/recherche.md 6, daten/befunde.json 5, plus many of runde-NN.md and prompts/runde-NN.

**Suggestion:** Add rows: runde-NN to round-NN, recherche to research, entwurf to design (each for docs/reports and prompts), and befunde, fehlerprobe, laufzeiten, testlaeufe .json to findings, mutation-tests, runtimes, test-runs .json. One sentence can say that the single prompt files were renamed too.

**Second opinion (confirmed):** The table lists the folders docs/pruefberichte/ and daten/, but not the renamed files in them, nor the renamed folders under prompts. The reports and prompts mention these often. Most can be guessed (runde-02 is round-02), but daten/laufzeiten.json and daten/befunde.json cannot be found by translating the folder alone.

**Suggestion of the second opinion:** Two rows are enough: '`runde-NN`, `recherche`, `entwurf` (reports and prompts) \| `round-NN`, `research`, `design`' and '`befunde.json`, `fehlerprobe.json`, `laufzeiten.json`, `testlaeufe.json` \| `findings.json`, `mutation-tests.json`, `runtimes.json`, `test-runs.json`'. Add one sentence that the single prompt files and the images were renamed as well.

</details>

<details>
<summary><b>6.</b> The page says the records of the reasoning level overlap at one point, but it happens a second time with seven agents.</summary>

**Place:** docs/development.md:37, also the last two rows of the table above it

**What happens:** All six translation agents and the logo verdict ran with `high` from 21:23 on, while the main session still reports `xhigh` until 21:26:54. The text names only the four agents of round 6. In addition, the table assigns translation and logo only to the period from 21:26 on, although all eleven agents for them had already started before.

**Evidence:** Script over records/runtimes.json, comparing start and level of each agent with mainSession.levels: 11 agents differ, four from round 6 (known) and seven from 20:23:30 to 20:26:38 UTC. The logo drafts started at 21:19 (CET).

**Suggestion:** Write 'At two points the records overlap' and name the second one. Add 'start of logo and translation' to the row of the `xhigh` period.

**Second opinion (confirmed):** The page speaks of one point at which the records overlap, but there are two. The logo verdict and all six translation agents ran with `high` from 20:23:30 to 20:26:38 UTC, while the main session reports `xhigh` until 20:26:54. The table also names logo and translation only for the period from 21:26 on, although all eleven agents for them had started before.

**Suggestion of the second opinion:** Write 'At two points the records overlap' and add: 'The verdict on the logo and the six translation agents already ran with `high` from 21:23, while the main session still reports `xhigh` until 21:26.' In the `xhigh` row, add 'start of logo and translation'. Check the sentence again after the final calculation of the figures.

</details>

<details>
<summary><b>7.</b> README.md and docs/development.md speak of 99 agents and complete openness without saying that one more helper was left out.</summary>

**Place:** README.md:12 (the list of what is not published); docs/development.md:5 and 'How it was measured'

**What happens:** Only prompts/README.md:5 says that one more helper is missing from all lists and figures. The README names just the conversation and some working papers as unpublished and promises every hour of work. docs/development.md presents its totals as complete.

**Evidence:** Searched all pages for the helper: the only mention is prompts/README.md:5. The German state did not mention it anywhere.

**Suggestion:** Add half a sentence to README.md and to 'How it was measured': one helper that only looked something up in public help pages is not included. For the wording see finding 1.

**Second opinion (confirmed):** README.md:12 promises every hour of work and lists what is not published, without the omitted helper. docs/development.md gives totals for 99 agents and says that all values come from the records, also without a hint. Only prompts/README.md:5 mentions that one helper is missing from all lists and figures. The gap is small and disclosed in one place, but the list in the README is incomplete.

**Suggestion of the second opinion:** One sentence in 'How it was measured' is the important one, because the totals are there: 'One helper that only looked something up in GitHub's public help pages is not included.' In README.md, a short addition to the list of what is not published is enough. Use the neutral wording from finding 1 in all places.

</details>

<details>
<summary><b>8.</b> The seeds of the simulation on GitHub are called 'chosen at random', but they are calculated from the number of the run.</summary>

**Place:** docs/tests.md:757

**What happens:** The workflow calculates the seeds as run number times 4 plus 1000. That is a good choice, because no value is repeated, but it is not random.

**Evidence:** checks.yml, job 'simulation': from=$((RUN \* 4 + 1000)). 52002791592 \* 4 + 1000 = 208011167368, exactly the first seed in the table.

**Suggestion:** Write 'first run on GitHub, seeds calculated from the number of the run'.

**Second opinion (confirmed):** The seeds are calculated from the ID of the run, not chosen at random. The table says 'seeds chosen at random'. The statement in docs/ci.md that every run uses different random values stays correct, because the seeds differ and the course of the simulation depends on them.

**Suggestion of the second opinion:** 'first run on GitHub, seeds calculated from the ID of the run'. 'Number of the run' would be misleading, because docs/ci.md calls it run 3.

</details>

<details>
<summary><b>9.</b> In the raw data, the 12 findings of round 1 have a severity after a second opinion that never took place.</summary>

**Place:** records/findings.json, entries with round "1"

**What happens:** docs/review-rounds.md says correctly that the 12 findings of round 1 were not checked by a second agent. In the raw data they carry severityAfterSecondOpinion and justified: true like checked ones. The two unchecked findings of round 6 are marked with null instead. Whoever counts from the file gets 294 confirmed findings and cannot see that 12 of them were never checked.

**Evidence:** Script over findings.json: 310 entries, 294 with justified true, 14 false, 2 null. All 12 of round 1 are true. The report round-01.md shows 'none in this round' for each of them.

**Suggestion:** Set both fields to null for round 1 as well, or explain the difference in records/README.md.

**Second opinion (confirmed):** All 12 findings of round 1 have justified: true and a severityAfterSecondOpinion, although no second opinion took place. The two unchecked findings of round 6 are marked differently, and records/README.md does not explain it. One part of the finding is wrong: in round 6 only justified is null. severityAfterSecondOpinion is 'medium' there, so that field is misleading for all 14 unchecked findings.

**Suggestion of the second opinion:** Set both fields to null for all 14 unchecked findings, not only for round 1, and add to records/README.md: '`null` means that no second agent checked the finding. It was accepted as justified.' Then 282 true and 14 null still add up to the 296 on the pages. If the figures or diagrams are calculated from these fields, the calculation has to treat null as justified and use the first severity.

</details>

## What was checked, even without a finding

<details>
<summary>English texts</summary>

- Compared with the German state, page by page: README.md, docs/security-review.md, docs/tests.md, docs/mutation-tests.md, docs/review-rounds.md, docs/development.md, docs/ci.md, records/README.md, prompts/README.md and the pull request template. Apart from the findings, I saw no fact, restriction or admission that was lost or changed without a reason. In docs/tests.md the names of all tests are identical (compared by script).
- docs/mutation-tests.md: compared the text, the headings with their counts, the number of table rows and the first rows. I did not compare every single row.
- Read GUIDE.md, CONCEPT.md, SECURITY-CONCEPT.md and SECURITY.md in full and checked their statements on settings, limits, waiting times, season searches, pauses, vanished files, emergency stop, password confirmation, key recognition, blocked addresses and hints against src (config, start, reset-login, guard, vault, plan, condition, searcher, handlers, connections, address, library, scanner, server, protocol). Nothing untrue or contradictory found in them. Statements about the inner behavior of Radarr, Sonarr and GitHub were not checked against their sources.
- Labels quoted in the documents (such as Check now, Up next, Switch searching on, History, Hints, Sign out everywhere, No upgrade possible, Quality too low) match the English side of src/web/public/words.js. login.js and the visible part of shared.js were read as well.
- German remains: searched all files outside the prompts, the reports and the three word files of the page by script, and read the texts, title and desc of the light diagrams. The dark ones were only covered by the script. Workflows, ruleset, records and dev scripts are English. What is left is quoted finding titles, test data, and messages that the program prints in both languages on purpose (src/reset-login.ts, src/web/server.ts). The screenshot is English; one invented movie title contains a German city name.
- docs/ci.md against the workflows and the ruleset: 15 jobs, names of the checks, four parts of the mutation tests, four seeds per run (the seed numbers fit the run number), pinned versions, rights and triggers agree. dev/check-docs.ts ran: 559 links, none leads nowhere.
- Figures: lines of program (8,300) and tests (8,459) counted again and correct. 99 agents, 310 findings and 397 mutation entries agree with the records. The other figures were not calculated again, because they are renewed before the upload.
- Not checked: the logs of the run on GitHub (I did not call up the project's address), the sign-in in detail, single mutation tests and the test suite itself. No website was visited.
- Files of mine: two scripts in my copy, removed again. By mistake one command also created an empty file named x in the temporary folder of the shell, outside my folder. Its creation time matches my command, and I deleted it. A search of mine hung because of that command, ran past two minutes and was stopped.

</details>

<details>
<summary>Program and checks</summary>

- vault.ts, old against new, run side by side on Windows: missing file, missing folder, folder (with and without a trailing slash), empty file, file of zero bytes, short file, good file, parent that is a file, NUL, CONIN$, a pipe name that does not exist, empty name, invalid character. Same result everywhere, except CONIN$, which now gets the clear message instead of a raw error.
- Two programs that start at the same moment: 25 rounds each with the old and the new vault.ts on Windows. Same result every time: one starts, the other stops with EEXIST.
- Linux was not run. A folder, a pipe opened with O\_NONBLOCK and a file of another user were only read through and look the same as before. Reasoned rare differences: a socket now gives a raw error instead of the clear message, and an own file that its owner cannot read but others can is no longer repaired, because it is opened before the rights are corrected.
- Mutation entries for the vault: 3 of 3 noticed. Slow titles: 2 of 2 noticed. All 397 entries plus the 2 that are left out on Windows still find their place in the source. The complete mutation tests were not run.
- .github: all YAML files can be parsed. Compared old and new for renamed files, jobs, needs, called workflow, environment, folder names and artifact names: every reference fits. `needs` lists all 8 other jobs, so "length == 8" is right. The matrix gives 15 jobs, as docs/ci.md says.
- Ruleset: it waits for "All checks passed", which is exactly the name of the last job in checks.yml, the workflow that runs for pull requests. That a job reports under its own name, and under "caller / job" when called from daily.yml or release.yml, is from general knowledge; the pages of the GitHub documentation that I read did not state it directly. They do confirm that runs started by hand do not satisfy a required check, which does not contradict docs/ci.md, and that `always()` with `needs` is the recommended way.
- The statements in docs/ci.md about the run on GitHub itself were not checked online, in order not to send anything about the project.
- Old German names outside the prompts and reports appear only in the table of renamed files in docs/development.md and in the recorded findings.
- dev/sample.ts and the adapted tests: flow, page and routes run through, 41 pass, 0 fail. secrets and start were run only in the copy with the changed vault.ts of finding 3. The type check was not run, because the development packages are not installed in the copy.
- Logo and style.css: the logo is served as image/svg+xml, contains no script or inline style and fits img-src 'self'. The old variable --ball is no longer used anywhere. Contrast of the menu line: 3.74 to 1 in light (1.69 before) and 6.88 to 1 in dark. The ring of the logo has only 2.49 to 1 on white, but its dark area has 17.48 to 1, so the shape stays visible. Not looked at in a browser.
- The sign-in was left out, as asked. All temporary files that I added were removed again.

</details>

<details>
<summary>Figures</summary>

- Figures, recalculated with my own scripts from records/\*.json: totals of README.md and docs/development.md (runtimes, thinking time, answers, tool calls, tokens, 24:02 h and 15:02 h by the clock), all 99 agent rows in docs/development.md, prompts/README.md and the heads of the prompt files, and the sums and durations of all rounds. All agree.
- Findings: 310 in total, 296 justified (2 high, 55 medium, 239 low), 14 rejected, per round and severity, compared between findings.json, the 13 reports and docs/review-rounds.md. The 57 rows of high and medium findings and the 14 rejected ones are complete. Research (146 statements: 85, 53, 8) and design (36 objections) agree too.
- Tests: 453 tests, 16,195 checks, all 24 files with number, checks and duration, 240 recorded runs with 20,620 tests and 70 failed runs, and the table of 51 complete runs. All correct. Mutation tests: 397 rows equal the raw data, and the sums of the groups are right.
- Lines: 8,300 lines of program (without logo.svg and tsconfig.json) and 8,459 lines of tests are right. 26 packages in bun.lock are right.
- Diagrams: findings, tests, test growth, thinking time and timeline compared with the data (labels and descriptions, bar lengths and positions by sample). Light and dark versions differ only in colors. No error found.
- Long-term simulation: the table was compared with the German state and the workflow. The output of the earlier local simulations is not in the folder, so those rows could not be recalculated.
- First run on GitHub, read without signing in: run #3, started by hand, commit 5831eaf, 15 jobs of which 13 passed, failed were part 2 of 4 of the mutation tests and the final job. This matches docs/ci.md. Not visible without signing in, and therefore not checked: the logs (453 of 453, 398 of 399, 4 of 4), the three CodeQL reports.
- No page still claims that the checks or the tests on Linux have never run. The remaining 'never run' statements concern the release workflow and match the text.
- Links: all links and anchors in all 128 documents checked with a script of my own, also with regard to upper and lower case. None leads nowhere. The project's own check reports 559 links without an error. Of the foreign addresses only the run and the page of its commit were opened.
- Privacy: searched for e-mail addresses, user names, paths of this computer, addresses in the home network, keys, payment and household terms. Looked at the logo and translation prompts, docs/ci.md, docs/development.md and the screenshot. The screenshot shows only invented demo data and consistent numbers, and the file information shows only the basic JPEG header. Apart from finding 1, nothing new that is private. The quoted phrase about the real library in two translation prompts has its number replaced, as in earlier prompts, so I did not count it as a finding.
- Ran single tests for the changed places (secrets: weak secret; robust: titles that are slow to compare): both passed on Windows. Temporary files were removed again.
- Not checked: the sign-in, the quality of the translation sentence by sentence, the whole test suite and the mutation tests as a run, and the values behind 'Checks by hand' such as 1470 cases or 1500 requests, because no raw data for them is in the folder.

</details>
