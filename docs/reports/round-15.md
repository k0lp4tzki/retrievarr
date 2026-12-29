# Round 15: a simulation that was made less strict

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions: does the simulation now hide errors, and does the program handle a changed clock correctly?

|  |  |
|---|---|
| Start | Dec 26, 22:50 (CET) |
| Duration | 52 min |
| Findings | 12, of which 12 were justified |
| Agents | 4, 1:17 h in total |
| Reasoning | level high, 0:05 h of pure thinking time |
| Tool calls | 128 |
| Prompts | [prompts/round-15](../../prompts/round-15/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## The loosened check

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A stale "met" lifts the daily limit: clock wrong once, set right, then back by 3 hours and a restart gives a second budget | high | confirmed as **medium** |
| 2 | The loosened isRecent hides a real error: an item is searched again after hours, although neither real time nor the clock justifies it | medium | confirmed |
| 3 | After the clock is set back by 500 days, the simulation searches almost nothing, so the path in question is hardly tested | low | confirmed |
| 4 | No test notices if noticeFuture sets "met" only once, although that stops all searches of a connection after two jumps back | low | confirmed |
| 5 | Deleting a connection while the clock is ahead forgets its searches, and the budget is new once the clock is right again | medium | confirmed as **low** |
| 6 | After the clock is set back, the rest of 7 days for something that was in the queue is lost at once | low | confirmed |

<details>
<summary><b>1.</b> A stale "met" lifts the daily limit: clock wrong once, set right, then back by 3 hours and a restart gives a second budget</summary>

**Place:** src/worker/store.ts: NOTICE / noticeFuture, used by searchTimes

**What happens:** noticeFuture sets met when a date lies in the future, but never clears it when the clock is right again. If the clock later goes back by a little more than an hour, the date is in the future again and the old met is used. That met is days or years old, so the search no longer counts for the hour or the day. Within one run the in-memory list #sent still protects the limit. After a restart it is empty and the full budget is given again. SECURITY-CONCEPT.md says that the limits hold even if someone changes the clock, and also after a restart. The simulation cannot see this: its limit check only looks at searches with the same number of starts or the same clock offset, and here both differ.

**Evidence:** Kept in loosened/.d/test/stale.test.ts, test 'limit': stage('radarr', movies(100).data, { settings: { perHour: 20, perDay: 10 } }); pass(HOUR); jump(-2\*DAY); pass(10\*MINUTE); jump(2\*DAY); pass(10\*MINUTE); jump(-3\*HOUR); later = await restart(); later.pass(3\*HOUR); expect(arr.commands).toHaveLength(10). Result: received 20. In an earlier run of the same history the 20 orders fell within 1.8 real hours. It is also 20 with a first jump of 30 or 500 days. Without the restart it stays at 10. With the fix below it is 10 in all cases.

**Suggestion:** Clear met as soon as the date is no longer in the future. In NOTICE: UPDATE t SET met = CASE WHEN at &gt; $soon THEN $now END WHERE (at &gt; $soon AND IFNULL(met, $soon + 1) &gt; $soon) OR (at &lt;= $soon AND met IS NOT NULL). I tried this: both histories pass, and so do 242 existing tests. Add the history above to trouble.test.ts.

**Second opinion (confirmed as medium):** Reproduced in my own copy of the unchanged source (loosened/.v/test/v.test.ts, perHour 20, perDay 10). The history gives 20 orders within 1.8 real hours, with a first jump of 2, 30 or 500 days. Controls: without the restart 10; with only -3h and a restart 10; with -2d, +2d and a restart 10. So the stale met is the cause. noticeFuture never clears it, and searchTimes uses it again once the date is more than an hour ahead. With the proposed NOTICE (.vfix) all these cases give 10, and plan, trouble, half-year and searcher pass (181 tests).

Why not high: by the letter of your scale a limit is broken, but it takes three clock changes plus a restart, and yields one extra budget. A simpler history does the same and this fix does not help there: pass(HOUR); jump(+2 days); restart; pass(3h) also gives 20 orders in 1.4 real hours, with the original and the fixed source. After a restart the program probably cannot tell that case from real time passing. So the sentence in SECURITY-CONCEPT.md that the limits hold even if someone changes the clock, also after a restart, is too strong in any case and should name a clock set forward plus a restart. The fix is still worth making, because here the clock ends behind the right time and the program has the information it needs.

</details>

<details>
<summary><b>2.</b> The loosened isRecent hides a real error: an item is searched again after hours, although neither real time nor the clock justifies it</summary>

**Place:** test/half-year.test.ts: isRecent and the event 'the clock was set'; cause in src/worker/store.ts noticeFuture and src/worker/plan.ts startOf

**What happens:** This is the same stale met, seen from the waiting time of 7 days. Example: search, clock back 30 days, clock right again, clock back 2 days. The clock is then earlier than at the search and only hours have passed, but the program counts from the met of the first jump and searches again. This is not the known limit, because the clock is never ahead of the right time. The test keeps its own met in the same way and never clears it, so it calculates the same wrong value and accepts the search. The version before used max(real time, clock - shown) and would have reported it.

**Evidence:** Directed: loosened/.d/test/stale.test.ts, test 'week': movies(1); pass(HOUR); jump(-30\*DAY); pass(HOUR); jump(30\*DAY); pass(HOUR/2); jump(-2\*DAY); pass(DAY); expected 1 order, received 2. With 500 days instead of 30, the second order came 2.5 real hours after the first.
Simulation: raise 0.003 to 0.03 for 'the clock was set' and run SEEDS=2 -t radarr. The loosened test passes. With met cleared once shown &lt;= clock.now + HOUR it fails: movie 8 was searched on day 43.18 at clock 1046.94, then the clock went -500, +2, +500 and back by 1 to 2 days twice, and it was ordered again on about day 44.4 at clock 1046.2.

**Suggestion:** Fix the program as in the first finding and sharpen the test with it. Use a function notice() that sets, for every search, met = shown &lt;= clock.now + HOUR ? null : (met ?? Infinity) &gt; clock.now + HOUR ? clock.now : met. Call it in the clock event and right after 'clock.now += between(1, 60) \* MINUTE'. With the fixed program this passed 16 seeds with ten times as many jumps, and seed 208048517732.

**Second opinion (confirmed):** Reproduced. Directed: search, -30d, +30d, -2d gives a second order 2.5 real hours after the first, and the same with 500 days. A single jump of -2d gives only 1 order. With the fixed NOTICE it is 1 order in all cases. The clock is never ahead of the right time here, so the documented limit does not cover it.

Simulation with jump probability 0.03, SEEDS=2, radarr: the loosened test passes, the sharpened one fails on movie 8. The diary confirms the cause: ordered on day 43.18 at clock 1046.94, then clock 546.94, back to 1049.39, then 1048.08 and 1046.18, and ordered again. With the fixed program the sharpened test passes for this seed and for sonarr 208048517732. So the loosened test copies the program's own error.

Two limits of the claim. It is the same root cause as the first finding, so one fix covers both. It is also rare: the other reviewer's logs show the sharpened test passing with the unchanged program for radarr seeds 5 to 10 and sonarr 11 to 13, so a directed test in trouble.test.ts is needed as well. Going back to the old isRecent is no solution: it also complains about the documented forward case, and in seed 2 it stops at a different movie (47).

</details>

<details>
<summary><b>3.</b> After the clock is set back by 500 days, the simulation searches almost nothing, so the path in question is hardly tested</summary>

**Place:** test/half-year.test.ts: collection(), released: between(-20, 500), together with the jump of 500 \* DAY

**What happens:** Nearly every item was released less than 500 days ago. After a jump of -500 days its release lies in the future, isFresh is true and it is left out. Whole stretches of a run then prove nothing about limits and waiting times. This is exactly the state in which met matters.

**Evidence:** I counted the orders of the 90 days, split by clock.jumped &lt; -400 days, with jump probability 0.03 (loosened/.d/test/hy-dead.test.ts). radarr seed 1: 71.7 days set back with 39 orders, 18.3 other days with 115. Seed 2: 41.3 days with 2 orders, 48.7 with 182. Seed 3: 85.0 days with 0 orders, 5.0 with 33. sonarr seeds 11, 12 and 13: 74.1, 8.1 and 86.2 days set back with 0 orders each. With released: between(-20, 2000), radarr seed 1 has 139 orders in 85.6 days set back and seed 2 has 116 in 78.0 days.

**Suggestion:** Use released: between(-20, 2000) in collection(). Six radarr seeds (1, 2, 3, 5, 6, 7) passed with that, with the unchanged and with the fixed program.

**Second opinion (confirmed):** The counts repeat exactly at jump probability 0.03. radarr 1: 71.7 days set back with 39 orders, against 18.3 other days with 115. radarr 2: 41.3 days with 2, against 48.7 with 182. radarr 3: 85.0 days with 0, against 5.0 with 33. sonarr 11 and 12: 74.1 and 8.1 days with 0.

It also happens at the normal probability 0.003: radarr 2 had 42.0 days with 1 order, seed 3 78.8 with 0, seed 5 52.8 with 1, seed 6 37.0 with 0, seed 7 62.5 with 16. Seeds 1, 4 and 8 were never set back that far. The cause is isFresh together with released between(-20, 500).

With between(-20, 2000), seeds 1 and 2 have 139 and 116 orders in the days set back, and both pass with the unchanged and the fixed program. This is a gap in test coverage, not an error of the program.

</details>

<details>
<summary><b>4.</b> No test notices if noticeFuture sets "met" only once, although that stops all searches of a connection after two jumps back</summary>

**Place:** src/worker/store.ts NOTICE, the part IFNULL(met, $soon + 1) &gt; $soon; missing test in test/trouble.test.ts

**What happens:** The program is right here, but the part that renews met when met itself lies in the future is not covered. With met IS NULL instead, a clock that is set back twice leaves met far in the future. The plan then calls the item due, begin refuses it every time (search\_held), and nothing else in this connection gets its turn until the clock reaches that date.

**Evidence:** Replace IFNULL(met, $soon + 1) &gt; $soon by met IS NULL. These still pass: plan, trouble, searcher and half-year, the 18 other test files except page and websites, the simulation with jump probability 0.03 for radarr seeds 1, 2, 3, 5 and sonarr seeds 13 and 14, and radarr 1, 2, 3, 5 with wider release dates.
This history finds it (loosened/.d/test/twice.test.ts): movies(1); pass(HOUR); jump(-100\*DAY); pass(5\*MINUTE); jump(-100\*DAY); pass(9\*DAY, 20\*MINUTE); expect 2 orders. The unchanged program gives 2, the changed one gives 1. With 100 movies and a restart, the changed program logs search\_held again and again with 100 searches due and 0 used.

**Suggestion:** Add this history to 'a clock' in trouble.test.ts.

**Second opinion (confirmed):** Reproduced with met IS NULL in place of IFNULL(met, $soon + 1) &gt; $soon (loosened/.vonce). plan, trouble, half-year and searcher all pass (181 tests). races, states, switches, robust and library pass too, except one test that fails only because my copy has no README.md; it fails the same way with the unchanged source. The simulation at probability 0.03 passes for radarr 1 and 2 and sonarr 13.

The history search, -100d, -100d, 9 days gives 2 orders with the unchanged program (the second after 169.3 hours) and only 1 with the mutation. The program is right today; only the test is missing. The line is about to be changed for the first finding, so the test should be added with it. I did not repeat the search\_held observation with 100 movies.

</details>

<details>
<summary><b>5.</b> Deleting a connection while the clock is ahead forgets its searches, and the budget is new once the clock is right again</summary>

**Place:** src/worker/store.ts: remove(), the conditions at &lt; now - DAY and at &gt;= now - DAY

**What happens:** remove() keeps only the searches of the last 24 hours by the present clock. If the clock is ahead by days at that moment, none is kept. After the clock is set right and the connection is added again, the full daily limit is available once more. The concept says that the limit holds for a changed clock and for a connection that was deleted and created again. Strictly this is a broken limit. I rate it medium because someone has to delete the connection just while the clock is wrong.

**Evidence:** loosened/.d/test/q.test.ts, last test, with perHour 20 and perDay 10: pass(HOUR) gives 10 orders; jump(2\*DAY); pass(5\*MINUTE); connections.remove, searcher.forget, scanner.forget; jump(-2\*DAY); restart({ settings, active: true }); pass(2\*HOUR). Result: 20 orders. The same history without the jump gives 10.

**Suggestion:** Keep by number and not by age, as the comment at KEEP\_ITEMS already argues: copy the newest 200 searches (the maximum of perDay) and trim spent by rowid. In a copy (loosened/.d2) with that change the result is 10 in both cases. I ran only this one test against it.

**Second opinion (confirmed as low):** Reproduced: 10 orders, clock +2d, delete, clock -2d, add again gives 20 orders within 1.5 real hours. Without the jump it is 10. The cause is the condition at &gt;= now - DAY in remove(), and the DELETE FROM spent next to it. If the connection is not deleted, the same clock history with a restart stays at 10, so the loss does come from remove(). The proposed change (.d2) gives 10.

I rate it low, not medium. Someone has to delete and add the connection exactly while the clock is days ahead, and gains one budget. If the clock simply stays ahead, deleting and adding gives 20 orders as well, and the proposed fix does not change that (measured with .d2: still 20). A clock set forward plus a restart does it without any deletion. So the fix closes only part of the gap, and the sentence in SECURITY-CONCEPT.md needs the exception either way. Keeping the newest entries by number is still cheap and matches the reasoning at KEEP\_ITEMS. Beyond this history and my other ones, .d2 was not tested against the full suite.

</details>

<details>
<summary><b>6.</b> After the clock is set back, the rest of 7 days for something that was in the queue is lost at once</summary>

**Place:** src/worker/plan.ts datesOf, latest(queued?.get(entry.id)); table queued in store.ts has no met; CONCEPT.md line 47

**What happens:** The dates in queued come from the program's own clock, but if they lie in the future they are simply dropped. Unlike attempts, they have no met. CONCEPT.md says that everything that was in the queue counts for the 7 days, and names only a clock that is set forward as an exception. The simulation does not check this rest at all, only whether something is in the queue right now.

**Evidence:** loosened/.d/test/q.test.ts: movies(1) with that movie in arr.queue; pass(7\*HOUR); arr.queue = \[\]; jump(-2\*DAY); pass(9\*DAY, 10\*MINUTE). It was searched 1.2 real hours after it was last seen in the queue. Without a jump it was 168.0 hours, with -3 hours it was 171.0.

**Suggestion:** Give queued a met as well, include it in NOTICE and use startOf for it in datesOf. Otherwise name this case in CONCEPT.md and SECURITY-CONCEPT.md.

**Second opinion (confirmed):** Reproduced with q.test.ts on the unchanged source: searched 1.2 real hours after it was last seen in the queue when the clock goes back 48 hours, against 168.0 hours without a jump and 171.0 with -3 hours. In datesOf, latest() drops queued dates that are more than an hour ahead, and the queued table has no met. The comment there gives a reason only for the dates of the app, not for the program's own.

CONCEPT.md line 47 promises the 7 days for everything that was in the queue and names only a clock set forward as an exception, so the text is wrong for this case. The effect is small: one early search per item, still within the limits, and only for items that this program did not search itself within the week, because otherwise their attempt with met still protects them. Either add met to queued or name the case in the documents.

</details>

## A changed clock

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | An old "met" is never cleared: after a clock error that was put right, a later step back lifts waiting times and limits | high | confirmed |
| 2 | The limits do not hold if the clock is set forward and the program is restarted, or if a connection is deleted while the clock is ahead | high | confirmed |
| 3 | With a clock that is set back, items that were just in the queue or searched by the app itself are searched at once | medium | confirmed |
| 4 | The sentence about the clock under "Known limits" is not exactly true | low | confirmed |
| 5 | The protection against a missing disk forgets vanished files when the clock jumps by more than a day | low | confirmed |
| 6 | If the clock is set back during a search, the history says that no indexer was asked | low | confirmed |

<details>
<summary><b>1.</b> An old "met" is never cleared: after a clock error that was put right, a later step back lifts waiting times and limits</summary>

**Place:** src/worker/store.ts: NOTICE and noticeFuture (lines 66-68, 327), used by startOf in src/worker/plan.ts:103 and by searchTimes; copied into the simulation in test/half-year.test.ts (event 'the clock was set')

**What happens:** "met" is set when a search date is found to lie in the future. It stays in the row after the clock has been set right. If the clock is later set back again by a smaller step, the date is in the future once more, and the program takes the old "met", which now looks weeks old. The item is due at once, and after a restart the old searches no longer count for the limits. The step that triggers this is one BACKWARDS; without the earlier, already corrected error the same step does no harm. The loosened test cannot see it, because its own "met" follows the same rule. Rated high because the daily limit is exceeded; in practice it needs two clock errors, and for the limits a restart as well.

**Evidence:** bun test --timeout=100000 ./test/probe.test.ts
Probe A, one movie: search, clock -30 days for 30 minutes, then set right, 12 h later -2 days. It is searched at 0.02 h and again at 13.08 h. Control without the first error: searched once only.
Probe B, perDay 10: the same earlier error, then -6 h and a restart. 16 searches within 5.02 real hours. Control: 10.
Simulation: SEEDS=43001 JUMP=0.05 bun test --timeout=300000 ./test/hy-model.test.ts -t radarr. Movie 1 is searched on day 25.29 and again on day 30.07, right after a jump of -2 days (the +500 days came earlier, on day 28.79). SEEDS=42001 JUMP=0.02 with -t sonarr fails from the same cause. With the fix both seeds pass, probe A gives one search and probe B gives 10.

**Suggestion:** In noticeFuture, also run for searches, spent and attempts: UPDATE &lt;table&gt; SET met = NULL WHERE met IS NOT NULL AND at &lt;= $soon. Tried in fixed/src/worker/store.ts; the plan, trouble and searcher suites stay green (179). Price: if a clock keeps jumping to and fro, the wait starts again each time, so items wait longer, never shorter. Change the simulation in the same way (set search.met = null when search.shown &lt;= soon) and add probe A as a test.

**Second opinion (confirmed):** Repeated; I could not refute it. src/ is identical to the original in r2. Probe A: the movie is searched at 0.02 h and again at 13.08 h; without the earlier error it is searched once. My own variant (test/second.test.ts, tests '1 limits', perDay 10, 30 days wrong for 30 minutes, set right, then a step back and a restart) gives at most 10 searches in 24 real hours for -2 h, 16 for -6 h and 20 for -20 h. Without the earlier error, or without the restart, it is always 10. So the broken waiting time needs two clock errors, and the broken limit also needs a restart.

Simulation: SEEDS=43001 JUMP=0.05 with radarr passes in the loosened test (hy-loose) and fails in hy-model, where the test's own 'met' is cleared. SEEDS=42001 JUMP=0.02 with sonarr also fails in hy-model. So the loosened test does hide this error.

With the proposed line in noticeFuture, all my limit variants give 10, probe A gives one search, both seeds pass, and the plan, trouble and searcher suites pass (179, 0 failures). High only because the scale puts broken limits there and SECURITY-CONCEPT.md line 99 promises them after a restart with a changed clock. In practice it is rare. The fix is one line and worth making.

</details>

<details>
<summary><b>2.</b> The limits do not hold if the clock is set forward and the program is restarted, or if a connection is deleted while the clock is ahead</summary>

**Place:** src/worker/searcher.ts: #sent (memory only) and #slot; src/worker/store.ts: searchTimes and remove; SECURITY-CONCEPT.md lines 99, 150 and 161

**What happens:** After a forward jump, only #sent (uptime, in memory) protects the limits. A restart empties it, and the dates on disk then look days old, so the full daily budget is available again. Deleting a connection while the clock is ahead does the same: remove() keeps only searches of the last 24 hours by the wrong clock, and the new connection has another id in #sent. SECURITY-CONCEPT.md says "The limits hold even if someone changes it" and lists restarts, deleted connections and changed clocks without this exception. The simulation leaves the combination out on purpose ("era"), so no test shows it. The excess is one more daily budget for each such event. Rated high by the given scale; it is rare in practice.

**Evidence:** bun test --timeout=100000 ./test/probe.test.ts, with perHour 5 and perDay 10.
Probe C: +2 days and a restart gives 20 searches within 4.82 real hours. Controls: +2 days without a restart gives 10, a restart without a jump gives 10.
Probe I: +2 days, delete the connection, clock back to right, add it again: 20 searches within about 6 hours. Control without the jump: 10.

**Suggestion:** The least: state the exception in lines 99, 150 and 161, for example: "The limits hold if the clock is changed while the program is running. If it is set forward and the program is then restarted, or a connection is deleted while the clock is wrong, the searches before that no longer count." Better: store the uptime and a boot id (on Linux /proc/sys/kernel/random/boot\_id) with each search, and count by uptime as long as the boot id is the same. Price: two more columns and an upgrade of the database; a restart of the computer itself stays uncovered. Not tried.

**Second opinion (confirmed):** Repeated; I could not refute it. Probe C: +2 days and a restart gives 20 searches within 4.8 real hours with perDay 10. A jump alone or a restart alone gives 10. My variant with +25 h and a restart also gives 20. Deleting and adding the connection again at +2 days gives 20, whether or not the clock is set right afterwards; at 0 and at -2 days it stays 10 (test/third.test.ts).

It is less exotic than the finding says, because a correction is enough: the clock is 3 days slow, 10 searches run, the clock is set right, the program restarts, and 10 more run (20 in about 6 hours, last test in third.test.ts). A computer that starts without a correct clock can get there.

The excess is one more daily budget per event. The hourly limit is hardly affected (6 instead of 5 at the seam). SECURITY-CONCEPT.md lines 99, 150 and 161 promise the opposite without an exception, and the simulation leaves the combination out through 'era'. High by the given scale. If the author accepts the limit and states it in the documents, what remains is low. The better proposal (boot id and uptime) was not tried by either of us.

</details>

<details>
<summary><b>3.</b> With a clock that is set back, items that were just in the queue or searched by the app itself are searched at once</summary>

**Place:** src/worker/plan.ts: datesOf, function latest (drops every date later than now + 1 hour); table queued in src/worker/store.ts has no "met"

**What happens:** For its own searches, the program counts a future date from when it was noticed. For "last seen in the queue" it drops the date, although that one comes from its own clock and it could notice the change just as well. After a step back of more than an hour, an item that has just left the queue is no longer held for its 7 days. The same happens to searches noted by Radarr or Sonarr themselves; for those the code comment accepts it, but no document says so. CONCEPT.md line 47 promises "never searched again before 7 days" also for these searches and for everything that was in the queue, and names only a forward step as the exception. The simulation does not check the wait after the queue at all.

**Evidence:** bun test --timeout=100000 ./test/probe.test.ts
Probe D: the movie is in the queue for 30 minutes, then the queue is empty. Clock -2 days: searched after 0.58 h. Clock unchanged or only -2.4 h: nothing within 24 h.
Probe K: the app itself searched the movie on the same day. Clock -2 days: searched after 0.58 h. Clock unchanged: nothing within 24 h.

**Suggestion:** Give the table queued a "met" column as well (with ALTER TABLE for existing data), include it in NOTICE and use startOf for it in datesOf. For the date from the app, either name the limit in the documents or remember when the program first saw a future date. Add the wait after the queue to the check in the simulation.

**Second opinion (confirmed):** Repeated. Probe D: with -2 days, the movie that was just in the queue is searched after 0.58 h; with an unchanged clock, not within 24 h. Probe K gives the same for a search by the app itself.

The finding understates the first part. With only one movie, the step must be large (nothing at -4 h, searched at -7 h), because the old library still shows it as loading. As soon as other items are due, the program reads the queue again, and -2 h is already enough: searched at 0.15 h (test/second.test.ts, tests '3 queue', others 5). At -0.5 h nothing happens, which fits the tolerance of one hour in 'latest'.

CONCEPT.md line 47 promises 7 days for both cases and names only a forward step as the exception. For the queue it is a real error, because that date comes from the program's own clock. For the app's own date, the code comment shows it is a deliberate choice, so there only the document is wrong. The limits still hold. The harm is one early search per item, possibly a second release while the download client is away.

</details>

<details>
<summary><b>4.</b> The sentence about the clock under "Known limits" is not exactly true</summary>

**Place:** SECURITY-CONCEPT.md line 161; the same statement in CONCEPT.md line 47

**What happens:** Three points are wrong or missing. (1) "while the program is running": it happens just the same if the clock is set forward while the program is off. (2) "The limits hold even if someone changes it" is false together with a restart or a deleted connection (finding 2). (3) Only setting the clock forward is named, but setting it back can also cause an early search (findings 1 and 3).

**Evidence:** Probe F in test/probe.test.ts: the movie is searched at 0.02 h, the program is ended, the clock is set +8 days, the program starts again: searched again at 0.52 real hours. For the other two points see probes A, B, C, D, I and K.

**Suggestion:** For example: "Waiting times and limits follow the clock of the server. If it is set forward by days, whether the program is running or not, something that was searched only recently can be searched again. If it is set back, this can happen to what was searched by the app itself or was in its queue. The limits hold as long as the program is not restarted and no connection is deleted in between." Correct CONCEPT.md line 47 in the same way.

**Second opinion (confirmed):** All three points are right. Probe F: searched at 0.02 h, program ended, clock +8 days, program started: searched again at 0.52 h, so 'while the program is running' is too narrow. 'The limits hold even if someone changes it' is disproved by probe C and by my variants of finding 2. A step back can also cause an early search (probes A, D and K). CONCEPT.md line 47 has the same gap.

The proposed text should follow whatever is fixed: after the fixes for findings 1 and 3, only the app's own searches would remain as the case for a step back.

</details>

<details>
<summary><b>5.</b> The protection against a missing disk forgets vanished files when the clock jumps by more than a day</summary>

**Place:** src/worker/searcher.ts: #examine, filter Math.abs(now - at) &lt; LOST\_WITHIN

**What happens:** Vanished files are added up over 24 hours by the clock. If the clock jumps by more than a day in either direction in between, the first part is dropped and is also no longer among the files that should be there. A disk whose files vanish in two parts around such a jump then does not stop the searches, and its titles are searched as missing. SECURITY-CONCEPT.md line 101 promises a stop at more than 20 files within 24 hours. This needs a clock jump at exactly the wrong time, so it is rare.

**Evidence:** Probe H in test/probe.test.ts: 60 movies with files, 15 vanish, a few minutes later 15 more, then 3 hours pass. Without a jump: 30 counted as lost, 1 search in all. With +2 days in between: 0 counted as lost, 16 searches. With -2 days: 0 counted as lost, 15 searches.

**Suggestion:** Measure this span by uptime while the program runs, or keep the vanished files for one more check when a jump is noticed (the clock and the uptime have moved by different amounts since the last step). Otherwise name it under "Known limits".

**Second opinion (confirmed):** Repeated with probe H and with my own steps (test/second.test.ts, tests '5 jump'), with 15 + 15 vanished files. At 0, +20 h and -20 h: 30 counted as lost, 1 search. At +25 h: 0 lost, 16 searches. At -25 h: 0 lost, 15 searches. So the boundary is one day, as claimed. The cause is Math.abs(now - at) &lt; LOST\_WITHIN in #examine; the first part is then also missing from the saved files.

It contradicts SECURITY-CONCEPT.md line 101. But the jump must fall between two parts of the same disk failure, each with at most 20 files, and the limits still slow the searches down. Low is right.

</details>

<details>
<summary><b>6.</b> If the clock is set back during a search, the history says that no indexer was asked</summary>

**Place:** src/worker/searcher.ts: #wasAsked (entry.lastSearch &gt;= started) and #follow, which then calls store.notAsked

**What happens:** The app notes the start of the search before the change and the time of the search after it. The second date is then earlier than the first, and the program concludes that no indexer was asked. The history shows the wrong outcome, and the attempt is not counted, so the wait after the next search is shorter than it should be. The 7 days are still kept.

**Evidence:** Probe J in test/probe.test.ts: a search of 3 minutes with 3 working indexers, clock -4.8 h after 2 minutes. Outcome "no\_indexer", count 0. Without the change: outcome "done", count 1.

**Suggestion:** Compare with the date of the last search that was known before this one: if it has changed at all, the app has asked. Or leave the outcome open if the clock and the uptime have moved by different amounts since the search began. Not tried.

**Second opinion (confirmed):** Repeated, and a much smaller step than the reported 4.8 h is enough. A search of 3 minutes, clock set back after 2 minutes: at -5 minutes, -60 minutes and -5 h the outcome is 'no\_indexer' with count 0. At 0 and -1 minute it is 'done' with count 1. At -7 h it is 'unknown' with count 1, because of LONGEST\_SEARCH (test/second.test.ts, tests '6 back'). So any step back that is longer than the rest of the search triggers it, even an ordinary time correction.

It applies only if the search loaded nothing, because #wasAsked is asked only then. The effect is one wrong line in the history and one step less in the waiting times (7 instead of 14 days next time). The 7 days and the limits hold. This was shown with the stand-in app, not with a real Radarr or Sonarr. The proposal was not tried.

</details>

## What was checked, even without a finding

<details>
<summary>The loosened check</summary>

The author's conclusion holds only in part. Seed 208048517732 itself is the documented known limit: the old check fails it, the new check passes it, and so does my stricter check. But "met" in the program can be stale, and the loosened test copies that staleness. This hides a real error that the old version could still report. The same error also breaks the daily limit after a restart.

How I checked:
1. **Reading:** I compared startOf, noticeFuture, datesOf, begin, searchTimes and remove with isRecent and the "met" update in the test. The rule for "met" is the same in both, apart from the test noticing up to one step (an hour at most) earlier.
2. **Directed histories:** I wrote them with test/stage.ts. They are quoted in the findings and are kept in loosened/.d/test (stale, q and twice .test.ts).
3. **Three variants of the simulation:** before, new, and "sharp", which forgets "met" as soon as the date is no longer in the future. I ran them with jump probability 0.003 and 0.03.
   - With 0.03, "sharp" fails on the unchanged program for radarr seed 2, and "new" passes it. "Before" also fails seed 2, but earlier and on another item.
   - "Sharp" passed on the unchanged program for radarr seeds 1 and 3 to 10 and sonarr 11 to 13.
   - With a one-line fix in noticeFuture, "sharp" passes for radarr 1 to 10, sonarr 1 to 3 and 11 to 13, and seed 208048517732 with 0.003. So it gave no false alarm in these runs.
   - The fix also passes the plan, searcher, trouble, half-year, states, controls and library tests (242 pass).
4. **35 built-in errors in plan.ts, store.ts and searcher.ts:** I ran each against plan, trouble, searcher and the default half-year.
   - 22 were found and 13 survived.
   - By reading, five of the survivors change nothing that matters or are covered by a second check: startNoHour, datesCount0, noticeAll, timesNull0, beginPastOnly.
   - Two are found by the simulation with 0.03 and seed 2: noticeFuture without the table spent, and nextAttempt keeping the old met.
   - refusedLosesMet, refusedForgets and removeLosesMet also passed four seeds with 0.03. I did not show any harm from them.
   - rememberKeepsMet (the SQL twin of nextKeepsMet) was not run with more seeds.
   - noticeOnce does clear harm and no test notices it (see findings).

Not run: the page and websites tests against the built-in errors. One early run used --parallel with more than two workers. src and test in the copy are back to their original state.

</details>

<details>
<summary>A changed clock</summary>

All work was done in &lt;workspace&gt;/runde15/clock.

FAILED CASE: reproduced with the test before the change (SEEDS=208048517732, sonarr). Episode 110 was searched on day 74.35. The clock went -500 days on day 74.72 and +2 days on day 77.15, and the item was searched again after about 5.4 real days. No program restart shows in the diary between day 74.71 and the repeat. By its own rule (count from "met"), the program is right and the old test was too strict. The change to the test is right for this case, but the new model copies an error of the program (finding 1).

COULD IT HAVE KNOWN BETTER: yes. Searcher already measures uptime for the hour and day limits, but not for the items. A prototype of about 10 lines in uptime/ keeps the uptime of each search per item in memory. With it, seed 208048517732 passes even the OLD strict test. After +8 days without a restart there is 1 order after 6 real days instead of 2 (test/ahead.test.ts). The plan, trouble and searcher suites pass (179 of 179). Price: one map entry per searched item, and it is lost at a program restart (still 2 orders then). Surviving a restart would need the uptime plus a boot id on disk. Not tested: where uptime stands still, such as a paused virtual machine, items would wait longer.

SIMULATION: half-year with jump probability 0.02 instead of 0.003 (test/hy-loose.test.ts).
- Loosened test: radarr seeds 41001-41012 and sonarr 42001-42012 all pass. Seed 41009 failed once only because I renamed files during the run; it passed on repeat.
- Stricter model that forgets "met" once a date is no longer in the future (test/hy-model.test.ts): 9 seeds run, 2 failed (sonarr 42001 at 0.02, radarr 43001 at 0.05). Both come from finding 1. Both pass with the one-line fix in fixed/, which also passes 179 of 179 in the same three suites.

TARGETED PROBES: test/probe.test.ts, mostly with a control without the clock change. Run it with: bun test --timeout=100000 ./test/probe.test.ts

NO ERROR FOUND:
- Limits held across jumps as long as the program was not restarted and the connection not deleted.
- No second search went out while one was still running after a jump of +/-12 h (probe E): the program drops its own record, but no further order went out.
- No rest or check that never ends, and nothing left behind after 100 calm days in any passing run.

SENTENCE IN SECURITY-CONCEPT.md, line 161: not exactly true, see findings 2, 3 and 4.

For a short time I ran three processes at once instead of two.

</details>
