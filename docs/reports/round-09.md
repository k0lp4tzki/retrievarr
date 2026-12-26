# Round 9: corrections from round 8

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions.

|  |  |
|---|---|
| Start | Dec 26, 14:17 (CET) |
| Duration | 12 min |
| Findings | 6, of which 6 were justified |
| Agents | 4, 0:22 h in total |
| Reasoning | level xhigh, 0:09 h of pure thinking time |
| Tool calls | 69 |
| Prompts | [prompts/round-09](../../prompts/round-09/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Vanished files

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | While a loss is open, files that have arrived or come back since are not among the known ones. If they vanish too, nobody is told, and the warning can even end by itself | low | confirmed |
| 2 | 'They are really gone' still forgets files that a re-read after the last search found missing, up to a whole season | low | confirmed |

<details>
<summary><b>1.</b> While a loss is open, files that have arrived or come back since are not among the known ones. If they vanish too, nobody is told, and the warning can even end by itself</summary>

**Place:** src/worker/searcher.ts:296 (#examine, call of setLost)

**What happens:** With more than 20 lost files, #examine stores only the old known files plus the missing ones. Everything else that has a file at that check is left out. That affects files downloaded since the last harmless check, and files that were among the up to 20 vanished ones, had been dropped from the known files and are back now. The same goes for such a file that vanishes while this check reads it, because only the harmless branch looks at 'lately' for unread ones. As long as the loss stays open, none of them is ever added. If they vanish as well, the page keeps the old, too small number. Whoever confirms it also releases files that were never shown, against SICHERHEITSKONZEPT.md:101. If the counted ones come back, the warning ends although more than 20 files are missing. It needs a loss that stays open for a while, or a disk that comes and goes, so it is rare. An open loss is most likely in the dry run, where nothing presses anyone to answer. The old code had the same gap; the correction does not close it.

**Evidence:** Run with test/stage.ts and the stand-in Radarr.
(A) 30 movies, 21 vanish: lost = 21. 40 new movies with files arrive, one check, then these 40 vanish: 61 are missing, the page still says 21. acceptLoss(id, 21) returns 'accepted'. Within 5 days all 40 new ones were searched too, with lost = 0 and no further warning. The dry run shows the same number: 21 shown, 61 missing.
(B) 60 movies. 20 vanish (lost = 0). They come back while 21 others vanish (lost = 21). Then these 21 come back, and the first 20 plus 20 more vanish: 40 are missing, lost = 0, and 38 searches went out in the next 2 days without a warning.
(C) 15 vanish, come back while 25 others vanish, then all 60 vanish: the page says 45.

**Suggestion:** In #examine, compute 'unread' before the if and use it in both branches: store.setLost(id, lost, new Set(\[...before, ...withFile(library), ...unread, ...vanished.keys()\])). Tried: (A) shows 61, (B) 40 and (C) 60. All 16 tests 'files that vanish' passed. Add a test for (A). The entry in dev/prove-tests.ts that looks for 'new Set(\[...before, ...vanished.keys()\])' has to follow.

**Second opinion (confirmed):** Read #examine: with more than 20 lost, setLost stores only 'before' plus the missing ones. Items that got a file since, or that were dropped as harmless and are back, never become known while the loss is open. I reproduced all three cases with my own test (test/stage.ts, stand-in Radarr).
(A) 21 lost, 40 new movies arrive and vanish: the page shows 21, 61 are missing. acceptLoss(id, 21) is accepted, and all 40 that were never shown get searched. The dry run shows the same wrong number.
(B) 20 vanish and come back while 21 others vanish. Then those return and 40 vanish: lost = 0, no warning, 38 searches in 2 days.
(C) The page shows 45, 60 are missing.
This breaks SICHERHEITSKONZEPT.md:101, both 'more than 20 within 24 hours' and 'only as many as the page has shown'. It stays low: it needs a loss left open while more than 20 files arrive and vanish again, or a disk that comes and goes in parts with checks in between. Limits and emergency stop still hold.

**Suggestion of the second opinion:** In #examine, compute 'unread' before the if and call store.setLost(id, lost, new Set(\[...before, ...withFile(library), ...unread, ...vanished.keys()\])). Tried: A shows 61, B shows 40 and stops the searches, C shows 60. All 100 tests in searcher.test.ts passed with this together with my fix for number 2. Add tests for A and B, and adapt the entry in dev/prove-tests.ts:304 that looks for the old text.

</details>

<details>
<summary><b>2.</b> 'They are really gone' still forgets files that a re-read after the last search found missing, up to a whole season</summary>

**Place:** src/worker/searcher.ts:316 (acceptLoss), together with scanner.replace in #wasAsked

**What happens:** acceptLoss keeps what has a file in the library in memory, plus the unread ones. But that library can be newer than the count. A search that was already running is still followed while a loss is open. If it ends with 0 downloads, #wasAsked reads the movie or the whole season again and puts the result into the library. Files of that season that vanished after the check are then missing there, but were never counted. On confirming, they are dropped from the known files, no later check counts them, and they are searched. Without the re-read they would have stayed known and been counted by the next check. It is rare: a search must be running when the loss is found, its own season must vanish before it ends, and someone must confirm before the next check.

**Evidence:** Run with a stand-in Sonarr: one series with 25 good episodes, one with 30 episodes of which one is open. The search for that one is running (5 minutes) when the 25 vanish: lost = 25. Then the 30 vanish too and the search ends with '0 reports downloaded'. acceptLoss(id, 25) returns 'accepted'. The next whole check gives lost = 0 although 30 unconfirmed files are missing, and a SeasonSearch went out for that season.

**Suggestion:** Remember which files were counted and forget only those. setLost gets the map 'vanished' and stores it instead of '\[\]' (lost = its size). In acceptLoss: const counted = store.vanished(id); if (lost &gt; 0) store.saveFiles(id, \[...store.files(id)\].filter((item) =&gt; !counted.has(item))). This also covers the unread ones, but it needs fix 1, because the known files must then include everything that has a file. Tried together with fix 1: the next check reports lost = 30 and nothing more of that season was searched. 99 of 100 tests in searcher.test.ts passed. The other one calls store.setLost(id, 25, \[\]) directly (test/searcher.test.ts:985) and would have to pass a map; I did not run it again after adapting it. The entry for acceptLoss in dev/prove-tests.ts also has to follow.

**Second opinion (confirmed):** Reproduced with a stand-in Sonarr. Series 1 has 25 good episodes; series 2 has 30, one of them open and being searched (5 minutes). The 25 vanish: lost = 25. Then series 2 loses its 29 files and the search ends with '0 reports downloaded'. #wasAsked re-reads the season and scanner.replace changes the library without a new checkedAt, so #examine does not look again. acceptLoss(id, 25) is accepted and saves withFile(library) without the 29. The next whole check gives lost = 0, and later a SeasonSearch for that season went out without any warning. This breaks 'Bestätigt sind nur so viele, wie die Seite gezeigt hat'. Very rare: a search must be running when the loss is counted, more than 20 files of that same season must vanish before it ends, it must bring nothing, and someone must confirm before the next check. With Radarr it can only be one movie.

**Suggestion of the second opinion:** Smaller than the proposed one, and it needs neither fix 1 nor a change to setLost. In #wasAsked: if (this.parts.store.lost(id) === 0) scanner.replace(id, library, fresh); The entry is still judged from 'fresh', and nothing is searched while a loss is open. Tried alone and together with fix 1: after confirming 25, the next check reports lost = 29 and no SeasonSearch for that season goes out. All 100 tests in searcher.test.ts passed with both. Add a test for it. I did not try the reviewer's own fix (storing the counted files).

</details>

## Log, page and texts

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A failed 'Weitere anzeigen' of a page that was already left freezes the page that is open now, for example the overview | low | confirmed |
| 2 | The message that 'Suche ausschalten' has failed still gets lost if the look fails first, or if someone clicks 'Noch einmal versuchen' | low | confirmed |
| 3 | Two more cases in which a list that is not longer no longer looks again by itself | low | confirmed |
| 4 | On the page 'Verbindungen', the focus still moves to the wrong app if two have the same name | low | confirmed |

<details>
<summary><b>1.</b> A failed 'Weitere anzeigen' of a page that was already left freezes the page that is open now, for example the overview</summary>

**Place:** src/web/public/app.js:362-365 (next in pager), effect at 166, 191 and 203

**What happens:** New with the correction for lists that could not be made longer. In 'Als Nächstes' or 'Verlauf', someone has loaded the second part and asks for the third, and the server hangs. They click 'Übersicht'. When the old request fails later (after 20 to 30 seconds), its catch sets grown = page &gt; 1, so true, although another page is open by now. From then on the timer only starts itself again and never asks the server. The overview keeps its old cards and the old state beside the menu until something in the menu is clicked. Hiding and showing the tab renews only the state beside the menu, so the two then contradict each other. The other way round (it fails while only the first part was loaded), grown becomes false on the new page, and a list that was made longer there can be thrown back to its start.

**Evidence:** Run with a copy of the helper in states.test.ts, interval 20 ms, 160 planned entries: the overview asked 19 times in 400 ms before the late failure and 0 times after it. Then searching was switched off elsewhere: the page still said 'Suche ist an' and showed 'Suche ausschalten'. After visibilitychange the menu said 'Probelauf', the card still 'Die nächste Suche startet gleich'. The case with grown = false is only derived. Before the correction there was no such catch.

**Suggestion:** In pager(): const visit = visits; and in the catch: if (visit === visits) grown = page &gt; 1; Tried: 19 looks before and after, sign and card are right. All tests in states, page and controls pass with all four fixes together.

**Second opinion (confirmed):** Own test with a copy of the helper from states.test.ts, interval 20 ms, 160 planned entries. With the second part loaded, I held back the request for the third, opened the overview and let the old request fail. The overview looked 19 times in 400 ms before that and 0 times after it. When searching was then switched off elsewhere, the menu still said 'Suche ist an'. After visibilitychange the menu said 'Probelauf', but the card still said 'Die nächste Suche startet gleich'. I also ran the other direction, which the reviewer had only derived: a list with 100 rows on the page of a second app fell back to 50 rows when the old request of the first app failed. The cause is that the catch in next() sets grown without checking whether the same page is still open. It is rare: it needs a hanging or failing server, a list that is already longer, and leaving the page in that moment. A click in the menu repairs it.

**Suggestion of the second opinion:** In next(): const visit = visits; grown = true; try { const answer = await load(page + 1); if (answer.mark === first.mark) append(answer); else { await restart(); page = 1; } } finally { if (visit === visits) grown = page &gt; 1; }. This also solves 3 (a). Tried: both directions are right, and states, page and controls tests pass.

</details>

<details>
<summary><b>2.</b> The message that 'Suche ausschalten' has failed still gets lost if the look fails first, or if someone clicks 'Noch einmal versuchen'</summary>

**Place:** src/web/public/app.js:309-311 (attempt) and 186 (error page)

**What happens:** The correction keeps the message only if it was already stored when the error page appears, and only if one waits. (a) The worker hangs. A look that is already on its way fails first and shows the error page, then search.off fails. The button is gone and the error page has no such button, so the message is neither shown nor stored. As both requests wait for the same 20 seconds, this happens whenever the click falls into a look that is already waiting. (b) The message was there, then the error page came, and the user clicks the only button on it. That calls show() without stay, which empties failures. In both cases the normal card comes back without a word, although the app is still being searched. The comment at failures promises that the message stays until the button is pressed again or another page is opened. The state beside the menu is right.

**Evidence:** Two runs with the stand-in server. (a) search.off held back, overview answers 503, error page, then search.off answers 503, then overview is good again: no message in the card, sign 'Suche ist an'. (b) Message in the card, one failed look, click on 'Noch einmal versuchen', good overview: no message, sign 'Suche ist an'. The existing test covers only the order button first, look second, without a click.

**Suggestion:** In attempt(), remember at the click: const \[visit, isInMain\] = \[visits, main.contains(button)\]; and in the catch: if (isInMain &amp;&amp; visit === visits) failures.set(place, text); renew() then puts it beside the button or drops it. For the error page: onclick: () =&gt; show({ stay: true }). Tried: the message is there in both cases. All tests in states, page and controls pass with all four fixes together.

**Second opinion (confirmed):** Own test of both cases. (a) search.off held back, the overview answers 503 and the error page appears, then search.off fails, then the overview is good again: no message in the card, and the menu says 'Suche ist an'. In attempt() the button is no longer connected and findPlace finds nothing on the error page, so failures.set is never reached. With a hanging worker this is a likely order, because both requests end after the same 20 seconds (worker-client.ts:37) and the look started first. (b) Message in the card, a failed look, click on 'Noch einmal versuchen', good overview: the message is gone, because show() without stay empties failures. This contradicts the comment at failures. The effect is small: the error page itself says that the worker does not answer, the state beside the menu is right, and the card still offers 'Suche ausschalten'.

**Suggestion of the second opinion:** In attempt(), at the click: const \[visit, isInMain\] = \[visits, main.contains(button)\]; and in the catch: if (isInMain &amp;&amp; visit === visits) failures.set(place, text). For the button on the error page: onclick: () =&gt; show({ stay: true }). Tried: the message is there in both cases, the focus goes to the heading after a good answer and stays on the button if it fails again. states, page and controls tests pass.

</details>

<details>
<summary><b>3.</b> Two more cases in which a list that is not longer no longer looks again by itself</summary>

**Place:** src/web/public/app.js:367 (restart in next) and 164 (timer of again)

**What happens:** (a) If the plan has changed since the list was loaded, 'Weitere anzeigen' starts the list again with its first 50 entries and says so. grown stays true all the same, so this short list is never refreshed again until something in the menu is clicked. While searches run, this is the usual case for someone who reads for some minutes and then asks for more, because each search changes the plan. It is not the case decided on purpose, since the list is not longer. (b) Someone presses 'Weitere anzeigen', the server hangs, they switch to another tab for more than 10 seconds and come back before the request fails. The timer has ended while the page was hidden, the return only calls look() because grown is still true, and after the failure nothing starts a new timer.

**Evidence:** Runs with interval 20 ms. (a) 19 looks in 400 ms before, then another mark in the answer: 50 rows, 'Die Liste hat sich inzwischen geändert', after that 0 looks. (b) 0 looks in 400 ms after the failure, with still only the first part loaded. (a) is older than the corrections, (b) is a gap in the new one.

**Suggestion:** (a) In next(): else { await restart(); if (visit === visits) grown = false; } with visit from finding 1. The note about the changed list then goes away with the next look, after up to 10 seconds. (b) In the timer, check grown before the visibility: if (!isCurrent() \|\| turn !== turns) return; if (slowly &amp;&amp; grown) again(true); else if (!slowly \|\| document.visibilityState === 'visible') void show({ stay: true }); Tried: 19 looks in both cases.

**Second opinion (confirmed):** Own test of both cases, interval 20 ms. (a) 19 looks in 400 ms before. After an answer with another mark the list was back at 50 rows with the note 'Die Liste hat sich inzwischen geändert', and then there were 0 looks. This is not the case decided on purpose, because the list is short again. The mark of the plan contains the number of due searches and that of the history the newest search (handlers.ts:145 and 154), so each search changes it. One correction to the text: a short list is refreshed every 10 seconds while searches run, so this mostly happens when asking for a third part after reading the second one for some minutes. (b) Page hidden for longer than the interval while 'Weitere anzeigen' was pending, shown again, then the request failed: 0 looks afterwards, still 50 rows. This is rarer than (a). In addition, if the restart itself fails, grown also stays true with only the first part loaded: 0 looks in my test. The reviewer's fix for (a) does not cover that.

**Suggestion of the second opinion:** (a) The try/finally from number 1 with page = 1 after restart(). It also covers a failed restart. (b) In the timer: if (!isCurrent() \|\| turn !== turns) return; if (slowly &amp;&amp; grown) again(true); else if (!slowly \|\| document.visibilityState === 'visible') void show({ stay: true }). Tried: the looks go on in all three cases, and states, page and controls tests pass. Side effect of (a): the timer is already running, so the note about the changed list disappears after anything between 0 and 10 seconds, possibly before it is read. If it should stay, it has to be remembered until another page is opened, like failures (not tried).

</details>

<details>
<summary><b>4.</b> On the page 'Verbindungen', the focus still moves to the wrong app if two have the same name</summary>

**Place:** src/web/public/app.js:848-850 (connections), 809 (hints) and 206-210 (placeOf)

**What happens:** Only the cards of the overview got data-app. 'Verbindungen' is also filled again by itself while a check is running. With two apps called 'Radarr', someone moves with the keyboard to 'Löschen' in the second card. When the check ends, the focus is on 'Löschen' in the first card. Enter then asks '„Radarr“ löschen?', which looks the same for both, and confirming deletes the wrong connection with its history and waiting times. It needs two apps with the same name, the keyboard and a check that ends at that moment. The cards under 'Hinweise' have the same gap, but there it is only about opened examples.

**Evidence:** Run with two connections named 'Radarr', scan state from running to done: focus before on the second 'Löschen' \[false, true\], after the refresh on the first \[true, false\]. That the window then deletes the first one follows from removeConnection(connection) of that card. I did not press it.

**Suggestion:** In connections(): { class: 'card', 'data-app': connection.id }, and in hints(): { class: 'card', 'data-app': app.connection.id }. Tried for 'Verbindungen': the focus stays in the second card.

**Second opinion (confirmed):** Own test with two connections named 'Radarr' and a check that ends, using the real timer of 1.5 seconds. The focus was on the second 'Löschen' before and on the first one after the refresh. I also did the step the reviewer had not done: pressed the focused button and confirmed. The window only says '„Radarr“ löschen?', asks for no password, and the request sent was connections.delete with the id of the first app. Equal names are allowed, and the form suggests 'Radarr' for every new Radarr. It needs two equal names, use by keyboard and a check that ends in exactly that moment, so it is rare, but the wrong connection with its history and waiting times would then be gone. For the cards under 'Hinweise' I only read the code: the same gap, with a very small effect.

**Suggestion of the second opinion:** In connections(): { class: 'card', 'data-app': connection.id }, and in hints(): { class: 'card', 'data-app': app.connection.id }. Tried: the focus stays in the second card and the id of the second app is sent. states, page and controls tests pass. Naming the address in the question of removeConnection would also help with equal names (not tried).

</details>

## What was checked, even without a finding

<details>
<summary>Vanished files</summary>

Both corrections solve the cases they were made for. In 40 random runs (40 to 150 movies, 21 to 60 files vanishing one by one over 10 minutes to 10 hours, one restart at a random moment) the searches always stopped, the number shown was always the full loss, and no search went out after the alarm.

Run and right:
- 20 lost files go on, 21 stop.
- The same 20 files vanishing twice count once.
- After a confirmed loss, 20 further files do not add up with the confirmed ones, and the 21st stops again.
- All 16 tests 'files that vanish' pass on the unchanged code.

Right by reading:
- Files that come back one by one: what is back leaves the count at the next check, and each item is read again before its search anyway.
- Upgrades: a file that is only being replaced leaves the count as soon as a check sees the new one, so normal replacing does not add up to a false alarm.
- Movies that are deleted or no longer monitored leave the count. If they are monitored again while the file is still missing, they count as simply missing. I took that as the user's wish, not as a finding.
- Repeated whole checks: after each check, a missing file is no longer among the known ones, so the same file does not start another one. I found no endless loop.
- Clock: a jump of more than a day forgets the up to 20 files noted before it. That follows from using the server clock, so I do not report it.
- Sonarr counts episodes, not files. A file with several episodes counts several times, which errs on the safe side.

Cost with 200,000 known items: about 64 ms to read the list, 17 ms to save it and 68 ms to note a loss. That is harmless per check or search.

Not checked: real Radarr or Sonarr, Linux, two programs with the same data (only read), the whole test suite, dev/prove-tests.ts and the type check. The source in my copy is back to its original state, my test files are removed and nothing is left running.

</details>

<details>
<summary>Log, page and texts</summary>

Read completely: app.js, shared.js, login.js, start.ts, guard.ts, the page part of test/browser.ts, the changed style rules, the changed texts in both languages, and the code behind them.

Right:
- passOn: run with a slow reader and 6000 lines. Each of the 1169 gaps had its note, also at the end of the stream.
- requireOwnFolder: refuses a foreign folder and a foreign link, by reading and by its test with imitated rights.
- Timers: several of them in one turn lead to one look only. The timer that goes on while a list is longer makes no requests and ends with the page or the next filling.
- 401: always becomes login\_required, so the failed stop is noted for the login page. The token was dropped on every 401 before as well, so nobody is signed out more often. Error answers without a text in 'error' no longer give 'undefined'.
- login\_not\_stored fits both forms and says the same in both languages.
- 'Wartezeiten neu beginnen' loads the list again. The message moves neither between cards of the overview nor away after one failed look.
- KONZEPT.md:61 and 69, SICHERHEITSKONZEPT.md:101 and the hint about seasons match the code. The page says 'kurz nacheinander' where the documents say 24 hours. That is vague, not wrong.
- test/browser.ts: the worker uses only setInterval, so closing a page does not end its timers. I found no test that now hides something.

Not counted as a finding: if a proxy with its own login answers the login form itself with 401, the form now says 'Bitte melde dich neu an.' instead of 'Da ist etwas schiefgegangen.' Neither text helps there.

With all my fixes together, states, page and controls pass. On the unchanged start.ts and guard.ts, 'the start' in start.test.ts and unwritable pass. app.js is restored, my test files are removed, and nothing is left running.

Not checked: a real browser, screen readers, a real proxy, Linux, the type check, dev/prove-tests.ts, the whole suite, and searcher.ts and store.ts, which are outside my area.

</details>
