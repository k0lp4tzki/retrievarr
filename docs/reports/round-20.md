# Round 20: corrections from round 19

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions: page, worker and tests.

|  |  |
|---|---|
| Start | Dec 28, 11:07 (CET) |
| Duration | 39 min |
| Findings | 13, of which 13 were justified |
| Agents | 6, 1:16 h in total |
| Reasoning | level xhigh, 0:15 h of pure thinking time |
| Tool calls | 197 |
| Prompts | [prompts/round-20](../../prompts/round-20/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Page

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A page opened in the middle of an update never loads itself again and keeps running the old scripts | medium | confirmed as **low** |
| 2 | The reload after an update throws away the error beside the switch, and does not wait for an emergency stop that is under way | medium | confirmed as **low** |
| 3 | For Sonarr, the countdown to nextFresh can run towards a search that does not come, and then jumps by days | medium | confirmed as **low** |
| 4 | With a wrong clock in the device, the countdown and the time below it now contradict each other | low | confirmed |
| 5 | One slow answer moves the countdown by half of the time it took, although both clocks are right | low | confirmed |

<details>
<summary><b>1.</b> A page opened in the middle of an update never loads itself again and keeps running the old scripts</summary>

**Place:** src/web/public/app.js:140

**What happens:** The two containers are updated one after the other, as in Unraid. While only the worker is new, someone opens or reloads the page. The old web container serves the old scripts, and the page says 'Die beiden Container haben verschiedene Versionen. Bitte aktualisiere beide.' They update the second container and leave the tab open. Ten seconds later the first successful answer arrives from the new version. `version ||= answer.version` takes that as the version this page came from. The old scripts then stay with the new answers until someone reloads by hand, which is the case the correction was meant to prevent. The same happens if the first look failed with worker\_gone or offline during the restart.

**Evidence:** test/zz-clock.test.ts, test D, in my folder. The page starts with 503 other\_version, then the server answers with version 9.9.9. Output: 'D old scripts, new server 9.9.9, own version 0.4.0 left \[\]', so location.reload was never called. The comment above `version` says 'The version of the server that this page came from', but it is really the version of the first successful answer.

**Suggestion:** Let the page carry its own version instead of learning it from the first answer. For example, the web server writes it into app.html as a data attribute on body, or it is a constant in the scripts that a test compares with VERSION. Then compare answer.version with that. Add a test that starts with other\_version.

**Second opinion (confirmed as low):** Reproduced. The page starts with 503 other\_version, then version 9.9.9 answers, and `left` stays \[\]. `version ||= answer.version` takes the version of the first successful answer, not that of the scripts. The flow is plausible: worker updated first, page opened, the page asks to update both, second container updated, back to the tab.

Low rather than medium for three reasons. It needs one order only (worker before web) and a page opened or reloaded inside that window. A page that was already open before the update reloads correctly, even if looks fail in between. The effect is old scripts with new answers until someone reloads by hand; whether anything visible breaks depends on the later version. Nothing on the server is affected.

**Suggestion of the second opinion:** The proposed fix (a version constant in the scripts or in app.html) needs a guard. If a proxy in front keeps serving old scripts despite no-store, a constant in the scripts would differ after every reload, and the page would reload in an endless loop. This is by reasoning, not tested.

Simpler, and free of that loop: in `look()`, add `catch (error) { version ||= 'unknown'; throw error; }`. If the first look fails, nobody knows which server the scripts came from, so the next successful look reloads once. This covers other\_version, worker\_gone and offline alike and needs no constant to maintain. I tried it in my copy: test D then reloads, and states, page and flow tests all pass. If a constant is preferred, remember in sessionStorage for which version the page has already reloaded, and do it only once per version. Add a test that starts with other\_version.

</details>

<details>
<summary><b>2.</b> The reload after an update throws away the error beside the switch, and does not wait for an emergency stop that is under way</summary>

**Place:** src/web/public/app.js:143

**What happens:** During an update the worker is away for a moment. Someone clicks the switch to turn the search off and gets 'Der Teil, der mit Radarr und Sonarr spricht, antwortet nicht.' beside it. By design this message stays until the button is pressed again or another page is opened, so that someone who was not watching still learns of it. Up to ten seconds later the worker is back with the new version. The page reloads and the message is gone, while the search is still on. The condition only looks at stopFailure, not at `failures`. It also ignores requests under way: stopEverything clears stopFailure first, so a look that returns while the stop is unanswered reloads the page, and a warning that the stop did not get through could no longer appear.

**Evidence:** test/zz-reload.test.ts in my folder. A: with the same version the message stays and left is \[\]. With version 9.9.9 the message is still there and left is \["reload"\]. B: with the answer to search.stop held back, left is already \["reload","reload"\]. The existing test for the reload only covers an open dialog, a failed emergency stop and a page with fields.

**Suggestion:** Also require `failures.size === 0` and that no action started by a button is running, for example with a counter in `attempt`. The reload then follows with a later look, once the message is gone. Extend the test by both cases.

**Second opinion (confirmed as low):** Part A is reproduced: with the same version the message stays, with 9.9.9 it is still there and `left` is \["reload"\]. This contradicts the comments at `failures` (stays until the button is pressed again or another page is opened) and at `compare` (no warning may be lost).

It is low because the click has to fail within the short time of an update. After the reload the switch and the sign beside the menu truthfully still show that the search is on, so only the explanation is lost.

Part B is reproduced only with an answer held back artificially. In practice it is nearly harmless. An answer with the new version can only come when both containers are new, and a stop sent to the old web container has failed by then, which shows the warning and blocks the reload. What remains is a stop and a look at almost the same moment, handled by a healthy new worker. After the reload the page shows whether the stop is active.

**Suggestion of the second opinion:** No counter in `attempt` is needed. Add `&& failures.size === 0 && !state.querySelector('button')?.disabled` to the condition. The button in the state box is disabled exactly while a stop is under way. The reload then follows with a later look. Tried in my copy: A and B no longer reload, and states, page and flow tests pass. Extend the reload test by the message at the switch and by a held stop.

</details>

<details>
<summary><b>3.</b> For Sonarr, the countdown to nextFresh can run towards a search that does not come, and then jumps by days</summary>

**Place:** src/worker/plan.ts:154

**What happens:** Default settings. Episodes 1 to 3 of a season are missing and were searched one by one yesterday. Episode 4 is missing and was released 11 days ago. The page counts down three days to the moment when episode 4 is no longer too new. At that moment it is the fourth open episode, so all four become one search for the whole season. That search has to wait until seven days after the last search of the other three. Nothing is searched, and the countdown jumps from zero to three more days. Before this correction the page showed the right day here, because it only used nextDue.

**Evidence:** test/zz-season.test.ts with the real searcher and the stand-in Sonarr. 'day 0.00 idle due 0 waiting 3 nextDue day 6.00 nextFresh day 3.00 =&gt; page counts to day 3.00', then 'day 3.00 idle due 0 waiting 1 nextDue day 6.00 nextFresh none =&gt; page counts to day 6.00', then the only search on day 6.00. nextFresh looks at the single episode only, while toSearch() uses the largest `rested` of the whole season.

**Suggestion:** For Sonarr, work out nextFresh from the search that the episode will belong to. For example, build the searches once more with `now` set to the end of the freshness, and take the due date of the search that contains the episode, at least that moment. Add this case to plan.test.ts.

**Second opinion (confirmed as low):** Reproduced with the real searcher. The page counts to day 3, nothing is searched, the countdown then jumps to day 6, and the only search comes on day 6. plan.ts works out nextFresh from the single episode, while toSearch uses the largest `rested` of the season it joins. This is exactly what correction (2) promised to avoid.

Low rather than medium: only the display is wrong. No search is lost, early or late, and the worker only looks once too often. It also needs a library in which nothing is due, a season that reaches seasonFrom exactly with the new episode, and other episodes of it searched within the last seven days.

**Suggestion of the second opinion:** The proposed fix is not enough, because the new episode also postpones the search of the others. Tested: episodes 1 to 3 searched 3, 2 and 1 days ago, episode 4 fresh until day 3. nextDue is day 4, so with a corrected nextFresh (day 6) the page would count to day 4, but the search comes on day 6.

Better is to find the first moment at which the plan really holds something. If nothing is due, set `at` to the earlier of the first waiting date and the first end of freshness, build the plan with now = at, and repeat until `due` is not empty. Use that one date for both the page and #nextDate. In both scenarios this gave day 6 from the start, after 3 rounds. It only runs when nothing is due; put a limit on the number of rounds. Add both scenarios to plan.test.ts.

</details>

<details>
<summary><b>4.</b> With a wrong clock in the device, the countdown and the time below it now contradict each other</summary>

**Place:** src/web/public/words.js:35

**What happens:** The countdown goes by the clock of the server, but isToday, clock, turn and ago in words.js still go by the clock of the device. If the device is one day ahead and the next search is in 25 hours, the card says '1 Tag' in big letters and below it only '11:13', without a day, as if it were today. If the device is three hours ahead, a check that has just ended reads 'Geprüft vor 3 Stunden' beside a countdown that is right. Before the correction the countdown and the time below it used the same clock.

**Evidence:** test/zz-clock.test.ts, test E. Device one day ahead: \["Nächste Suche","1 Tag","11:13"\] and 'Geprüft vor 1 Tag' for a check one second old. Device 3 h ahead: "00:59:59" and 'Geprüft vor 3 Stunden'. words.js lines 35 and 61, and app.js line 889, use Date.now().

**Suggestion:** Keep the difference between the clocks in one place that words.js can read too, for example serverNow in shared.js. Use it in isToday, in ago and in findingRow.

**Second opinion (confirmed):** Reproduced. Device one day ahead: '1 Tag' with only '11:17' below it, and 'Geprüft vor 1 Tag' for a check one second old. Device three hours ahead: '00:59:59' with a time of day that has already passed on that device, and 'Geprüft vor 3 Stunden'. The same happens if the clock of the server is the wrong one.

The texts themselves were like this before. What is new is the contradiction, because only the countdown was corrected. It needs a clock that is wrong by hours, so low is right.

**Suggestion of the second opinion:** Using serverNow in isToday and ago would repair the missing day and 'vor 3 Stunden', but not the time of day. With a clock three hours off, the page would still show '00:59:59' and a time that does not fit the clock the user sees.

Simpler and complete: convert the dates of the server into the time of this device before writing them, for example `clock(until - ahead)` and `t('scan_done', Math.min(...checked) - ahead)`, and the same for nextTry and in findingRow. words.js stays as it is. Tried in my copy for the first two: all three cases of test E then fit together, and the existing tests pass.

</details>

<details>
<summary><b>5.</b> One slow answer moves the countdown by half of the time it took, although both clocks are right</summary>

**Place:** src/web/public/app.js:139

**What happens:** The server is busy and an answer takes 20 seconds. The time in it was written at the end, not halfway, so the page believes the clock of the server is 10 seconds ahead. The countdown jumps by 10 seconds and jumps back with the next look. Every answer that takes longer than about four seconds can do this. If the computer falls asleep between question and answer and the answer still arrives, the error is half of the sleep: with 8 hours the page showed 04:59:59 instead of one hour, until the next look. Before the correction, a slow answer did not change the countdown.

**Evidence:** test/zz-clock.test.ts, test F. After an answer that took 20 s, the true time left was 8.994 h (08:59:39) and the page showed 08:59:49. After 8 h, one hour was left and the page showed 04:59:59. One look later both were right. The comment says that less than the uncertainty is no difference, but the code compares with a fixed 2000 ms, however long the answer took.

**Suggestion:** Take the time of the round trip into account: only treat it as a difference if Math.abs(difference) &gt; 2000 + (Date.now() - asked) / 2. If the round trip was very long, keep the previous value of `ahead`.

**Second opinion (confirmed):** Reproduced. After an answer that took 20 s, the page shows 08:59:49 instead of 08:59:39. After 8 hours asleep it shows 04:59:59 instead of one hour. One look later both are right.

The comment says that less than the uncertainty counts as no difference, but the code compares with a fixed 2000 ms. The effect is small: a few seconds for about ten seconds, and only for answers that take longer than four seconds, for example while a disk wakes up. The case with sleep needs the computer to fall asleep in the short moment between question and answer. It is only the display, so low is right, at the lower end.

**Suggestion of the second opinion:** Keep the known difference as long as the answer does not contradict it: `const [least, most] = [answer.now - Date.now(), answer.now - asked]; if (ahead < least - 2000 || ahead > most + 2000) ahead = (least + most) / 2;`

The true difference always lies between these two values, so no special case for long round trips is needed. It also keeps a real difference stable instead of recalculating it by some milliseconds with every look. Tried in my copy: both cases of test F are right at once, the test with a clock five minutes ahead still passes, and so do all states, page and flow tests.

</details>

## Worker

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | nextFresh is too early for Sonarr when the new episode joins a season that still waits for another episode | medium | confirmed as **low** |
| 2 | An error in #nextDate ends the whole worker, because it is thrown outside of the try block | low | confirmed |
| 3 | A release date at the end of the range makes the whole overview fail, and with it the page on which the connection could be removed | low | confirmed |

<details>
<summary><b>1.</b> nextFresh is too early for Sonarr when the new episode joins a season that still waits for another episode</summary>

**Place:** src/worker/plan.ts:158

**What happens:** Default settings (14 days, seasons from 4 episodes). One season has three open episodes that were searched or loaded one to two days ago, and episode 4 leaves its 14 days tomorrow. Nothing else is due. The page counts down to tomorrow. When the countdown reaches zero, nothing is searched: with episode 4, the four become one season search, and that waits until 7 days after the last search or download of any of its episodes. The countdown then jumps to 5 days later. This is what correction 2 was meant to prevent. Before the corrections the page showed day 5 here, which was much closer to the real day 6. The same happens with a season of two episodes that is open as a whole.

**Evidence:** pruefer-6/test/x-season.test.ts, with the real worker and the stand-in app. At the start: waiting E1 day 5, E2 and E3 day 6, nextDue = day 5, nextFresh = day 1. At day 1.003: due 0, waiting 'season E1,2,3,4' day 6, orders 0. The only search went out on day 6. The page takes Math.min(nextDue, nextFresh) (app.js, situation), so it shows day 1. In a simulation of 100 days with one weekly series and a download in the queue every 9 days (x-weekly.test.ts), 468 of 2326 hours with a countdown showed a date more than an hour too early because of nextFresh, by up to 2 days. With four series it was only 3 of 2344 hours. No real search is affected, only the date shown. The existing test for nextFresh only uses Radarr.

**Suggestion:** For Sonarr, ask the same code that builds the searches. For each season with a fresh episode, put the episodes that are fresh until then together with the open ones of the season, run them through inSeasons, and take max(end of the 14 days, due of the search that contains the new episode). A simpler and slightly cautious way: if the season would be searched as a whole, raise the date to the largest `rested` of its open episodes. Add a test with kind 'sonarr'.

**Second opinion (confirmed as low):** Confirmed with the unchanged r2 code. x-season.test.ts gives nextDue = day 5 and nextFresh = day 1 at the start. At day 1.003 nothing is due, 'season E1,2,3,4' waits until day 6, and the only search goes out on day 6. The cause is in plan.ts line 158: it takes the date of the single episode, while inSeasons/toSearch then puts it into a season search whose date is the largest `rested` of all its episodes. app.js `situation` takes Math.min(nextDue, nextFresh), so the page counts down to a search that does not come. The code before the corrections showed day 5 here, so for this case correction 2 made the date worse.

I lowered the severity from medium to low for these reasons:
- Only the displayed date is wrong. No search is lost, early or late, and the worker's shorter rest only costs one extra look at the plan.
- Several things must coincide: nothing at all is due, the season has 3 or more open episodes (or is open as a whole), one of them was searched or loaded in the last 7 days at another rhythm, and this season has the earliest date of all.
- I repeated the 100-day simulation. With one series, 468 of 2326 hours were wrong because of nextFresh, but only with an artificial download every 9 days. With four series it was 3 of 2344 hours.

The other 353 wrong hours with one series do not come from nextFresh; they remained after my fix. The one printed example is a countdown to nextDue that a later date replaced.

**Suggestion of the second opinion:** Let the code that builds the searches work out the date. For each season with fresh open episodes that are not loading:
1. Take only those whose 14 days end first. Later ones would push the date back wrongly.
2. Give them rested = max(end, rested) and due = max(end, due).
3. Put them together with the `wanted` episodes of that season through inSeasons.
4. Use the smallest `due` of the searches that contain one of the fresh ids.

Movies stay as they are. toSearch then gives the right date without a special rule.

I tried this in pruefer-6. The scenario gives nextFresh = day 6, plan.test.ts passes (43 tests), and the simulation has 0 wrong hours because of nextFresh (468 and 3 before). In the scenario the page would first show day 5 (nextDue of E1 alone) and then day 6, which is acceptable. Add a test with kind 'sonarr', because the existing one uses only Radarr.

</details>

<details>
<summary><b>2.</b> An error in #nextDate ends the whole worker, because it is thrown outside of the try block</summary>

**Place:** src/worker/searcher.ts:285

**What happens:** A step ends with 'nothing due'. Right after its plan was read, another program locks worker.db for more than 3 seconds, or a read from the disk fails. #nextDate reads the store again (credit, settings, attempts, queued), but only after the try/catch in step() has ended. step() is called with `void`, so this becomes an unhandled rejection and Bun ends the process with code 1. With src/start.ts, the page ends as well and everything stays off until someone starts it again. Before the corrections, nothing after the try block read the store, and the comment in start() says that exactly this must not happen ('An error in a timer would end the program'). The window is short: the time between two plans, about 0.1 s with a large library, each time nothing is due. An unsaved emergency stop is not at risk, because #nextDate never runs while stopped.

**Evidence:** pruefer-6/x/crash.ts starts the real Searcher and WorkerStore and takes a real 'BEGIN EXCLUSIVE' for 3.5 s between the plan of the step and #nextDate. Now: 'SQLiteError: database is locked ... at #nextDate (searcher.ts:292:46) at step (searcher.ts:285:78)', and the process ends with exit code 1. With src-vor-e12 and a lock of the same length: 'still alive after 6 s, state idle', exit code 0. There is no handler for unhandled rejections in src.

**Suggestion:** Work out the date inside the try block of step(), or catch errors in #nextDate and return Infinity, so that the usual ten minutes apply. Add a test with a store that throws on the second plan (the `meddle` option of the stage can do that).

**Second opinion (confirmed):** Confirmed by running x/crash.ts. With r2/src, 'SQLiteError: database is locked' is thrown at #nextDate (searcher.ts:292) from step (searcher.ts:285), and the process ends with exit code 1. With src-vor-e12 and a lock of the same length, the program is still alive after 6 s with exit code 0. step() is called with `void`, src has no handler for unhandled rejections, and start.ts ends the page as well when the worker ends with an error. The comment in start() says that exactly this must not happen, so it is a regression of correction 3.

It is very unlikely in practice. #nextDate runs directly after the plan inside the try block, with only microtasks in between. So the lock must begin during the calculation of one plan (milliseconds, perhaps 0.1 s with a very large library) and then last longer than the busy\_timeout of 3 s. A lock that begins earlier is caught as 'own\_error'. The database uses journal\_mode DELETE, so only an exclusive lock of another program blocks reads, and an ordinary backup that reads does not. With compose.yaml the containers restart by themselves (restart: unless-stopped). Only src/start.ts stays off. No emergency stop is lost, because #nextDate is not reached while stopped. Low is right.

**Suggestion of the second opinion:** Work out the date inside the try block, directly after `result = await this.#next(...)`, if the result is 'nothing due' and the step was not aborted. An error then becomes the usual 'own\_error' pause. I tried this in pruefer-6: crash.ts survives with 'search\_crashed' in the log and state 'paused', and searcher.test.ts passes (106 tests).

A tidier way is to let #next and #choose return the date from the plan they have just built. That also saves the second calculation of the same plan.

In addition, a `.catch` with a log entry at `void this.step(id)` in #stepAll would cover anything that is later added after the try block. Returning Infinity on an error, as the finding suggests, also works, but it hides the error unless it is logged. Add a test with a store that throws on the second plan (`meddle`).

</details>

<details>
<summary><b>3.</b> A release date at the end of the range makes the whole overview fail, and with it the page on which the connection could be removed</summary>

**Place:** src/worker/plan.ts:158

**What happens:** A hostile or broken app names '+275760-09-10T00:00:00.000Z' as releaseDate (or airDateUtc) of an item that has a file which is not good enough yet, and nothing else of it is fresh with an earlier date. nextFresh = release + 14 days is then larger than the check `time` allows (8.64e15). The answer to 'overview' is refused as a whole, also for all other apps. Overview, plan, history and connections all call look() first, so none of them opens any more, and nobody can delete this connection on the page. evaluate() in handlers.ts is there to prevent exactly that, but it does not cover the check of the output. Real Radarr and Sonarr cannot send this, because their dates end with the year 9999. That is why this is low.

**Evidence:** pruefer-6/test/x-date.test.ts: the overview gives 'Error: unfit answer, Invalid: invalid value: overview.connections\[\].plan.nextFresh'. The same test with src-vor-e12 and with r2-vor-0.4 returns a normal answer. The year 9999 works in all versions.

**Suggestion:** Limit the value where it is made, for example treat a nextFresh above 8.64e15 as null in buildPlan. Or let `date` in library.ts treat dates after the year 9999 as unknown, which protects every later sum as well.

**Second opinion (confirmed):** Confirmed with the real scanner, handlers and `execute`: '+275760-09-10T00:00:00.000Z' gives 'unfit answer, Invalid: invalid value: overview.connections\[\].plan.nextFresh'. The older copies in alt and alt0 answer normally, and the year 9999 works everywhere. The output check covers the whole answer, so all other apps are affected too. connections(), plan, history, open and hints in app.js all await look(), so none of them opens. This breaks the promise in the comment on evaluate() in handlers.ts ('must not break the pages: then nobody could remove it any more'). SECURITY-CONCEPT.md names infected devices on the home network as expected attackers, so a hostile answer is within its scope.

It stays low for these reasons:
- Real Radarr and Sonarr dates end with the year 9999, so only a hostile or badly broken app can send this.
- It only happens if no other open item of this app has an earlier fresh date. With one more new release the overview worked.
- It is not quite true that there is no way out. The settings page catches the error of look(). With 0 days for new releases, or weight 0 for the reason, the overview worked again in my test. Hardly anyone would guess that.
- No search and no data is affected.

**Suggestion of the second opinion:** Limit it at the border, in `date` in library.ts: treat everything outside the years that the apps can name as unknown, for example `Number.isNaN(ms) || Math.abs(ms) > 253_402_300_799_999 ? null : ms` (end of the year 9999). This protects every later sum with a date, not only nextFresh. I tried it in pruefer-6: the overview answers in all variants, and library.test.ts passes (28 tests). An item with such a date then counts as not new, which is harmless.

Optionally, also check the summary of each connection against its output shape inside evaluate(), so that a future unfit field affects only its own app. Add a test with this date for the overview command through `execute`, because calling the handler alone does not show the error.

</details>

## Tests

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | New searcher test fails by chance when the file needs more than 60 seconds to reach it | medium | confirmed |
| 2 | No test notices if the overview command stops passing on the counted searches or nextFresh | medium | confirmed as **low** |
| 3 | Most places that use the clock of the server can be lost unnoticed | medium | confirmed as **low** |
| 4 | Nothing tests that an update does not throw someone out of a long list | medium | confirmed as **low** |
| 5 | Three tests in states.test.ts fail right before midnight or on days when the clocks change | low | confirmed |

<details>
<summary><b>1.</b> New searcher test fails by chance when the file needs more than 60 seconds to reach it</summary>

**Place:** test/searcher.test.ts:523

**What happens:** 'is not looked at before something is due, and then at once' builds its movie with daysAgo(7 - 3 minutes) and daysAgo(14 - 3 minutes). daysAgo counts from the moment dev/sample.ts was loaded, but the stage clock starts at Date.now() when the test begins. Everything that ran before in this file eats into the 3 minutes, and the test only accepts 2 to 3 minutes. On a computer or runner about three times slower than this one, or a very busy one, the test fails although nothing is broken. In CI that blocks the merge. In a plain 'bun test' without --parallel, all files share one copy of dev/sample.ts, so the time of the files before counts as well.

**Evidence:** In a normal run on this computer the test was reached 19 s after the start of the file; the tests before it are mostly computing, not waiting. With NOW in dev/sample.ts moved back by 45 s it passes. With 61 s: 'Expected: between 120000 and 180001, Received: 118996'. With 200 s the state is no longer 'idle' and it fails too. Two small test files with a shared module showed that plain 'bun test' loads it once for all files, while --parallel loads it anew for each file.

**Suggestion:** Start the clock of this stage at the moment of the sample data: stage('radarr', movies(1, options).data, { clock: { now: Date.parse(daysAgo(0)), jumped: 0 } }). I tried this with NOW moved back by 200 s, and the test passes.

**Second opinion (confirmed):** Reproduced. In the file on its own, the tests before this one take 16.6 s here. With NOW in dev/sample.ts moved back by 45 s the test passes; with 61 s it fails (Received: 118995); with 200 s it fails at the state 'idle'. Module sharing also confirmed: two small files share one copy in a plain run, and each gets its own with --parallel.

The plain run is worse than reported: it does not fail by chance there. I ran arr, half-year, page, robust and searcher one after the other in one process with 'bun test --timeout=60000'. This test failed every bit as clearly without extra load (Received: 86004, so about 94 s had passed); the other 153 passed. A plain 'bun test' over everything therefore has to fail on this computer too. 'bun run test' and CI use --parallel, where the file has to be about 3.6 times slower than here. That is possible on a busy runner, but I could not measure it. Medium fits.

**Suggestion of the second opinion:** The suggested fix is right: stage('radarr', movies(1, options).data, { clock: { now: Date.parse(daysAgo(0)), jumped: 0 } }), plus importing daysAgo from dev/sample.ts. With NOW moved back by 200 s the test then passes, and it still notices the mistake it is there for (rest always ten minutes: Received 600000).

</details>

<details>
<summary><b>2.</b> No test notices if the overview command stops passing on the counted searches or nextFresh</summary>

**Place:** src/worker/handlers.ts:89

**What happens:** Corrections 8 and 2 are tested in plan.ts and on the page, but not in the handler that connects them. (a) If a later change passes the shown searches to buildCalendar again, or an empty list, the calendar plans too many searches for today after a refused search or after a connection was deleted and added again. (b) If nextFresh is null in the answer (line 87), the countdown says 'Nichts fällig' or runs to a later date although a new release gets its turn earlier. In both cases all tests stay green.

**Evidence:** I replaced store.searchTimes(connection.id, Date.now()) by store.broughtSince(connection.id, begin).map(({ at }) =&gt; at), then by \[\], and nextFresh by null. Each time flow, controls, switches, trouble, routes, page, robust and races all passed. half-year.test.ts calls overview({}) without days and only checks the shape of the answer. 'a search that is not shown takes its place away all the same' in plan.test.ts hands made-up dates directly to buildCalendar.

**Suggestion:** Add a test that goes through createHandlers on a stage. With 80 movies and one search refused with 400, overview({ days: \[now - HOUR, now + DAY\] }) has to give { searches: 0, grabbed: 0, planned: 49 }. With one movie released 4 days ago, plan.nextFresh has to equal searcher.plan(id).nextFresh. I tried both: they pass now and fail with the changes above. Add the two changes to dev/prove-tests.ts.

**Second opinion (confirmed as low):** Reproduced. With the shown searches passed in place of store.searchTimes, flow and robust stay green. With \[\] and nextFresh: null together, flow, controls, switches, trouble, routes, page, robust and races all stay green. nextFresh is otherwise only checked in plan.test.ts and with made-up answers in states.test.ts; half-year only checks the shape of the answer.

Low in place of medium: the program is correct today. A later mistake here would only change what is shown (an estimate for today, or a countdown that says 'Nichts fällig'). The searcher uses its own plan and limits, so nothing would be searched too often. Still worth closing, because it is cheap and corrections 2 and 8 only reach the user through these two lines.

**Suggestion of the second opinion:** The suggested tests work. I ran both through createHandlers on a stage: 80 movies with one search refused with 400 gives { searches: 0, grabbed: 0, planned: 49 }, and one movie released 4 days ago gives plan.nextFresh equal to searcher.plan(id).nextFresh. Both pass now. The first fails for the shown searches and for \[\], the second for nextFresh: null. Add all three changes to dev/prove-tests.ts (file COMMANDS).

</details>

<details>
<summary><b>3.</b> Most places that use the clock of the server can be lost unnoticed</summary>

**Place:** src/web/public/app.js:310

**What happens:** The test sets the server clock 5 minutes ahead and looks once, right after an answer. Three parts of correction 6 are not covered. (a) If the one-second timer goes back to Date.now(), the countdown is right after each look and wrong by the clock difference one second later, so it jumps back and forth every ten seconds. (b) If overview() goes back to dayStarts() without serverNow() (line 450), the calendar marks the wrong day as today when the two clocks are on different days. (c) If only a server that is ahead counts (Math.abs lost in compare), a device whose clock is fast shows a wrong countdown.

**Evidence:** I took each one back alone: setInterval(() =&gt; tick(main, Date.now()), 1000); dayStarts(); 'difference &gt; 2000' in place of 'Math.abs(difference) &gt; 2000'. states.test.ts passed completely each time. The entry 'the countdown believes the clock of the device' only changes serverNow() as a whole. No other test file gives the server a different clock from the page.

**Suggestion:** In states.test.ts, repeat the part with setClock for +5 and -5 minutes, wait until the text of the countdown has changed once, and expect 00:00:2x. Add a test with setClock(DAY) in which the days of the calendar move on by one. I tried both: they pass now and fail for (a), (b) and (c). Add the three changes to dev/prove-tests.ts.

**Second opinion (confirmed as low):** Reproduced. Each change alone leaves all 41 tests in states.test.ts green: tick(main, Date.now()) in the timer, dayStarts() without serverNow(), and 'difference &gt; 2000' without Math.abs. No other test file gives the server a different clock.

Low in place of medium: the code is right today, and a later mistake would only show on a device whose clock is more than 2 seconds off (for the calendar, only while the two clocks are on different days). Only the display would be wrong, never a search.

**Suggestion of the second opinion:** The suggested tests work; I tried them. With setClock of +5 and -5 minutes, wait until the text of the countdown has changed once and expect 00:00:2x: this fails for the timer change (00:05:29 and 'Gleich') and for the lost Math.abs. With setClock(DAY), the days have to move on by one: this fails for dayStarts(). That test has to look twice after setClock, because the page only learns the clock from the first answer and the days are worked out before it. Put the tests before 'the overview looks again by itself', since the shared page is closed there, and set the clock back in finally. Add the three changes to dev/prove-tests.ts.

</details>

<details>
<summary><b>4.</b> Nothing tests that an update does not throw someone out of a long list</summary>

**Place:** test/states.test.ts:416

**What happens:** Correction 7 promises that a page only loads itself again if nobody loses anything, 'no place in a long list' included. The test covers the open question, the stop that failed and the page with fields, but not the longer list. If '!grown' gets lost in compare(), someone who has loaded several parts of 'Als Nächstes' or the history and comes back to the tab after an update is thrown back to the beginning, and all tests stay green.

**Evidence:** I removed ' &amp;&amp; !grown' from the condition in app.js line 143: states.test.ts passed completely. dev/prove-tests.ts has entries for the dialog, the failed stop and the version, but none for this.

**Suggestion:** Add a test: open the plan, click 'Weitere anzeigen' until 100 entries are there, let the server answer with version '9.9.9', trigger visibilitychange, and expect page.left to be empty. I tried it: it passes now and fails without '!grown'. Add an entry to dev/prove-tests.ts.

**Second opinion (confirmed as low):** Reproduced. Without '&amp;&amp; !grown' in compare() all 41 tests in states.test.ts stay green, and no other test lets the page see a different version. The scenario is possible: coming back to the tab calls refresh(), with a longer list that calls look(), and that calls compare(), which would then load the page again.

Low in place of medium: the protection is there and works today. If it were lost, someone would lose their place in a list once per update, but no input and no data.

**Suggestion of the second opinion:** The suggested test works: with 100 entries loaded in the plan and version '9.9.9' in the answer, page.left stays empty now, and without '!grown' the test fails. If it uses the shared page 'german', it has to stand before 'the overview looks again by itself', and tidy up at the end: back to #/overview, an answer with the normal version, page.left emptied and german.instead('plan') taken back. Add the entry to dev/prove-tests.ts.

</details>

<details>
<summary><b>5.</b> Three tests in states.test.ts fail right before midnight or on days when the clocks change</summary>

**Place:** test/states.test.ts:348

**What happens:** (a) 'the time that is left counts down by itself' moves the time forward by 3 x 5 seconds and expects that nothing is built again. In about the last 17 seconds before midnight (UTC, because bun test uses that by default) the day changes in between, the calendar gets other names, and the test fails. (b) Only if TZ is set to a zone with summer time: 'moves on at midnight' (line 278) adds 24 hours in place of one calendar day. It fails in the first hour of the day with 25 hours and in the last hour before the day with 23 hours. (c) In that same first hour, 'each state says what goes on' (line 127) gets '1 Tag' in place of hh:mm:ss, because 23:59 is more than 24 hours away.

**Evidence:** I ran a copy of the file with a clock that starts at a given time. Start 2026-12-31T23:59:57Z and 23:59:59Z: (a) fails with 'Expected: true, Received: false'; starts at 23:58:50 and 23:59:01 pass. TZ=America/Los\_Angeles, start 2026-11-01 00:30: (b) and (c) fail. Start 2027-03-13 23:30: (b) fails.

**Suggestion:** (a) Compare only the .situation part, or wait for the next day first if less than a minute of this one is left. (b) Use new Date().setDate(new Date().getDate() + 1) in place of Date.now() + DAY. (c) Let SOON accept '1 Tag' as well.

**Second opinion (confirmed):** Reproduced with a copy of the file whose clock starts at a given time. (a) Under the default settings (UTC), starts at 23:59:46, 23:59:57 and 23:59:59 fail; 23:58:50, 23:59:30 and noon pass. That is a window of roughly 15 to 17 seconds a day. (b) With TZ=America/Los\_Angeles, 'moves on at midnight' fails at 00:30 on 2026-11-01 and at 23:30 on 2027-03-13. (c) 'each state says what goes on' fails at 00:30 on 2026-11-01 with '1 Tag'.

(b) and (c) need TZ set by hand and one particular hour on one or two days a year, because bun test otherwise uses UTC and no workflow sets TZ. In practice only (a) counts, and it is rare. Low is right.

**Suggestion of the second opinion:** The first suggestion for (a) does not work as long as the test compares the element itself: renew() replaces the whole page as soon as the calendar changes, so .situation is a new element too. I tried it, and it still fails at 23:59:46 and 23:59:57. Comparing only its content would no longer notice the entry 'every look builds the page again because time has passed'.

Better: run this part at a fixed noon. Before the loop, setSystemTime(noon) with noon = new Date().setHours(12, 0, 0, 0), look once with next: noon + 30\_000 and last: noon - 30\_000, remember that section, then move on to noon + i \* 5000 and compare with it. I tried this: it passes at every start time and still fails when the two tick calls in renew() are removed. The fixes for (b), setDate(getDate() + 1), and (c), SOON also accepting '1 Tag' (with \s, as in the other patterns), both work.

</details>

## What was checked, even without a finding

<details>
<summary>undefined</summary>

Read in full: the 0.4b diff, app.js, charts.js, words.js, shared.js, searcher.ts, plan.ts, summary() and overview in handlers.ts, and the overview part of style.css. I compared this with r2-vor-0.4 and src-vor-e12.

Tried in my own folder with the project's test browser and test stage:
- The page after an update: an error beside the switch, an emergency stop still on its way, and a page opened in the middle of the update.
- Device clocks 3 hours and one day off, and slow or interrupted answers.
- Three simulated runs of 7 to 16 days with a stand-in Radarr or Sonarr, logging what the countdown would show against what was really searched.

Going through state, pause, due, waiting, nextDue, nextFresh, fresh, next and last by reading, I found one combination where the countdown is wrong (the season case below). "Nothing due", "Any moment", "Why?" and the ring held otherwise. No endless reload is possible: files are served with no-store, and the version starts empty after each load.

Pictures with Edge: the light states at 1280 px, except that I took the emergency stop picture without opening it. Frames at 320 to 960 px (some stayed blank because of the picture timing, but each width showed at least one filled page, except 900 px). One dark state at 1920 px and one state with forced colours. I found no layout fault.

Not tried: a real browser going through a real update (the reload was observed only as the call to location.reload in the test browser), English pictures (texts only read), and dark at narrow widths.

</details>

<details>
<summary>undefined</summary>

I read all worker changes (searcher.ts, plan.ts, handlers.ts, store.ts, protocol.ts) and tried them out in &lt;workspace&gt;/pruefer-6, comparing with src-vor-e12 and in part with r2-vor-0.4.

**Real searches: no change found**
- `#slot`, `begin()` and the ten minutes after a pause are untouched.
- I compared old and new worker with steps of 15 s in six situations: 600 films due one every 30 s, the same films already searched by someone else, few films, waiting seasons with a new release every few minutes, new releases in the queue, and no space.
- The number of searches was the same in all six. There were never less than 12 minutes between two, never more than 5 per hour or 50 in 24 hours, and never the same item again before 7 days.
- searcher.test.ts (106 tests) and plan.test.ts (43) pass. half-year.test.ts passes with SEEDS=9100-9102 (6 tests, all limits and the emergency stop).
- Clock jumps of 3 min, 30 min, 3 days and 400 days back, and of 3 min, 3 days and 400 days forward, during a shortened rest gave no loop and no second search.

**How often the worker works out the plan or asks the apps**
- The timer of 15 s is the lower bound.
- Requests to the apps are the same in five of the six situations. If hundreds of items become due one after the other and someone else has already searched all of them, it is 2405 instead of 941 requests in 5.5 hours. That is bounded and harmless.
- The plan is worked out at most about 4 times as often (1152 instead of 288 times in 2 days, constructed case). A normal idle day has about 290.
- I found no state in which "nothing due" together with something due repeats without end.

**Time for the overview, 5,000 films and 60,000 episodes (median; r2-vor-0.4 / before the corrections / now)**
- Half of it open: 190 / 216 / 248 ms.
- All open and 30 % fresh: 261 / 266 / 267 ms.
- 10 % open: 93 / 124 / 119 ms.
- The corrections themselves cost next to nothing.

**Still wrong:** `nextFresh` for Sonarr seasons, an error thrown in `#nextDate`, and an extreme date in `nextFresh`. These are the three findings.

</details>

<details>
<summary>undefined</summary>

I read the correction diff, states/plan/searcher/theme/controls tests, browser.ts and all new entries of dev/prove-tests.ts. All five files pass in my copy.

The 54 new entries and the 7 changed ones, run one after the other: all noticed, each by the test it names. \[Sentence about the library of the owner removed.\]

I took back about 35 corrections or parts of them by hand, one at a time. Most were noticed; the relevant ones that were not are in the findings. For those I wrote trial tests, which pass on the current code and fail once the correction is lost.

I ran states.test.ts with a shifted clock: 31 December 23:58:50, 23:59:01, 23:59:57 and 23:59:59, 31 January, 28 February, and both days on which the clocks change in Los Angeles. The searcher file ran in Los Angeles; plan, theme and controls ran in Los Angeles, Kolkata and Auckland. Git Bash drops the TZ variable for Windows programs, so I set it through a Bun wrapper.

Not noticed either, but too small for a finding: the threshold of 2000 ms in the page and in the searcher, the "due" part of #nextDate, the German singular "Tag", the first tick in show(), and the CSS rule that shows .narrow on a phone.

I did not run the whole suite in parallel or on a slow computer. The failure in the first finding was simulated by moving the start time in dev/sample.ts. I changed nothing in r2. Its docs, release.yml and image.test.ts changed while I worked; that was not me. My copy still holds the helper folders \_mut and \_tmp.

</details>
