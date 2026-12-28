# Round 21: corrections from round 20

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions: page and worker, each with its tests.

|  |  |
|---|---|
| Start | Dec 28, 12:08 (CET) |
| Duration | 2:03 h |
| Findings | 4, of which 4 were justified |
| Agents | 4, 2:23 h in total |
| Reasoning | level xhigh, 0:09 h of pure thinking time |
| Tool calls | 99 |
| Prompts | [prompts/round-21](../../prompts/round-21/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Page

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | After a click that failed during the update, a page that cannot show the new answers stays broken and never loads itself again | medium | confirmed as **low** |
| 2 | The test "the time that is left counts down by itself" fails by chance | medium | confirmed |
| 3 | Past times of day still follow the clock of the server, so one card now mixes two clocks | low | confirmed |

<details>
<summary><b>1.</b> After a click that failed during the update, a page that cannot show the new answers stays broken and never loads itself again</summary>

**Place:** src/web/public/app.js:138

**What happens:** The overview is open while Retrievarr is being updated. Someone clicks "Jetzt prüfen" (or switches a search off) at that moment and gets "antwortet nicht". This entry stays in `failures`. After the update, the old script gets an answer that it cannot show, which is the very case followUpdate was made for. The overview then only says "Da ist etwas schiefgegangen. Näheres steht im Log." with "Noch einmal versuchen". The error beside the button is no longer visible, but `failures` keeps it, because renew() deletes nothing while the page is broken. So `failures.size > 0` blocks the reload for good, and "Noch einmal versuchen" does not help either. Only another menu entry or F5 does. Before this correction, the page loaded itself again here.

**Evidence:** Experiment in pruefer-8/test/mine.test.ts, test A: overview open, scan.start answers 503, click on "Jetzt prüfen", then answers with version 9.9.9 without `search.used`. Result with r2: the page says "ÜbersichtDa ist etwas schiefgegangen. Näheres steht im Log.Noch einmal versuchen" and page.left is \[\], also after a click on "Noch einmal versuchen". Only after changing to #/plan did 'reload' appear. The same without the failed click (test A2) reloads at once. The same test A against src-vor-e24 reloads as well.

**Suggestion:** If the page itself could not be built (no Problem from the server), nothing beside a button is visible any more, so nothing can be lost. In the catch of show(): `if (!(error instanceof Problem)) failures.clear();`. The next look then reloads. I tried this: test A reloads, and states.test.ts still passes. A test and an entry in prove-tests.ts for it would be useful.

**Second opinion (confirmed as low):** Reproduced against r2. I opened the overview, let scan.start answer 502 to a click on "Jetzt prüfen", then let the overview answer 502 for a while, then sent version 9.9.9 without search.used. The page stays at "Da ist etwas schiefgegangen ... Noch einmal versuchen" and page.left is \[\]. Without the click it reloads at once, and src-vor-e24 reloads in both cases, so this is a regression.

The cause is as described. followUpdate runs before the page is built and sees failures.size &gt; 0. The page then breaks, and renew() with isBroken deliberately keeps the entry. "Noch einmal versuchen" uses stay: true, so it does not clear it either.

I lowered the severity because several things must coincide: a click that fails during the short update, a new version whose answers the old page cannot show, and nobody opening another page afterwards. Someone was at the device just then. F5 or any menu entry helps, and only the page is affected, not the searches in the worker. If the old page can still show the new answers, the error stays visible beside its button and the missing reload is intended.

**Suggestion of the second opinion:** The proposed line in the catch of show() is right: `if (!(error instanceof Problem)) failures.clear();`. I tried it: the scenario reloads, and states.test.ts (45) and page.test.ts (18) pass.

Do not simply ask whether an error is visible at the moment. After a look that failed only because the server was away (a Problem), the message has to come back beside its button. The test "what went wrong stays beside its button" demands that.

Add a test (failed click, then an answer with a new version that lacks a field) and an entry in prove-tests.ts that removes the line. The existing entry that searches for "    failures.clear();\n" with four spaces still matches only once.

</details>

<details>
<summary><b>2.</b> The test "the time that is left counts down by itself" fails by chance</summary>

**Place:** test/states.test.ts:369

**What happens:** `bun run test` or `bun run check` before the release turns red now and then, although nothing is wrong. The test for the calendar on the server's day sets the clock forward and back. After that, compareClocks sometimes leaves `ahead` at -0.5 ms (half of the 1 ms that the answer took). In the new part at noon, `checked` lies exactly three days back and the clock stands still. So the page first says "Geprüft vor 2 Tagen" and five seconds later "vor 3 Tagen". It is therefore built again, and `querySelector('section') === built` is false.

**Evidence:** The whole unchanged file failed in 3 of about 17 runs, always in this test. With only the two tests involved (-t "begins with the day that it is\|the time that is left"), 7 of 25 runs failed in UTC and 4 of 10 in Pacific/Auckland. With extra output in my copy, each failure showed: AHEAD 86400000, AHEAD -0.5, SEEN \["Geprüft vor 2 Tagen…","Geprüft vor 3 Tagen…"\]. All runs with AHEAD 0 passed.

**Suggestion:** Do not put `checked` exactly on the edge of a day, for example `const checked = noon - 3 * DAY - 3_600_000;`. With this, 25 of 25 runs of the two tests passed.

**Second opinion (confirmed):** Reproduced, and it is more frequent than reported. The unchanged states.test.ts failed in 7 of 12 whole runs, and in 4 of 14 further runs in which I only added output of `ahead`. The two tests alone failed in 8 of 25 runs.

The cause is confirmed. In the runs with output, this test failed exactly when `ahead` was -0.5 after the calendar test had set the clock back. With -0.5 pinned, it failed in the one whole run I made.

The finding is incomplete. A second test fails for the same reason: "the page names the oldest check, and none as long as an app was never checked" (states.test.ts line 531, `old = Date.now() - 3 * DAY`). It expects "Geprüft vor 3 Tagen" and gets "Geprüft vor 2 Tagen". It failed in 2 of the 12 whole runs, in 2 of 30 runs together with the calendar test, and in 11 of 30 with -0.5 pinned.

The product itself is not harmed by half a millisecond. But the check before the release turns red at random.

**Suggestion of the second opinion:** The proposed change to line 369 alone is not enough, because the second test stays unstable. There are two ways, and I tried both.

(a) Tests only: move both dates off the edge of the day. Line 369: `const checked = noon - 3 * DAY - 3_600_000;`. Line 531: `const [now, old] = [Date.now(), Date.now() - 3 * DAY - 3_600_000];`. With -0.5 pinned: 0 of 20 runs of the three tests failed, and 3 of 3 whole runs passed.

(b) At the root, in compareClocks: take exactly 0 if the clocks fit together, as it was before the correction: `ahead = least > 2000 || most < -2000 ? (least + most) / 2 : 0;`. With unchanged tests: 0 of 30 runs of the three tests failed, and 5 of 5 whole runs passed. The strings that prove-tests.ts replaces in this line stay valid.

(a) is the smaller change just before a release. (b) also protects future tests.

</details>

<details>
<summary><b>3.</b> Past times of day still follow the clock of the server, so one card now mixes two clocks</summary>

**Place:** src/web/public/words.js:31

**What happens:** The clock of the server is two hours ahead of the device, and the last check of an app has failed. In the same card, the notice says "Zu sehen ist der Stand vom 28.12.2026, 13:22" and below it "Nächster Versuch: 11:33", while the clock on the wall says 11:23. The state shown seems to come from the future, and the next try seems to lie before it. The history also shows a search from one minute ago as 13:22. Only clock() and turn() convert to the clock of the device, moment() does not. Before the correction, both times in the card came from the same clock and fitted together.

**Evidence:** Experiment B in pruefer-8/test/mine.test.ts (setClock +2 h, pause not\_checked, checkedAt one minute ago, next in ten minutes). With r2: device 11:23, "Geprüft vor 1 Minute", "Zu sehen ist der Stand vom 28.12.2026, 13:22.", "Nächster Versuch: 11:33", and in the history "28.12.2026, 13:22". With src-vor-e24 in the same experiment: "Stand vom … 13:25" and "Nächster Versuch: 13:36", which fit together. moment() is used in olderResult (words.js), in pastRow and in the events of the account page (app.js).

**Suggestion:** `export const moment = (time) => dateTime.format(here(time));`. `here` is declared further down as a const, which is fine because moment is only called later. day() stays as it is, because release dates do not come from the clock of the server. Add the notice with olderResult to the test about the two clocks.

**Second opinion (confirmed):** Reproduced. With the server two hours ahead and the device at 11:30, the same card says "Geprüft vor 1 Minute", "Zu sehen ist der Stand vom 28.12.2026, 13:29." and "Nächster Versuch: 11:40". With the server five minutes ahead it says "Stand vom ... 11:34" at 11:30, so a time in the future. The history does the same (11:34 for a search that was a minute ago).

In src-vor-e24, both times of the card came from the server's clock and fitted together, so the mixture is new. It also contradicts the rule of correction (4) that times of day are shown in the clock of the device.

Low is right. It only shows if the clocks of server and device differ by minutes or more, and only the display is affected, no search and no countdown.

**Suggestion of the second opinion:** The proposed fix is right: `export const moment = (time) => dateTime.format(here(time));`. I tried it: the card then says 11:31 and 11:42 at 11:32, and the history says 11:31. states.test.ts and page.test.ts pass. `ahead` is known on the history and the account page too, because both call look() before they show times. `day()` should stay as it is.

Extend the test about the two clocks by the notice with olderResult, and add an entry in prove-tests.ts that turns `here(time)` in moment back into `time`.

</details>

## Worker

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | dueAgain reads the clock a second time after the plan, so a new release whose turn comes in between is missed once | low | confirmed |

<details>
<summary><b>1.</b> dueAgain reads the clock a second time after the plan, so a new release whose turn comes in between is missed once</summary>

**Place:** src/worker/searcher.ts:196

**What happens:** The plan is built with one reading of the clock, and plan.ts dueAgain then gets a later one. If a new release stops being new between the two (a few milliseconds, more with a large library or a slow server), the plan still leaves it out as too new, while dueAgain no longer counts it among the new ones. So nobody sees it. The worker then rests the full ten minutes although something is due, and the overview shows a later date or 'nothing due' until its next look. The effect is small: such a search starts at most ten minutes late, in very rare cases, and no limit or waiting time is broken. Before the correction, one single plan gave the date, so this gap did not exist. It is not a reason to hold the release.

**Evidence:** x/race.ts in my folder uses a clock that moves on by 1 ms with every reading and one film whose turn comes at a chosen reading. With the turn at reading 8, the old version gives 'waiting' (tries again at the next step), the new one gives 'idle' with a rest until +600009 ms. At all other readings tried (1 to 30), both behave the same. With the real clock and 60,000 episodes (x/race2.ts), the median gap between the two readings was 4 ms, and 9 of 40 overviews gave a date after the turn of the new episode, when that turn was placed 0 to 156 ms after the question.

**Suggestion:** Use one moment for both. The smallest change is in plan.ts dueAgain: choose the new releases with a little margin, for example isFresh(entry, settings.freshDays, now - 60\_000). One whose turn has just come is then in the part that is looked at, the first look finds it due, and the function returns now. Alternatively, let plan() and dueAgain() take the same `now` as a parameter.

**Second opinion (confirmed):** I could not refute the mechanism, but its effect is close to nothing. It is no reason to hold the release.

Code: Searcher.dueAgain (searcher.ts 196-200) builds the plan with one this.now() and passes a second, later one to plan.ts dueAgain. A release whose turn T lies between the two is still new for the plan, so it is in neither due nor waiting. For dueAgain it is no longer new, so it is not in 'young' or 'turns'. Nobody looks at it unless another new release of the same season is there. Searches that become due in the gap are safe: they stand in waiting and give a date that has already passed.

Reproduced: race.ts with the turn at clock reading 8 gives 'waiting' in the old version and 'idle' with a rest until +600009 ms in the new one. All 14 other readings I tried behave alike in both versions. race2.ts with 60,000 episodes: 13 of 40 overviews missed the turn, but only because it was deliberately placed 0-156 ms after the question. With 5,000 episodes it was 2 of 40.

How likely it is: the worker rests until exactly T or for ten minutes, whichever is first. So it is only hit if a look falls into the last milliseconds before T by chance. I measured the median gap in the worker: about 1 ms with 500 items, 3 ms with 5,000, 10 ms with 20,000 and 33 ms with 60,000. With one look every ten minutes, that is roughly 1 in 570,000, 200,000, 60,000 and 18,000 per new release.

Consequence: one search starts at most ten minutes late, after a wait of days (14 in the experiments). REST caps it, and no limit or waiting time is broken. An open overview shows a later date or 'nothing due' for one look, and asks again after ten seconds.

It is still a real, small regression: the old version took the date from a single plan. The fix is tiny, so it can go in now or later.

**Suggestion of the second opinion:** Let the plan remember the moment it was made for, instead of the 60-second margin. The margin only hides the second reading.

plan.ts: add `readonly at: number` to Plan and return `at: now` from buildPlan.
searcher.ts: pass `plan.at` instead of `this.now()` to dueAgain in Searcher.dueAgain, and add `at: this.now()` to the empty plan that is returned without a library.

This covers the worker and the overview, because handlers.ts already passes its own plan. No call in the tests has to change.

I tried it in a separate copy (pruefer-9/x/fixproj): the case at reading 8 gives 'waiting' again, and race2 misses 0 of 40. tsc reports nothing, and plan.test.ts (45), searcher.test.ts (109) and robust.test.ts (14) pass.

A regression test can use a clock that moves on by 1 ms with every reading, with one film whose turn comes between the two readings.

</details>

## What was checked, even without a finding

<details>
<summary>undefined</summary>

I read app.js, words.js, charts.js and shared.js completely, plus test/states.test.ts, test/browser.ts and the new entries in dev/prove-tests.ts, and compared them with src-vor-e24.

Tests that I ran:
- The whole states.test.ts, unchanged, about 17 times. That includes the time zones UTC, America/Los\_Angeles, Asia/Kolkata and Pacific/Auckland (set through PowerShell, because Git Bash does not pass TZ on). It failed by chance in 3 of these runs, always in the same test (finding 2).
- The same file with a shifted clock: across midnight on 31 December from several starting points, just after New Year, and on the days when the clocks change in Berlin. All of these passed. For this I used a copy with my own clock, in which the line from finding 2 was already corrected.

Own experiments with the page's scripts in the test browser:
- A click that fails during an update.
- An update with an answer that the old page cannot show.
- A server that is two hours ahead.
- A logout that fails during an update.
I ran the same experiments against the old state for comparison.

Followed only by reading, nothing wrong found:
- The click counter goes back to zero on a login redirect, an exception and two clicks at once, and every request ends after 30 s.
- A reload loop would need the first request to fail after every single load.
- Answers in another order, slow answers, sleep, and a device clock that is corrected while the page is open are put right with the next look at the latest.
- The countdown, ring, "ago", next try and "again from" use the right clock.

I also looked at pictures of 7502 and 7504 in Edge and saw nothing wrong there. One thing is the same as before and therefore not a finding: the message beside "Abmelden" (logout failed) is not in `failures`, so an update still reloads it away.

</details>

<details>
<summary>undefined</summary>

RESULT: nothing here speaks against the release. One tiny, real inaccuracy is listed below.

WHEN AND HOW OFTEN IT SEARCHES: unchanged.
- I ran the old searcher (src-vor-e24) and the new one side by side on 7 random libraries. They had the same data, the same start time and one step a minute, for 16 days (4 libraries) and 12 days (3).
- The searches were identical to the minute, and the number of requests to the app was the same every time (for example 938/938 and 1075/1075).
- buildPlan gave exactly the same due, skipped, loading and waiting lists as before in all 420,000 random libraries.
- From reading the code: limits, waiting times, store.begin, the rest of ten minutes after a pause and the emergency stop are not touched. An error while the date is worked out now becomes the pause own\_error.

IS THE DATE RIGHT: I compared dueAgain with my own slow calculation, written separately, over the same 420,000 libraries.
- They covered films and seasons, reasons switched off, freshDays 0 to 90, seasonFrom 2 to 50, items being loaded or queued, remembered attempts with other counts and causes, several seasons per series, bundled and packed false, files shared by several episodes, and dates exactly on each other. 120,000 of them also had dates in the future.
- For one fixed moment the date was never too late.
- It was too early in 9 of 300,000 libraries without future dates. The one I printed was a new episode that is being loaded and shares its file with another one. With wrong future dates it was early more often. From an early date the next look always moved on, after 5 more looks at most, and it never got stuck.

TIME (this fast computer):
- 5,000 new films: about 10 ms.
- 60,000 episodes with 50 to 200 running seasons: 20 to 140 ms, on top of about 200 ms for the plan itself.
- 60,000 episodes with a new one in every season: about 1.1 s.
- 200,000 hostile episodes: about 3.5 s.
- It is computed with every overview while nothing is due, and once per worker step that ends with "nothing due". It runs on the only thread, so the overview and the emergency stop can wait that long, which does not matter in realistic cases.
- MOST\_LOOKS cut the date short only with 500 running seasons that all have at least 5 old gaps, all searched within six days (0.3 days shown instead of 1.0). With 50 to 200 running seasons the date was exact.
- It cannot run for ever: every look moves to a later date, and the number of looks is limited.

YEAR 9999: .NET's largest date (9999-12-31T23:59:59.9999999Z) is read as exactly LAST\_DATE and stays valid. Year 0001 stays valid as well. The dates calculated from these still fit into the check in protocol.ts.

TESTS: plan, robust and searcher pass here (45, 14 and 109), and the type check shows no errors. The new tests use fixed random numbers or fixed clocks. The one with a time limit took 4.8 s of its 40 s. I found none that depends on chance or the time of day. I read the new entries in prove-tests.ts but did not run them again.

</details>
