# Round 8: corrections from round 7

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions.

|  |  |
|---|---|
| Start | Dec 26, 13:48 (CET) |
| Duration | 21 min |
| Findings | 10, of which 10 were justified |
| Agents | 6, 0:47 h in total |
| Reasoning | level xhigh, 0:17 h of pure thinking time |
| Tool calls | 146 |
| Prompts | [prompts/round-08](../../prompts/round-08/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Searches

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The whole check started by a search can fall into the middle of a loss and split it into two halves of up to 20 files, so nobody is warned | low | confirmed |
| 2 | 'They are really gone' still forgets the files that vanished while the check was reading | low | confirmed |

<details>
<summary><b>1.</b> The whole check started by a search can fall into the middle of a loss and split it into two halves of up to 20 files, so nobody is warned</summary>

**Place:** src/worker/searcher.ts:291 (#examine), triggered by src/worker/searcher.ts:400 (#choose)

**What happens:** Radarr and Sonarr notice a missing disk one movie or series after the other, so a loss takes minutes or longer. The new check starts when the first vanished file is noticed, which can be in the middle of that. If up to 20 files are gone at that moment, #examine drops them from the known files and counts from zero again. If the next check finds up to 20 more, that also counts as harmless. A loss of 21 to 40 files, or more if it is slow, can then be searched again completely, with no warning and no pause. Before this correction, the known files were normally renewed only every six hours, so the same loss stopped the searches at the next regular check. The correction is still a clear improvement overall. Only this case got worse.

**Evidence:** Run with test/stage.ts: 60 open movies with files, 18 vanish just before a search is due and 18 more a few minutes later. Current code: all 36 were searched again, lost = 0, no files\_lost line in the log. Same run with the new block in #choose removed: 21 searches, then lost = 36 and everything stopped. It needs unlucky timing. In 96 runs with random libraries (60 to 400 movies, 30 to 200 files vanishing over 10 to 240 minutes) the searches were always stopped in the end. In 8 of the 96, some of the vanished files were missing from the count (for example 47 of 60) and could be searched after a click on 'really gone' without ever having been shown. That the apps go through their library one by one is read in RefreshMovieService (Radarr 7.1.2) and RefreshSeriesService (Sonarr 4.0.20).

**Suggestion:** In #examine, remember for some hours (at least the six between two regular checks) which files vanished and when, for example as a map in the lane, and compare the number of all that are still missing with MAX\_LOST. If it is exceeded, put them back into the stored files before setLost, so that the next check does not clear the loss. Tried with 24 hours: the case above gave 2 searches, then lost = 36 and a stop. All 95 tests in searcher.test.ts passed with this fix and the one for finding 2 together. The map in memory does not survive a restart; to cover that it would have to be stored.

**Second opinion (confirmed):** Reproduced with my own simulation in test/stage.ts: movies vanish one after the other, then a day passes. 60 open movies, 36 vanish over 40 minutes: 4 of 15 runs ended with lost = 0 and no warning, and up to 32 vanished movies were searched within that day. With the new block in #choose switched off, 0 of 15 runs were unwarned (about 11 needless searches each, then a stop). It is not limited to 40 files: 60 of 60 vanishing over 60 minutes gave 9 of 14 unwarned runs, up to 51 searched, because each search that meets a newly vanished file starts a check that resets the known files. In more ordinary cases the new code always warned and searched less than before: 300 movies with 20% open and 36 lost (0 of 12 unwarned), 120 with half open and 40 lost (0 of 14), 200 all open and 100 lost (0 of 8). My four fixed two-step cases (18+18, 20+20, 10+20, 5+30) were all caught, so it does depend on timing. The cause is in the code: with 20 or fewer lost, #examine saves the known files without them, and #choose can now trigger that at any time. RefreshMovieService (Radarr 7.1.2) and RefreshSeriesService (Sonarr 4.0.20) do go through the library one by one. Strictly, SICHERHEITSKONZEPT.md:101 only promises 'between two checks', and a regular check could split a loss before too, so this makes an existing gap more frequent; it does not break the written rule. Overall the correction is still an improvement.

**Suggestion of the second opinion:** Tried: a Map&lt;number, number&gt; 'vanished' in the lane (item to time first seen missing). In #examine, first drop entries that are no longer missing or older than 24 hours, then add every missing item that is in store.files(id). Use the size of the map as 'lost'. If it is over MAX\_LOST, save the old known files plus the map's items, then call setLost. Clear the map in acceptLoss, otherwise the same loss would be reported again. Result: 0 unwarned runs in both bad cases (at most 9 and 1 searched), and all 95 tests in searcher.test.ts passed together with the fix for finding 2. Not covered: a restart in the middle of a loss. Side effect: someone who deletes more than 20 files in portions within 24 hours is asked too.

</details>

<details>
<summary><b>2.</b> 'They are really gone' still forgets the files that vanished while the check was reading</summary>

**Place:** src/worker/searcher.ts:303 (acceptLoss)

**What happens:** Correction 2 keeps library.unread only in the branch of #examine for 20 or fewer lost files. If one check finds more than 20 missing and others vanish while it reads, the page shows only the first number. When the user confirms it, acceptLoss saves withFile(library) without the unread ones. At the next check these are missing but no longer known as having had a file, so they are never counted and are all searched, although nobody has seen or confirmed them. This breaks the rule in SICHERHEITSKONZEPT.md:101 that only as many are confirmed as the page has shown. It is rare: the loss must still be going on during the seconds of the check, and someone must confirm before the next one.

**Evidence:** Run: 80 movies with files. 25 have vanished, and 40 more are still reported with hasFile = true but have no file in /moviefile during the same check. The page value is lost = 25, and acceptLoss(id, 25) returns 'accepted'. In the following 3 days all 40 unconfirmed movies were searched, with lost = 0 and no second warning.

**Suggestion:** In acceptLoss, read const before = store.files(id) and save \[...withFile(library), ...library.unread.filter((item) =&gt; before.has(item))\], as #examine does. Tried: 0 of the 40 were searched, and the next check reported lost = 40. Add a test for it.

**Second opinion (confirmed):** Reproduced with my own test: 80 movies with good files. In one check 25 are reported as gone and 40 more still have hasFile = true but no file in /moviefile. The page value is 25 and acceptLoss(id, 25) returns 'accepted'. Within 3 days all 40 unconfirmed movies were searched, with lost = 0 and no second warning. Cause: acceptLoss saves withFile(library) without library.unread, although #examine keeps them. This breaks SICHERHEITSKONZEPT.md:101 (only as many are confirmed as the page has shown). By the same code, it also overwrites what #examine has just kept when 20 or fewer are lost. It is rare: files must vanish in the seconds between the movie list and the file list of a check that already finds more than 20 missing, and someone must confirm before the next check, which can be up to six hours. I tested Radarr only.

**Suggestion of the second opinion:** Tried: in acceptLoss, after #examine, read const before = store.files(id) and save \[...withFile(library), ...library.unread.filter((item) =&gt; before.has(item))\]. Result: 0 of the 40 were searched and the next check reported lost = 40. All 95 tests in searcher.test.ts passed together with the fix for finding 1. Add a test for it.

</details>

## Operation

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | If the program ends while log lines are being left out, the note about it is missing | low | confirmed |

<details>
<summary><b>1.</b> If the program ends while log lines are being left out, the note about it is missing</summary>

**Place:** src/start.ts:59-71 (passOn)

**What happens:** Once about 1 MB is waiting, passOn drops newer chunks. It writes the note 'Some lines are missing here' only when a later chunk is accepted again. If the output of a process ends first, nothing is written: the kept old lines appear, then the log simply stops. The dropped lines are the newest ones on that output, so the last events before the end are gone and the log looks complete. This needs about 1 MB of waiting log (weeks of marked text, or an output piped into a program that does not read) and an end before a new line is accepted. Start errors use stderr, which has its own queue, so they are usually kept. Limits and the emergency stop are not affected.

**Evidence:** Ran the real passOn with 1500 lines of about 1 KB plus the line 'worker the last line, why it ended', while the output was blocked, then released it and let the stream end. The output held 996 lines, no note and no last line. The same happened with real child processes, the putInto code from start.ts and a pipe read late: 7125 of 16000 lines arrived on stdout, with no note. The existing test does not see this, because its stream sends one more line after the release. With the fix below the note appears at the end, and the 18 tests of 'the start' in start.test.ts that run on Windows pass (1 skipped). The fix has been taken out again.

**Suggestion:** After the for-await loop and before 'await last', add: if (isMissing) add(LEFT\_OUT); Add a test in which the stream ends while lines are being left out.

**Second opinion (confirmed):** Reproduced with the unchanged passOn. (a) Unit test: 1500 lines of 1 KB plus a last line arrive while the output is blocked, then the stream ends. About 996 lines came out, with no note and no last line. (b) Real child process writing 16000 lines through a copy of putInto and the end logic, into a pipe whose reader starts 1 s late: 3645 lines arrived, no note, although the program waited until everything was written. Nothing else covers this: neither boot.ts nor worker/main.ts nor web/main.ts logs a line on ending, so no later chunk triggers the note.

It is very rare. About 1 MB must be waiting on one output, which is weeks at normal log rates. The program must then end after the window is released but before the next line of that process, or the window must be released within the 3 s that end() waits. If the window is still blocked after those 3 s, process.exit throws away nearly everything that is waiting. In my run with a reader 9 s late, 19 of 16000 lines arrived with the old code and 18 with the reviewer's fix, both without a note. So the fix does not help there.

The same cause has a slightly more common effect that the finding does not name: after Esc the old lines appear without the note until that process writes its next line, which can take minutes or hours. Until then the log looks complete. Searches, limits and the emergency stop are not affected.

**Suggestion of the second opinion:** Add the note when the first line is dropped, not when the next one is accepted. Loop body in passOn: const isFull = waiting &gt; MAX\_WAITING; if (!isFull) add(chunk); else if (!isMissing) add(LEFT\_OUT); isMissing = isFull; Tried: the note then appears at the end of the stream and also directly after the release. All tests of 'the start' pass (18 pass, 1 skipped on Windows). The reviewer's extra line before 'await last' also works, but only for the end of the stream. My copy is restored.

</details>

## Page and texts

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | With a full disk, the login page says that the emergency stop works, although nobody can reach it there | medium | confirmed |
| 2 | A single failed look removes the message beside the button for good, in the very case in which switching off fails most easily | low | confirmed |
| 3 | With two apps of the same name, the message moves to the wrong card | low | confirmed |
| 4 | Error answers of a proxy are still not recognised in every case: the login page does not mention the failed stop, or the page says 'undefined' | low | confirmed |
| 5 | After 'Wartezeiten neu beginnen' in a longer list, the old dates stay, and after a failed 'Weitere anzeigen' the page no longer looks again | low | confirmed |
| 6 | KONZEPT.md says that the page 'Offen' is sorted by class, but it is sorted by title | low | confirmed |
| 7 | The hint on the settings page leaves out the new exception for episodes that are not monitored | low | confirmed |

<details>
<summary><b>1.</b> With a full disk, the login page says that the emergency stop works, although nobody can reach it there</summary>

**Place:** src/web/public/shared.js:189-192 (text not\_stored), reached through src/web/server.ts:340 and src/web/public/login.js:35

**What happens:** Since the correction in explain(), a login that cannot be stored answers 409 not\_stored instead of 500 internal. The login form then shows the general text: 'Retrievarr kann gerade nichts speichern. Vielleicht ist die Festplatte voll. Der Notstopp wirkt trotzdem.' There is no emergency stop on the login page, and without a login nobody gets to one. After a stop that failed because the login had expired, this stands directly below 'Der Notstopp ist nicht angekommen ... Melde dich an und drücke ihn noch einmal.' Someone in a hurry can take it for an all-clear while the searches go on. What really helps then (end the program) stands only in SICHERHEITSKONZEPT.md:100, not on the page. It needs a full or locked disk and a login that is over.

**Evidence:** Run with the real App from test/app.ts, triggers that refuse all writes into web.db (as in unwritable.test.ts), the mark retrievarr-stop-failed and the real login.js: name and password were right, no redirect, and both messages stood on the page at the same time. A new login always writes a session, so this happens with every attempt.

**Suggestion:** Give the login its own text. In enter() of login.js, turn the code not\_stored into for example login\_not\_stored: 'Anmelden geht gerade nicht, weil Retrievarr nichts speichern kann. Vielleicht ist die Festplatte voll. Soll nichts mehr gesucht werden, beende Retrievarr ganz.' and the same in English. Tried, works; states, page, controls and login tests pass.

**Second opinion (confirmed):** Reproduced with the real App, triggers that refuse only INSERT into sessions and events, the real login.js and the mark retrievarr-stop-failed. Name and password were right and there was no redirect. The page showed 'Der Notstopp ist nicht angekommen ... Melde dich an und drücke ihn noch einmal' and, below it, 'Retrievarr kann gerade nichts speichern ... Der Notstopp wirkt trotzdem'. By reading: a login always needs addSession, so it cannot succeed while nothing can be stored, and the page never says what SICHERHEITSKONZEPT.md:100 says (end the program). It needs a full or locked disk, so this is at the lower edge of medium. But a session ends after 24 hours without use, so with a full disk most visitors arrive exactly here.

**Suggestion of the second opinion:** In enter() of login.js, turn the code not\_stored into login\_not\_stored, with its own text in shared.js: 'Anmelden geht gerade nicht, weil Retrievarr nichts speichern kann. Vielleicht ist die Festplatte voll. Soll nichts mehr gesucht werden, beende Retrievarr ganz.' and the same in English. Tried, works. The states, controls, page and login tests pass when each file is run alone.

</details>

<details>
<summary><b>2.</b> A single failed look removes the message beside the button for good, in the very case in which switching off fails most easily</summary>

**Place:** src/web/public/app.js:219 (renew), with 173-178 (error page in show)

**What happens:** 'Suche ausschalten' fails because the worker does not answer. The reason stands beside the button. The next look, at most 10 seconds later, fails as well and shows the error page. That page has no such button, so renew() deletes the remembered message. As soon as the worker is back (SICHERHEITSKONZEPT.md:164 speaks of up to a minute), the normal card appears without any message. Whoever looked away does not learn that the app is still being searched. The comment at failures promises that the message stays until the button is pressed again or another page is opened. The state beside the menu is right ('Suche ist an').

**Evidence:** Run with a stand-in server and short intervals: right after the click the text stood in the card. Then one overview with 503 (error page), then overview normal again: no message in the card, beside the menu 'Suche ist an'. The existing test lets only search.off fail, never the overview.

**Suggestion:** Remember in the catch of show() that this is the error page, pass that to renew(), and delete there only if it is not: else if (!isBroken) failures.delete(place). Tried, works; states, page and controls tests pass.

**Second opinion (confirmed):** Own test with a stand-in server: search.off answers 503 worker\_gone. The text is in the card after the click and after a good look. After one overview with 503 (error page) and one good overview it is gone, and the menu says 'Suche ist an'. The cause is renew() in app.js:216-220, which deletes every message whose button is not in the new content, and the error page has no such button. This contradicts the comment at app.js:277-281. The state beside the menu stays right, so the effect is small.

**Suggestion of the second opinion:** Set a flag in the catch of show(), pass it to renew(), and there only delete with: else if (!isBroken) failures.delete(place). Tried, works, page tests pass.

</details>

<details>
<summary><b>3.</b> With two apps of the same name, the message moves to the wrong card</summary>

**Place:** src/web/public/app.js:201 (placeOf) and 207-208 (findPlace)

**What happens:** The place of a button is made of the heading of its card and its text. Names of connections may be the same, and the form suggests 'Radarr' for every new Radarr. With two Radarr both called 'Radarr' and both switched on, someone clicks 'Suche ausschalten' in the second card and it fails. At first the message stands there, but after the next look it stands in the first card. The user then thinks that the other app is the one that could not be switched off.

**Evidence:** Run with two connections named 'Radarr' and search.off answering 409 not\_stored: message in card 2 right after the click, in card 1 after the next look. connections.ts refuses only the same address and the same key, not the same name.

**Suggestion:** Give the card in appCard() 'data-app': id, and in placeOf() use node.closest('section')?.dataset.app before the heading. Tried, works. The focus then also returns to the right card.

**Second opinion (confirmed):** Own test with two connections named 'Radarr', search.off answers 409 not\_stored. After the click the message is in card 2, after the next look in card 1. The focus also moves to the button in card 1. connections.ts:124-130 refuses only the same address and the same key, and the form suggests 'Radarr' for each new Radarr. It needs two apps with the same name and a failed switch.

**Suggestion of the second opinion:** Add 'data-app': id to the section in appCard(), and in placeOf() use node.closest('section')?.dataset.app ?? the heading. Tried, works: message and focus stay in card 2, page tests pass.

</details>

<details>
<summary><b>4.</b> Error answers of a proxy are still not recognised in every case: the login page does not mention the failed stop, or the page says 'undefined'</summary>

**Place:** src/web/public/shared.js:119-124 and src/web/public/app.js:82

**What happens:** (a) A proxy with a login of its own answers the emergency stop with status 401 and its own page. call() drops the token and goes to /login for every 401, but the code is then 'internal' and not 'login\_required'. So the mark STOP\_FAILED is not set, and the login page says nothing about the stop. This is what correction 5 was meant to prevent, and SICHERHEITSKONZEPT.md:151 promises it. (b) If a proxy answers with an error as JSON that has no field 'error', the page literally shows 'undefined' beside the button. Part (b) is older than the corrections. Proxies that redirect to another address are not affected, there the failure is shown.

**Evidence:** Run with a stand-in. Stop answered 401 with '&lt;h1&gt;401 Authorization Required&lt;/h1&gt;': page goes to /login, mark = null. The same with {"error":"login\_required"}: mark = yes. search.off answered 502 with {"message":"Bad gateway"}: the text beside the button is 'undefined'.

**Suggestion:** At the end of call(): throw new Problem(response.status === 401 ? 'login\_required' : typeof answer.error === 'string' ? answer.error : strange, answer). Tried, works for both; states, page, controls and login tests pass.

**Second opinion (confirmed):** Own test, both parts. (a) search.stop answered with 401 and HTML, or with 401 and {"message":"Unauthorized"}: the page goes to /login and the mark is null. With {"error":"login\_required"} the mark is 'yes'. This breaks SICHERHEITSKONZEPT.md:151. It is rare, because a visible overview asks every 10 seconds and would already have gone to the login. It mostly concerns pages such as Einstellungen behind a proxy with its own login. (b) search.off answered with 502 and {"message":"Bad gateway"}: the text beside the button is literally 'undefined', because problemText compares the text 'undefined' with the value undefined.

**Suggestion of the second opinion:** Last line of call(): throw new Problem(response.status === 401 ? 'login\_required' : typeof answer.error === 'string' ? answer.error : strange, answer). The server itself sends 401 to API calls only with login\_required. Tried, works for both, page and login tests pass.

</details>

<details>
<summary><b>5.</b> After 'Wartezeiten neu beginnen' in a longer list, the old dates stay, and after a failed 'Weitere anzeigen' the page no longer looks again</summary>

**Place:** src/web/public/app.js:198 (refresh) and 351 (grown = true before the answer is there)

**What happens:** Older than the corrections, but the same switch 'grown' as in correction 6. (a) The button 'Wartezeiten neu beginnen' stands above the waiting part, at the end of the list. With 50 or more entries before it, it can only be reached through 'Weitere anzeigen'. After confirming, the window closes, but refresh() does not load a longer list again. All entries still show their old date, as if nothing had happened, although the waiting times are shorter on the server. (b) If 'Weitere anzeigen' fails, the list is not longer, but grown stays true. From then on 'Als Nächstes' and 'Verlauf' no longer refresh by themselves, until something in the menu is clicked. This is not the case decided on purpose, because nobody has made the list longer.

**Evidence:** (a) Run with 60 entries, 5 of them waiting: the button is not there before 'Weitere anzeigen'. After the reset the server had the new dates, the last line still said 'ab 16.03.2027', and plan was not asked again. (b) Run with an interval of 20 ms: 19 looks in 400 ms normally, 0 after a failed 'Weitere anzeigen' with still 50 rows.

**Suggestion:** (a) In startAnew, set grown = false after waits.reset has worked, so that refresh() loads the list again (not tried). (b) In next(), on an error set grown = page &gt; 1 and throw it on. In the timer of again(), plan the next look instead of giving up while grown is true. (b) tried, works.

**Second opinion (confirmed):** Own test with 65 entries, 5 of them waiting. (a) After 'Weitere anzeigen' and a confirmed reset the window closes, plan is not asked again, and the last line still says 'ab 16.03.2027', although the stand-in already had new dates. This follows an action of the user, so it is not the case decided on purpose. (b) With an interval of 20 ms: 19 looks in 400 ms before, 0 after a failed 'Weitere anzeigen', still with 50 rows. The cause is grown = true before the answer in app.js:351. Nothing wrong is searched, and a click on the menu entry repairs both.

**Suggestion of the second opinion:** (a) In startAnew, set grown = false after waits.reset has worked. Tried: the list is loaded again, but starts at its first 50 entries, so the waiting part is out of sight. (b) In next(), on an error set grown = page &gt; 1 and throw it on. In the timer of again(), call again(true) while grown is true instead of giving up. Tried together, the looks go on, page and controls tests pass.

</details>

<details>
<summary><b>6.</b> KONZEPT.md says that the page 'Offen' is sorted by class, but it is sorted by title</summary>

**Place:** KONZEPT.md:69

**What happens:** The new line says: 'Offen: Alles, was die Regeln des Profils nicht erfüllt, nach Klassen sortiert.' The page shows one list in the order of the titles, with a field to choose a single reason. Files with 'Kein Upgrade möglich' do not meet the profile either, but are missing there. They stand under 'Hinweise', as the page itself says.

**Evidence:** src/worker/handlers.ts:110-116 sorts by name, title, season and episode only. open() in app.js has a selection 'Alle Gründe' and no grouping. The text openWhy in words.js says 'und gesucht werden kann'.

**Suggestion:** 'Offen: Alles, was dem Profil nicht entspricht und gesucht werden kann, nach Titel sortiert. Es lässt sich auf eine Klasse eingrenzen.'

**Second opinion (confirmed):** Read only. The line is new in aenderungen.diff:13 and stands in KONZEPT.md:69. handlers.ts sorts findings by name, title, season and episode only. open() in app.js shows one table with a selection of the reason and no groups. Locked files have no reason, so they are missing there, while KONZEPT.md:32 says that they are explained under 'Hinweise'. Only the document is wrong, the page itself describes it correctly (openWhy).

**Suggestion of the second opinion:** KONZEPT.md:69: 'Offen: Alles, was dem Profil nicht entspricht und gesucht werden kann, nach Titel sortiert. Es lässt sich auf eine Klasse eingrenzen.'

</details>

<details>
<summary><b>7.</b> The hint on the settings page leaves out the new exception for episodes that are not monitored</summary>

**Place:** src/web/public/words.js:501-504 (seasonFromHint)

**What happens:** The code now takes two episodes as enough only if every episode of the season is monitored. KONZEPT.md:51 says so, the hint on the page does not, in either language: 'Ist an einer Staffel alles offen, reichen dafür schon zwei.' Example: three episodes are missing and monitored, a fourth is not monitored. 'Offen' lists all three that Retrievarr knows, so everything looks open, but they are searched one by one. Nothing in the program explains why.

**Evidence:** src/worker/plan.ts:176 asks for entry.packed, and src/worker/library.ts sets it to false for a season with an episode that is not monitored. The test 'two are enough only if Sonarr would take a pack of the whole season' in plan.test.ts expects single episodes for exactly this case.

**Suggestion:** 'Ist an einer Staffel alles offen und jede Folge überwacht, reichen dafür schon zwei.' and 'If all of a season is open and every episode is monitored, two will do.'

**Second opinion (confirmed):** Read only. library.ts sets packed to false for every season with an episode that is not monitored, and plan.ts:176 takes two as enough only if all are packed. The test 'two are enough only if Sonarr would take a pack of the whole season' expects three single searches for this case. The hint in words.js:501-504 names other exceptions (too new, several episodes in one file, specials, anime) but not this one, in both languages. KONZEPT.md:51 has it. It is an incomplete explanation, the behaviour itself is right.

**Suggestion of the second opinion:** 'Ist an einer Staffel alles offen und jede Folge überwacht, reichen dafür schon zwei.' and 'If all of a season is open and every episode is monitored, two will do.' Not tried, text only.

</details>

## What was checked, even without a finding

<details>
<summary>Searches</summary>

Correction 1: run with a stand-in app during the check that a search starts: emergency stop plus resume, switching off, deleting the connection, searcher and scanner starting anew as after a changed key, and the end of the program. No search went out in any of them, and the loss was counted afterwards wherever the connection still existed. A check that was already running when the disk went: no search during it, then lost = 60. While it runs, a step repeats every 15 seconds with about 4 small requests. A failed check pauses for 10 minutes and is then tried again. Repetition: each whole check needs a newly vanished file at the top of the plan. In an artificial worst case (the next planned file always vanishes, 20 searches per hour) there were about 300 whole checks for 200 searches in a day; I found no endless loop. Clock jumps and two programs with the same data were only read, without a finding.
Correction 2: right in #examine; the gap is finding 2.
Correction 3: right, in the same transaction as the other questions.
Correction 4: right by reading for a season without unmonitored episodes and for several series read at the same time. Run: an episode that became unmonitored after the check leads to single searches after the re-read.
Correction 5: right. With the main thread blocked for 2 seconds in the microtask, the request still reached a server in another process within 5 ms.
searcher.test.ts passed completely (95 tests) with both fixes in place; I did not run it completely on the unchanged code. src is back to its original state, and my test files are removed.
Not checked: real Radarr or Sonarr, Linux, the whole test suite, dev/prove-tests.ts, the type check, and the web part except for the texts about vanished files.

</details>

<details>
<summary>Operation</summary>

All five corrections do what they should in the normal cases.

1 (output), tried on Windows with the code from start.ts:
- Two outputs into a file, into an appended file and into a pipe read late: 3000 of 3000 lines (1000 of 1000 when appending), in order. In the pipe one line was torn by the other process's output. Each output has its own queue, as before; this is cosmetic.
- Bun does not reuse the chunks. Each has its own buffer of exactly its size, so 1 MB waiting really is about 1 MB per output (four outputs).
- In a real hidden console, umlauts are right, even when a letter is split between two writes, and 70,000 bytes go through in one write.
- With an output that nobody reads, the child processes finished at once and the program ended with its own exit code.
- By reading only: errors of the output are swallowed line by line, EAGAIN waits and retries, and the end waits at most 3 s for the output.

2 (socket folder), read:
- The worker checks before every new listen, and the web process before every command. A missing folder also counts as gone.
- Not counted as a finding: requireOwnFolder uses statSync, which follows links. If another user puts a link instead of a folder at that name, pointing to a folder of the Retrievarr user, the check passes (tried with a Windows junction and replaced rights). Abusing it also needs a deleted folder, plus either exact timing or an own folder that others can write to. Linux with fs.protected\_symlinks=1, the usual setting, refuses such links in /tmp. lstatSync in requireOwnFolder would close it.

3 and 4 (not stored, one step):
- With a real write lock (BEGIN IMMEDIATE), signing out and a new password answered 409 not\_stored after 3.4 s and 4.8 s.
- Password, end of all sessions and new session are one transaction. The page has the text for not\_stored on the login page too.

5 (last seen), with a real lock:
- The first request took 3.4 s and the next 2 ms. The emergency stop took 3.4 s and got through.
- No session lives longer than it should: the database still decides whether it exists, the 7 days count from the stored start, and an idle session is refused even if it cannot be deleted.
- The map can only grow by sessions that exist during the fault, so its growth is negligible.
- Not counted as a finding: a login that is already over is not remembered, so each request with it still waits 3.4 s for the lock (measured twice in a row). The page drops its token after the first refusal, so this hardly repeats.

The tests unwritable, sessions and races pass (30). src is back in its original state and none of my processes is left.

Not checked: anything on Linux (EAGAIN, closed terminal, real file rights), marked text in a real console, a disk that is really full, the sign-in itself, the page scripts beyond their use of these answers, and the whole test suite.

</details>

<details>
<summary>Page and texts</summary>

Read completely: app.js, shared.js, login.js, the three German documents, the changed lines of words.js in both languages, and the code behind them (web server, sign-in storage, handlers, plan, budget). Right as far as I could see:
1: every command of the page still works, also scan.start, logout and setup with their empty answer {}. HTML, null, {}, \[\] and a wrong type never count as a stop that got through.
2: works for a page that is refilled during the request, for cards with different names, for buttons that are gone because the thing has worked meanwhile, and for windows, which lie outside the refreshed part. Gaps are findings 2 and 3.
3: right, also with the window for a new connection open.
4: right, a late older answer cannot bring the message back or remove it wrongly.
5: right if Retrievarr itself refuses the login, also with a newer login in another tab. Gap is finding 4.
6: right for a list that really got longer.
7: right, also with an expired login (goes to the login page) and without an answer.
8 and 9: removeText is right and says the same in both languages. The changed sentences in KONZEPT.md section 4, SICHERHEITSKONZEPT.md sections 5, 7 and 11 and README.md match the code, apart from findings 4, 6 and 7. The README does not say that lines are left out of the log once about 1 MB is waiting, which takes a long time.
With my fixes for findings 1 to 4 and 5 (b) tried together, all tests in states, page, controls and login passed. I then restored the three scripts and removed my own test files, so the copy is as before and tests for these fixes still have to be written.
Not checked: a real browser (layout, focus, screen readers), a real proxy, Linux, the type check, dev/prove-tests.ts, the whole test suite and the sign-in itself.

</details>
