# Round 19: version 0.4 with its new overview

[← All review rounds](../review-rounds.md)

Four reviewers, four second opinions: what the page says and when, the numbers behind it, look and wording, and the tests.

|  |  |
|---|---|
| Start | Dec 27, 17:38 (CET) |
| Duration | 17:20 h |
| Findings | 26, of which 26 were justified |
| Agents | 8, 67:50 h in total |
| Reasoning | level xhigh, 0:15 h of pure thinking time |
| Tool calls | 270 |
| Prompts | [prompts/round-19](../../prompts/round-19/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Page

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | While waiting for the next search, the whole page is built again at almost every look (every 10 seconds) | high | confirmed as **medium** |
| 2 | The countdown runs towards a search that does not come, or names one in days although one is due now | high | confirmed as **medium** |
| 3 | The countdown ignores new releases that become due earlier, and the overview no longer mentions them | medium | confirmed |
| 4 | Whoever has the focus on a link in the card is thrown to the heading as soon as its number changes | medium | confirmed as **low** |
| 5 | An error of the switch stays beside it, even after switching has worked | medium | confirmed as **low** |
| 6 | With a clock that is wrong on the server or the device, the countdown is wrong by the same amount | low | confirmed |
| 7 | The ring is almost full from the start if this connection has not searched anything yet but the limits are used up | low | confirmed |

<details>
<summary><b>1.</b> While waiting for the next search, the whole page is built again at almost every look (every 10 seconds)</summary>

**Place:** src/worker/searcher.ts:225

**What happens:** The normal case: searching is on and the next search waits for the hourly pace. 'next' is calculated from now - os.uptime(), and uptime is coarse, so the same moment comes back a few milliseconds different at each look. 0.3 only showed '09:32', so nobody noticed. 0.4 writes the exact milliseconds into data-until and data-from/data-until of the ring. isEqualNode in renew() (app.js line 270) is therefore false, and main.replaceChildren replaces everything. Every 10 seconds selected text is lost and all nodes under the pointer are new. This defeats the purpose of renew(), and it affects all apps on the page as soon as one of them waits.

**Evidence:** Real Searcher with its default clocks, nothing happening, 'next' relative to the first look: 0, 2, 1, -1, -2, -2, -4, -5, -8, -8, -10, -13 ms. Real worker plus real page: 6 of 10 looks rebuilt the card in 0.4, 0 of 10 in r2-vor-0.4. With an uptime in whole seconds it was 10 of 10. I believe Bun reports whole seconds on Linux, but that is from memory and not tested. In a real browser (stub server with 0 to 12 ms of jitter) over 24 s: 0.4 rebuilt twice and the selected text was gone; the old page made 2 looks, 0 rebuilds, and the selection stayed. The existing test 'the time that is left counts down by itself' misses this because it always answers with the same 'next'.

**Suggestion:** Keep the strict #slot for the permission to search, but report a stable time in view(): use nextSlot(store.searchTimes(id, now), store.settings(), now), and the monotonic value only if it is later by more than about 2 seconds. Tried in a copy: 0 of 10 rebuilds with both kinds of uptime. Add a test in which 'next' differs by a few milliseconds between two looks.

**Second opinion (confirmed as medium):** Reproduced with the real Searcher on its default clocks, plus the real store, handlers and page scripts in the test browser. In 0.4, 7 of 10 looks rebuilt the card although nothing had happened. With an uptime in whole seconds it was 9 of 10. The same run in r2-vor-0.4 gave 0 of 10 both times. Cause confirmed: #slot() returns now + wait from two clocks that are read separately, and its exact milliseconds end up in data-until, so isEqualNode fails. I measured os.uptime() against Date.now() on this machine: it wanders by about -7 to +7 ms. That Bun reports whole seconds on Linux is not tested here either.

I lower high to medium because nothing is lost for good. Focus and opened details move to their counterparts, the numbers are right, and the CSS hover in the calendar does not depend on the old nodes. What remains is that selected text disappears about every 10 seconds, the highlight in the legend goes out until the pointer moves, and a click that falls exactly into the exchange is lost. This is the normal state while searching, and it defeats renew(), so it should be fixed before the release.

**Suggestion of the second opinion:** The proposed 2-second threshold works in the normal case. By my reading it still leaves the jitter after the server clock was set forward, because then the monotonic value is later by more than 2 seconds and is used again (up to 24 hours if the daily limit is used up).

More complete, for the display only: keep the difference between the two clocks in a field and renew it only when it has changed by more than 2 seconds. Then show max(nextSlot(store.searchTimes(id, now), settings, now), nextSlot(#sent, settings, elapsed) + difference). #slot() stays unchanged for the permission.

Tried in my copy: 0 of 10 rebuilds with both kinds of uptime, and one single value over 8 looks also after setting the clock by +5 and -5 minutes. searcher.test.ts still passes (104 tests). Add a test in which 'next' comes from the real clocks or differs by a few milliseconds.

</details>

<details>
<summary><b>2.</b> The countdown runs towards a search that does not come, or names one in days although one is due now</summary>

**Place:** src/web/public/app.js:566

**What happens:** situation() chooses the target by 'state' only and ignores planned.due. Four cases, all in normal operation of a library that has caught up. (1) The last due search is done, nothing else is due: '00:11:59' with a ring counts down to the free slot, then jumps to '4 T 23 Std 47 Min'. With the daily limit used up, the false countdown can last up to 24 hours. (2) Something becomes due during the ten minutes of rest: the countdown reaches 0 and then jumps to '4 T 23 Std 54 Min' for up to ten minutes, with 'was searched not long ago' below it, although one search is due. (3) The same without other waiting items: 'Nichts fällig' although one is due. (4) After every ten minutes of rest, for up to 15 seconds until the next step: 'gleich' instead of the days, which also closes an opened 'Warum?'. The old text chose the same time, but it was one sentence with a time of day. A large countdown with seconds and a ring makes a precise promise and visibly breaks it.

**Evidence:** Real worker and page with a moved clock. After the last due search: state=waiting due=0 -&gt; 'Nächste Suche 00:11:59'; 12.5 minutes later: idle -&gt; '4 T 23 Std 47 Min'; rest over, before the next step: 'gleich'. Two seconds before the due time: '00:00:01'; three seconds after it: state=idle due=1 -&gt; '4 T 23 Std 54 Min' plus 'Was noch offen ist, wurde erst vor Kurzem gesucht'; the search went out about five minutes later. With a single item: 'Nichts fällig' with due=1.

**Suggestion:** Decide by planned.due. If planned.due is 0, the target is nextDue (while state is 'waiting', the later of nextDue and next), and 'Nichts fällig' if there is none. Otherwise the target is next, which is the end of the rest when idle. Show the 'Warum?' only if nothing is due. Tried in a copy: all four cases are then right. The fixture in states.test.ts has due: 0 together with next: at, so it needs due: 1 there.

**Second opinion (confirmed as medium):** All four cases reproduced with the real worker parts, the real page and a moved clock.
(1) After the last due search: state=waiting, due=0 -&gt; '00:11:55', after the next step '4 T 23 Std 47 Min'. With a daily limit of 1 used up: '23:59:55', although the next item is due only in 7 days.
(2) Two seconds before the date '00:00:02', three seconds after it state=idle, due=1 -&gt; '2 T 0 Std 0 Min' plus the wrong 'Warum?'. The search went out 5 minutes later.
(3) A single item, just due: 'Nichts fällig' with due=1.
(4) Rest over, before the next step: 'gleich', and the 'Warum?' is gone.

I lower high to medium. The searches themselves are right. 0.3 chose the same wrong time in the same cases ('Nächste Suche: 09:41', 'Gerade ist keine Suche fällig. Die nächste wird fällig: 04.01.'), so only the presentation makes it worse. It also needs a library with nothing else due. Still, it is the most prominent element of 0.4 and it visibly breaks its promise, so it is worth fixing before the release.

**Suggestion of the second opinion:** The proposed rule by planned.due is right for the page, and I confirmed all four cases with it. It leaves one jump: at the announced moment the countdown reaches 0 and then starts again with up to 10 minutes (seen: '00:00:02' -&gt; '00:04:57').

The cause of that is in the worker, so also let the rest end when the next item becomes due. In step(): if there is no pause, rest.until = min(now + REST, plan(id).waiting\[0\]?.due ?? Infinity). Tried in my copy: the search then starts at the announced time (at the next step, 0.1 minutes later), cases 2 and 3 no longer occur, and searcher.test.ts still passes.

In states.test.ts three tests need due: 1 where 'next' or 'gleich' is meant, because the fixture has due: 0 by default: 'each state says what goes on', 'the time that is left' and the English 'every code has its own text'.

</details>

<details>
<summary><b>3.</b> The countdown ignores new releases that become due earlier, and the overview no longer mentions them</summary>

**Place:** src/worker/handlers.ts:85

**What happens:** nextDue only looks at plan.waiting. Something that is still too new (freshDays, 14 by default) is in no list. Example: film A was released 13 days ago and is missing, film B was searched yesterday. The page counts down '5 T 23 Std 59 Min', and 'Warum?' says that everything open was searched not long ago. In fact film A is searched one day later. If nothing else waits, the page says 'Nichts fällig' without any reason. The old overview had the same date, but directly below it the sentence that n films are still too new and left to Radarr for now. In 0.4 that sentence is only on the page 'Als Nächstes'.

**Evidence:** Real worker and page: state=idle due=0 waiting=1 -&gt; 'Nächste Suche 5 T 23 Std 59 Min', and the page text does not contain 'zu neu'. The clock one day and 11 minutes later: 'Sucht gerade: Neu (2020)', 1 search. The same scenario in r2-vor-0.4: the page does contain 'zu neu'.

**Suggestion:** Let nextDue also take into account the earliest released + freshDays of open items that are still too new (and whose reason has a weight above 0). Smaller solution: show the sentence t('fresh', ...) behind 'Warum?', and also show that 'Warum?' with 'Nichts fällig' if totals.fresh is above 0.

**Second opinion (confirmed):** Reproduced. A film released 13 days ago and missing, plus one searched yesterday: '5 T 23 Std 59 Min' with 'Was noch offen ist, wurde erst vor Kurzem gesucht', but the first search came after 1.00 days and was for the new film. With only the new film: 'Nichts fällig' without any reason, while totals.fresh is 1. In both cases the page does not contain 'zu neu'; the same runs in r2-vor-0.4 do contain it.

The wrong date itself is old: 0.3 named the same one. New in 0.4 is that the correcting sentence is missing and the explanation is therefore false. Medium is right, at its lower end: nothing is searched wrongly, and the page 'Als Nächstes' still explains it (also when its list is empty, through planEmpty). But in a Sonarr library that has caught up and has running series, something too new is the normal case, not an exception.

**Suggestion of the second opinion:** Do not simply put the date of the new releases into nextDue. dueText() uses the same field for 'n warten noch, die erste bis ...' on the plan page and in the dialog for switching on, and that sentence would then become wrong. Use a separate field, for example nextFresh: the earliest max(released + freshDays, own due date) of open items that are too new and whose reason has a weight above 0. The countdown then takes the earlier of the two. If the rest in the worker is shortened to the next due date (see the finding on the countdown), include this date there too.

In any case show t('fresh', ...) behind 'Warum?', also with 'Nichts fällig', and show the sentence 'searchedLately' only if something is really waiting.

</details>

<details>
<summary><b>4.</b> Whoever has the focus on a link in the card is thrown to the heading as soon as its number changes</summary>

**Place:** src/web/public/app.js:241

**What happens:** placeOf() finds the counterpart of the focused element by its text, among other things. In 0.4 the numbers are part of the link text: '750 geplant, 150 später' in the calendar and '8 Fehlt' in the legend. With a larger library, the calendar link changes with every search, so about every 12 minutes at the default pace. Someone who uses the keyboard or a screen reader and is on that link lands on the h1 and has to start from the top again. In 0.3 the texts were constant ('Plan ansehen', 'Fehlt').

**Evidence:** Real worker and page with 900 films: focus on '750 geplant, 150 später'; after one search and one look the focus is on h1 'Übersicht', while the link now reads '749 geplant, 151 später'. Legend: focus on '8 Fehlt', one film less after a check, focus on h1. In r2-vor-0.4 the focus stays on 'Plan ansehen' and 'Fehlt' in the same runs.

**Suggestion:** In placeOf(), leave out the text for anything with an address: node.getAttribute('href') ?? node.textContent. Tried in a copy: the focus then stays on both links.

**Second opinion (confirmed as low):** Reproduced with 900 films. Focus on '749 geplant, 151 später'; after one more search and one look the focus is on h1 'Übersicht'. Focus on '900 Fehlt', one film less after a check: also h1. In r2-vor-0.4 the focus stays on 'Plan ansehen' and 'Fehlt' in the same runs. So it is a real step back, and it contradicts the comment above renew() ('so that nobody is thrown back to the top').

I lower medium to low. It only affects someone who leaves the keyboard focus on exactly such a link without following it while its number changes, which is about every 12 minutes at the default pace. The page does not scroll, nothing is lost, and a few presses of Tab lead back.

**Suggestion of the second opinion:** The proposed fix is the right one and a very small change: in placeOf(), node.getAttribute('href') ?? node.textContent instead of both. Tried in my copy: the focus stays on both links. Within one card no two different links share an address; the two possible 'Grenze ändern' links have the same text as well. Add the case to a test, because the existing ones do not have a changing number in a focused link.

</details>

<details>
<summary><b>5.</b> An error of the switch stays beside it, even after switching has worked</summary>

**Place:** src/web/public/app.js:264

**What happens:** Switching off fails with 'Retrievarr antwortet nicht. Läuft das Programm noch?', for example because the answer got lost although the worker had carried it out. At the next look the switch correctly shows 'off', but the error remains beside it. It even stays after the user has successfully switched searching on again with the password, until another page is opened. So the page claims beside a working switch that Retrievarr does not answer. Cause: failures are remembered by placeOf(), which includes the text of the button. That used to change from 'Suche ausschalten' to 'Suche einschalten', so the message disappeared. The new switch is always called 'Suche'. In addition, switching on goes through switchOn() and not through attempt(), so nothing deletes the old message.

**Evidence:** Real worker and page: search.off answered with an error while the worker had switched off. Next look: aria-checked=false, message still there. After two more looks: still there. After switching on through the dialog: aria-checked=true, message still there. The same run in r2-vor-0.4: the message is gone at the first look that shows 'off'.

**Suggestion:** Remember the state of the switch (aria-checked) with the failure and drop the message in renew() if the counterpart has another one. Also delete the failure of this switch when the dialog for switching on is opened.

**Second opinion (confirmed as low):** Reproduced: search.off was carried out, but its answer got lost. At the next look aria-checked=false and 'Retrievarr antwortet nicht. Läuft das Programm noch?' is still there, also one look later, and also after switching on successfully through the dialog (aria-checked=true). In r2-vor-0.4 the message is gone at the first look that shows 'off'. Cause as described: the text of the button is always 'Suche' now, and switchOn() does not go through attempt().

I lower medium to low. It needs an answer that is lost after the command was carried out, or someone else switching off after a real failure. If switching off simply failed, the message is right, and the next press removes it. The switch itself always shows the true state, and opening another page clears the message.

**Suggestion of the second opinion:** Simpler than remembering the state with each failure: only switching off can leave a message at this switch, so a switch that shows 'off' has what was wanted. In renew(): if (button &amp;&amp; button.getAttribute('aria-checked') !== 'false') button.after(...); else if (!isBroken) failures.delete(place). Tried in my copy: the message is gone at the first look that shows 'off', and it does not come back after switching on.

Do not put aria-checked into placeOf(): then the focus would be lost each time someone uses the switch.

</details>

<details>
<summary><b>6.</b> With a clock that is wrong on the server or the device, the countdown is wrong by the same amount</summary>

**Place:** src/web/public/charts.js:44

**What happens:** 'next' comes from the clock of the server, but tick() subtracts the clock of the device. If the server is 5 minutes behind the phone, every countdown of 12 minutes shows only 7 and then says 'gleich' for 5 minutes with a full ring. If it is 5 minutes ahead, 17 are shown and the search comes while 5 minutes are still left. 0.3 only showed a time of day, which at least was right by the clock of the server. If the date of the device is wrong, 'heute' in the calendar is also another day than on the server.

**Evidence:** Real worker with a shifted clock, really left 12.0 minutes in both cases: server 5 minutes behind -&gt; '00:06:59'; server 5 minutes ahead -&gt; '00:16:59'.

**Suggestion:** Send the current time of the worker with the overview, remember its difference to Date.now() when the answer arrives, and use it in tick(). Differences of a second or two should be ignored, so that this does not cause new rebuilds. If that is too much for 0.4, mention it as a known limitation.

**Second opinion (confirmed):** Reproduced: really left 11.9 minutes. With the device 5 minutes ahead of the server the page shows '00:06:55', with the device 5 minutes behind '00:16:55'. tick() subtracts Date.now() of the browser from a time of the server. 0.3 only showed the time of day and was not affected. Low is right: servers and phones normally set their clocks over the network, the searches are not affected, and the time of day below the countdown is still right by the clock of the server.

**Suggestion of the second opinion:** The proposed fix is good: send the worker's current time with the overview and remember the difference when the answer arrives. The tolerance of a second or two is not needed to prevent rebuilds, because renew() calls tick() for the old and the new content at the same moment with the same difference, and the difference itself is not in the page. It only prevents the seconds from jumping now and then. All four calls of tick() must use it, and dayStarts() if 'heute' should follow the server as well. If this is too much for 0.4, name it as a known limitation.

</details>

<details>
<summary><b>7.</b> The ring is almost full from the start if this connection has not searched anything yet but the limits are used up</summary>

**Place:** src/web/public/app.js:568

**What happens:** last is null for a connection that was deleted and added again, or for another app of the same kind, while searches of the deleted connection still count against the limits (the text for deleting says so). Then the ring takes a whole week as its length: with 24 hours still to go it already shows 86 %, and with 12 minutes to go more than 99 %. It hardly moves and says 'nearly there' the whole time.

**Evidence:** Real worker and page: limit of 1 per day used up, connection deleted and a new one added and switched on: 'Nächste Suche 23:59:59', stroke-dasharray '85.7 100', last = null. The value for 12 minutes follows from the formula (1 - 12 minutes / 7 days).

**Suggestion:** Use the week only for items that wait for their date (nothing due). When waiting for a limit without a known last search, show the empty ring, or take the span of the limit in question.

**Second opinion (confirmed):** Reproduced: a limit of 1 per day used up, connection deleted, added again and switched on. last is null, the countdown shows '23:59:55' and the ring '85.7 100'. With 12 minutes left it shows '99.9 100'. Before the deletion the same waiting time showed '0.0 100'. The cause is from = until - WEEK, which is only meant for items that wait for their date.

It is purely cosmetic and at the lower end of low: the ring is only a sign (aria-hidden), the exact time stands beside it, and it is over with the first search of the new connection, so after 24 hours at the latest.

**Suggestion of the second opinion:** The first of the two proposals is enough: use the week only if nothing is due (planned.due is 0), otherwise the empty ring when last is null. It fits into the same line as the fix for the countdown: sign: last === null &amp;&amp; !waits ? 'empty' : { from: last ?? until - WEEK, until }. Tried in my copy: the ring then stays empty and the countdown is unchanged.

</details>

## Figures from the worker

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The calendar plans more for today than the limits allow, because it leaves out searches that count for the limits | medium | confirmed as **low** |
| 2 | With vanished files the calendar still shows a normal plan, although nothing will be searched | low | confirmed |
| 3 | An overview that stays open during the update from 0.3 shows only an error until someone reloads it | low | confirmed |
| 4 | README and CONCEPT.md still describe the old 0.4 and the image name 0.3.0 | low | confirmed |

<details>
<summary><b>1.</b> The calendar plans more for today than the limits allow, because it leaves out searches that count for the limits</summary>

**Place:** src/worker/plan.ts:347

**What happens:** An app, or a proxy in front of it, turns down every search, for example with 400 or 403. Refused searches count for the limits, but broughtSince leaves them out, and buildCalendar works out today's rest from that list only. By 11:00 the same card shows "50 / 50" for 24 hours and a countdown to 00:01 tomorrow, while the calendar says "Today: 0 searched, 50 planned". In truth nothing more can start today. The same happens after someone deletes a connection and adds it again: the limits still count the old searches (table "spent"), but the calendar does not.

**Evidence:** Test pruefer-2/neu/test/zz-kal.test.ts uses the real store, searcher and handlers with the stand-in app and default limits, from midnight to 11:00. With arr.refuses = 400: used {hour:0, day:50}, next = Dec 29 00:01, calendar today {searches:0, grabbed:0, planned:50}, history 50 rows. The program's own nextSlot rule allows 0 more searches until midnight. After removing and re-adding the connection: used {hour:0, day:50}, next = Dec 29 00:01, calendar today {searches:0, planned:50}, really possible 0. Before the removal the calendar was right (50 searched, 0 planned).

**Suggestion:** Take today's used budget from what the limits count, not from what the calendar shows as searched. For example, pass store.searchTimes(id, now) to buildCalendar as well, and for each day use Math.max(perDay - Math.max(found.length, counted.filter(at =&gt; at &gt;= start &amp;&amp; at &lt; end).length), 0). The number shown as "searched" can stay without the refused ones. Add a test with refused searches and one with a connection that was added again.

**Second opinion (confirmed as low):** Reproduced in my own copy. With every search refused (400), at 11:00: used {hour:0, day:50}, state 'waiting', next = Dec 29 00:01, but calendar today {searches:0, planned:50}; by the program's own nextSlot rule 0 more are possible. After removing and re-adding the connection: same result (READDED used day 50, planned 50, possible 0). Cause confirmed in the code: buildCalendar (plan.ts:347) subtracts only found.length from broughtSince, which excludes outcome 'refused' (store.ts:381) and never reads the table 'spent', while searchTimes counts both. I lowered the severity: only the 'planned' number for the current day (and with it the sum and 'later') is wrong. No limit is exceeded, no search is started or lost, the countdown and the 24-hour bar beside it are right, and the function calls itself an estimate. It needs an app or proxy that turns searches down, or a connection deleted and added again within 24 hours. In the normal runs that I repeated (six limit settings), the calendar matched the real rule to within one search.

**Suggestion of the second opinion:** The proposed fix works, but Math.max is not needed. Pass store.searchTimes(connection.id, Date.now()) to buildCalendar as 'counted' and use Math.max(perDay - counted.filter((at) =&gt; at &gt;= start &amp;&amp; at &lt; end).length, 0) for the planned part. 'searches' and 'grabbed' stay as they are. Past days are not affected because no hours are left in them. I tried this in a copy: both cases then give planned 0, and all normal runs give the same numbers as before. The helper in test/plan.test.ts needs the new argument. Add one test with a refused search and one with a connection that was added again.

</details>

<details>
<summary><b>2.</b> With vanished files the calendar still shows a normal plan, although nothing will be searched</summary>

**Place:** src/web/public/app.js:473

**What happens:** More than 20 files have vanished. The searcher then starts nothing until someone confirms the loss or the files come back. The notice on the card says so, but the calendar below it shows "50 planned" for today and the following days in the normal look. The dimmed look, described in charts.js as "nothing of that is going to happen as things stand", appears only when searches are switched off or the emergency stop is on.

**Evidence:** Test pruefer-2/neu/test/zz-lost.test.ts: with 30 lost files and searches switched on, the overview returns search.lost = 30 and calendar days of planned 50, 50, 50 from today on. store.begin returns null as long as lost &gt; 0. app.js line 473 sets isDry only from !search.active \|\| now.stopped. I read the page part and did not render it.

**Suggestion:** Set isDry to !search.active \|\| now.stopped \|\| search.lost &gt; 0, and add this case to the test "states: looks different if nothing".

**Second opinion (confirmed):** Reproduced through the real flow, not only with setLost: 200 movies with files, then all files gone in the stand-in app. Result: lost 200, state 'paused', pause 'files\_lost', calendar planned 50, 50, 50, 50 from today on, and 0 searches in three more hours. I also rendered the card with the page in the simulated browser: with lost = 30 it says 'sucht Retrievarr hier nichts, bis das geklärt ist' and 'Wartet auf dich', but the calendar does not have the class 'dry'. That contradicts the definition in charts.js ('nothing of that is going to happen as things stand'). Unlike the other pauses, this one does not simply pass, and store.begin refuses every search while lost &gt; 0. Low is right, because the notice above it is written out in full and says clearly that nothing is searched.

**Suggestion of the second opinion:** The proposed fix is right: isDry: !search.active \|\| now.stopped \|\| search.lost &gt; 0. I tried it in a copy: the calendar is then dimmed and all 36 tests in states.test.ts pass. Add the case \[{ lost: 30, state: 'paused', pause: pause('files\_lost', 30) }, false\] to the test 'looks different if nothing of the plan is going to happen'. Do not extend it to the other pauses, because those are tried again by themselves.

</details>

<details>
<summary><b>3.</b> An overview that stays open during the update from 0.3 shows only an error until someone reloads it</summary>

**Place:** src/shared/protocol.ts:192

**What happens:** Someone leaves the overview open, which app.js itself says many people do, and updates both containers to 0.4. The login stays valid, so the old script goes on asking. It needs search.lately, which the new answer no longer has. From then on the page shows only "Something went wrong. The log says more." The log says nothing about it, and "Try again" and the automatic retry every 10 seconds fail the same way. Only a reload of the page helps.

**Evidence:** In pruefer-2/mix I ran the 0.3 files app.js, shared.js, words.js, app.html and style.css against the 0.4 server and worker. Result: TypeError: undefined is not an object (evaluating 'lately.searches') in searchView (app.js:466), and the page content was "Übersicht / Da ist etwas schiefgegangen. Näheres steht im Log. / Noch einmal versuchen".

**Suggestion:** Either keep sending lately: { searches, grabbed } in the answer for this one version, or name it in the release notes ("reload open pages after the update"). For later updates, the page could notice that the server has another version and reload itself.

**Second opinion (confirmed):** Reproduced: the 0.3 page files against the 0.4 server and worker throw TypeError at app.js:466 (lately.searches), and the page shows 'Da ist etwas schiefgegangen. Näheres steht im Log. Noch einmal versuchen'. Sessions are in the database of the web process and its store.ts is unchanged, so the login stays valid and the old script goes on asking. The hint to the log is misleading, because the error happens only in the browser. It is a one-time matter for pages left open during this one update. A normal reload fixes it, since files are sent with Cache-Control: no-store. From the code, the emergency stop beside the menu keeps working, because look() succeeds and showState still gets the answer; only the card fails. Searches in the worker are not affected.

**Suggestion of the second opinion:** For this release, one line in the release notes is enough ('reload pages that are still open after the update'). Keeping the field also works: I added lately: { searches: 0, grabbed: 0 } to the answer in a copy, and the old page then showed the overview normally. But that is dead code that has to be removed again later. The lasting solution is for later updates: send VERSION with the overview answer, have the page remember the first one it sees, and if it changes, reload once, but only on pages without input fields (WITHOUT\_FIELDS) and with no dialog open.

</details>

<details>
<summary><b>4.</b> README and CONCEPT.md still describe the old 0.4 and the image name 0.3.0</summary>

**Place:** README.md:37

**What happens:** The README tells people who build the image themselves to tag it as retrievarr:0.3.0 and latest. compose.yaml now asks for retrievarr:0.4.0. Whoever follows the README and then runs "docker compose up -d" does not have that image, so Docker tries to download a name that may not exist yet. CONCEPT.md also promises quiet hours, loop protection and tracking of results for 0.4 (sections 4, 5 and 8), none of which are in this version.

**Evidence:** README.md line 37: docker build -t ghcr.io/k0lp4tzki/retrievarr:0.3.0 -t ghcr.io/k0lp4tzki/retrievarr:latest . The diff changes compose.yaml lines 13 and 36 to 0.4.0 and does not touch README.md or CONCEPT.md. test/image.test.ts line 60 compares only compose.yaml with VERSION. CONCEPT.md: "From 0.4: Adjustable quiet hours and loop protection", "will be added in 0.4", and the stages table row "0.4 \| Tracking results, loop protection, quiet hours". I did not run Docker.

**Suggestion:** Change the tag in the README to 0.4.0, and have image.test.ts check it against VERSION too. In CONCEPT.md, describe the new overview as 0.4 and move the three features to a later version.

**Second opinion (confirmed):** Confirmed by reading. README.md:37 has 'docker build -t ...:0.3.0 -t ...:latest .', while compose.yaml lines 13 and 36 ask for 0.4.0 and there is no 'build:' in it. Whoever builds by the README and then runs 'docker compose up -d' does not have the image that compose wants. The Unraid templates use :latest and are not affected. image.test.ts compares only package.json and compose.yaml with VERSION, and dev/check-docs.ts checks only links, so nothing notices this. CONCEPT.md lines 53, 59, 69 and 93 promise quiet hours, loop protection and tracking of results for 0.4, and line 3 says 'Version 0.3 is built'. The README itself (line 161) says that these features are still missing, so the documents contradict each other. It is only documentation, and Docker would fail with a clear message, so low is right. I did not run Docker.

**Suggestion of the second opinion:** Change the README tag to 0.4.0 and reword the sentence 'The image appears with the first release of version 0.3'. Also update 'Limits of version 0.3' (README.md:157), 'Version 0.3 is built' (CONCEPT.md:3) and 'State of version 0.3' (SECURITY-CONCEPT.md:143) as far as they are meant to describe the current state, then run dev/check-docs.ts because headings are link targets. In the folder scratchpad/repo the same build line is in GUIDE.md:39, so it has to be changed there too if that is the published version. In image.test.ts, check that every `retrievarr:<number>` in the README equals VERSION. In CONCEPT.md, make 0.4 the new overview and move the three features to a later version, in all four places.

</details>

## Look and wording

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Between 801 and about 960 px the two columns squeeze the limit boxes to nothing and break titles inside words | medium | confirmed |
| 2 | "in 14 Tagen" / "in 14 days" means the past in the caption and the future on the axis of the same picture | medium | confirmed as **low** |
| 3 | On a phone nothing on the overview shows any more that there are hints | medium | confirmed as **low** |
| 4 | With a Windows contrast theme, the chosen appearance and the empty part of the 24-hour bar disappear | low | confirmed |
| 5 | The planned half of the calendar is very faint, most of all in the dry run | low | confirmed |
| 6 | The numbers of a single day can only be reached by pointing, not by keyboard or screen reader | low | confirmed |
| 7 | "5 T 3 Std 19 Min" is hard to read in German and breaks between number and unit | low | confirmed |
| 8 | English times on another day have a leading zero: "08:05 AM" beside "8:05 AM" | low | confirmed |
| 9 | Three new short texts are not quite right | low | confirmed |

<details>
<summary><b>1.</b> Between 801 and about 960 px the two columns squeeze the limit boxes to nothing and break titles inside words</summary>

**Place:** src/web/public/style.css:634

**What happens:** A tablet held upright (820 or 834 px), a 1280 px window at 150 % zoom (853 px), or half of a 1920 px screen (960 px). The side menu still takes 232 px, and the card is still split into two columns. With 20 searches per hour the boxes for the hour disappear completely, and the bar for 24 hours is a 24 px stub. A title like "Verkehrsministerium intern" is broken into "Verkehrsmi / nisterium / intern", and "5 T 3 Std 18 Min" takes three lines. On a 320 px phone the same card looks fine.

**Evidence:** Measured on port 7502 (limits 20/200). At 801 px the track is 24 px wide, each box is 0 px wide, and the row of boxes runs 33 px past its track into the number. At 853 px the track is 47 px, boxes 0 px, overflow 10 px. At 890 px a box is 0.3 px wide, at 960 px 1.9 px. For comparison, at 320 px a box is 3 px and the track 118 px. Pictures pruefer-3/m801.png and pruefer-3/l801.png. The old .search was a wrapping flex row (flex: 1 1 340px), so it went to one column by itself.

**Suggestion:** Let the columns wrap by available width, for example `grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr))`, or add a media query up to about 1100 px that sets .search to one column. I tried one column: at 801 px the track is then 272 px and a box 10.8 px, with no overflow.

**Second opinion (confirmed):** Reproduced on my own instance of the page. With limits 20/200, the hour track is 24 px at 801 px (boxes 0 px, row runs 33 px over), 39 px at 834 px (boxes 0 px, 18 px over), 47 px at 853 px (boxes 0 px, 10 px over), and at 960 px a box is 1.9 px. At 834 px the hour row really shows no boxes at all. One correction: with the default limits 5/50 the boxes stay visible, but tiny (2.4 px at 801, 5.3 px at 834, 7 px at 853). The text problem also occurs with the defaults: 'Verkehrsmi/nisterium/intern' at 801, 'Verkehrsminist/erium intern' at 853, 'Verkehrsministeriu/m intern' at 911, and '5 T 3 Std 27 / Min' up to 960. It is a regression, because the old .search was a wrapping flex row (flex: 1 1 340px). The numbers beside the boxes stay readable and nothing stops working, but upright tablets and 150 % zoom are common, so medium is fair.

**Suggestion of the second opinion:** The proposed auto-fit grid works (one column up to 1100 px, two at 1280 px, no overflow), but it changes the column ratio at full width from 1.25:1 to 1:1. This keeps the ratio and wraps by available width, like the old layout: `.search { display: flex; flex-wrap: wrap; align-items: center; gap: 20px 48px }`, `.situation { flex: 1.25 1 340px; min-width: 0 }`, `.limits { flex: 1 1 280px }`. Measured with limits 20/200: one column at 834, 960 and 1024 px (boxes 12 to 22 px), two columns from 1100 px (5.2 px) and at 1280 px (9.2 px), no sideways overflow, also at 320 px. The .search rule in the 800 px media query can then go.

</details>

<details>
<summary><b>2.</b> "in 14 Tagen" / "in 14 days" means the past in the caption and the future on the axis of the same picture</summary>

**Place:** src/web/public/words.js:198

**What happens:** The calendar caption says "98 Suchen, 25 Downloads in 14 Tagen" for what has already been searched. Directly below, the axis says "in 14 Tagen" for the day two weeks ahead. In German, "in 14 Tagen" normally means "two weeks from now", so the caption reads like a forecast, and "Keine Suche in 14 Tagen" reads like an announcement. English has the same clash ("98 searches, 25 downloads in 14 days" above "in 14 days"). A screen reader user only gets the sentence "98 Suchen, 25 Downloads in 14 Tagen. 90 geplant, 33 später.", without the picture that would clear it up.

**Evidence:** Visible in pruefer-3/h7501.png and pruefer-3/e1280.png. The accessibility tree gives the image exactly that name. The old text was clear: "In den letzten 30 Tagen 98 Suchen ...".

**Suggestion:** Name the past: "98 Suchen, 25 Downloads in den letzten 14 Tagen" / "98 searches, 25 downloads in the last 14 days", and "Keine Suche in den letzten 14 Tagen" / "No search in the last 14 days".

**Second opinion (confirmed as low):** Confirmed in both languages. The caption is '98 Suchen, 25 Downloads in 14 Tagen', the axis below ends with 'in 14 Tagen', and the accessible name is '98 Suchen, 25 Downloads in 14 Tagen. 90 geplant, 33 später.' 'Keine Suche in 14 Tagen' beside '0 geplant' is the most misleading case. The old text ('In den letzten 30 Tagen ...') was clear. Medium is exaggerated: 'in 14 Tagen' can also mean 'within 14 days', the caption stands above the dark bars on the left, the planned number stands separately, and the spoken name also continues with 'geplant'. Nobody takes a wrong step because of it.

**Suggestion of the second opinion:** The proposed wording is right. A shorter form that is just as clear: 'Letzte 14 Tage: 98 Suchen, 25 Downloads' / 'Last 14 days: 98 searches, 25 downloads', and 'Letzte 14 Tage: keine Suche' / 'Last 14 days: no search'. Both forms fit on one line from 390 px, and take two lines at 320 px with three-digit numbers. The expected texts in test/states.test.ts lines 209, 210 and 227 have to change as well.

</details>

<details>
<summary><b>3.</b> On a phone nothing on the overview shows any more that there are hints</summary>

**Place:** src/web/public/app.js:102

**What happens:** Someone uses Retrievarr on a phone (up to 800 px wide). Upgrades are switched off in the profile, or no recycling bin is set up. The number of hints is now only a small counter inside the menu, and the menu is closed on a phone. The overview looks complete, and the person never learns that settings in the app prevent upgrades, although only they can change that.

**Evidence:** At 390 px on port 7501 (two hints), document.body.innerText contains neither "Hinweis" nor "Hint" while the menu is closed. The "2" appears only after opening the menu (pruefer-3/menu390.png). Before 0.4, the overview ended with a link "2 Hinweise zu deinen Einstellungen ansehen" (r2-vor-0.4 app.js line 412, text hintsFound), which was removed.

**Suggestion:** Keep one short link on the overview when there are hints, at least up to 800 px, for example "2 Hinweise" / "2 hints" leading to #/hints. Alternatively, show the number on the "Menü" button as well.

**Second opinion (confirmed as low):** The main example is wrong. If upgrades are switched off in the profile, the overview does say so on a phone: the legend shows '2 Kein Upgrade möglich' as a visible link to #/hints. I checked this at 390 px, where the link is in the page at y = 790 of 1569. That covers both hints that really prevent upgrades (upgrades\_off and quality\_not\_allowed), because both are counted as 'locked' (hints.ts lines 16 to 19, app.js totalsView). A missing recycling bin is also shown in full, with a required checkbox, when searching is switched on. What remains: propers\_first, language\_mismatch, analysis\_off, and a recycling bin removed later have no sign on the phone overview while the menu is closed. The old link 'n Hinweise zu deinen Einstellungen ansehen' covered these and is gone. According to the concept, hints are only hints and not warnings that need action, so low.

**Suggestion of the second opinion:** Bring back one short link at the end of the overview when there are hints, for all widths, for example '2 Hinweise zu deinen Einstellungen' leading to #/hints. The number is already in the answer (the sum of `hints` over the connections, as in showCounts), so the extra request of the old version is not needed. A bare number on the 'Menü' button would be worse, because nobody knows what it counts.

</details>

<details>
<summary><b>4.</b> With a Windows contrast theme, the chosen appearance and the empty part of the 24-hour bar disappear</summary>

**Place:** src/web/public/style.css:1341

**What happens:** Someone uses a Windows contrast theme. The frame around the chosen button System / Hell / Dunkel is a box-shadow, which contrast themes remove. What stays is the button background, which hardly differs from the page. The bar for 24 hours loses its track, so an empty bar shows nothing at all, and a partly filled one has no end to compare with. The boxes for the hour beside it keep their track.

**Evidence:** Edge with --force-high-contrast (forced-colors: active is true). Computed for the pressed button: box-shadow none, border none, font-weight 550 like the others, background rgb(240,240,240) on white. In pruefer-3/hc.png, "24 Std." of Radarr has no bar at all and that of Sonarr ends in the open. The list in the forced-colors block has `.limit i` but not `.meter`, whose background is the track. I did not test a black contrast theme; there, button face and page are usually the same colour.

**Suggestion:** In the forced-colors block, add `.meter` to the list, and mark the chosen button with something that survives, for example `.side-end .theme button[aria-pressed='true'] { outline: 2px solid Highlight; outline-offset: -2px; }`.

**Second opinion (confirmed):** Reproduced in Edge with --force-high-contrast, and also with a black contrast theme, which the finding had not tested. There it is worse than described: the pressed button has background rgb(0,0,0) on a black page, no shadow, no border and the same font weight, so the chosen appearance cannot be seen at all. On white it is rgb(240,240,240) on white. The .meter track becomes the card colour in both, so the bar at 0 / 50 is not there at all and the one at 31 / 50 has no end, while the hour boxes keep their track. The numbers stand beside the bar and aria-pressed is still set, and few people use such a theme, so low is right.

**Suggestion of the second opinion:** The proposed fix is right: add `.meter` to the list and give the pressed button `outline: 2px solid Highlight; outline-offset: -2px`. I checked the computed colour: with .meter in the list, its track gets the same colour as the hour boxes in both themes. The outline also replaces the focus ring of the pressed button, so limit the rule to `:not(:focus-visible)` or use `border: 2px solid Highlight` instead.

</details>

<details>
<summary><b>5.</b> The planned half of the calendar is very faint, most of all in the dry run</summary>

**Place:** src/web/public/style.css:27

**What happens:** A new user is in the dry run. There, the planned days are what the page wants to show, but they are drawn as thin pale stripes. On a bright screen or with weak eyesight the right half looks empty. The heights per day are shown nowhere else on the overview.

**Evidence:** Computed from the real colours: --todo on --surface has 1.62:1 in light and 2.15:1 in dark. WCAG 1.4.11 asks for 3:1 for graphics that carry information. With the stripes (2 of 5 px coloured), the average is about 1.20:1 in light and 1.31:1 in dark. Pictures pruefer-3/h7506.png and pruefer-3/h7512.png. --todo is new in 0.4.

**Suggestion:** Use a stronger --todo, for example the values of --field (#8a95a3 has 3.04:1 on white, #6b7785 has 3.75:1 on the dark card). To keep enough distance from the finished bars, planned bars can also get a 1 px outline in that colour, which helps the striped ones too.

**Second opinion (confirmed):** The numbers are right: --todo on --surface is 1.62:1 in light and 2.15:1 in dark, and the striped version averages about 1.20:1 and 1.31:1. In my picture of the dry run the stripes can be seen, but they are clearly weaker than everything else on the card, although the planned days are the main thing to see there. It is limited because the sum '90 geplant, 33 später' is written out, pointing at a day names its number, and the linked page 'Als Nächstes' lists the days. Low is correct.

**Suggestion of the second opinion:** Setting --todo to the values of --field works. I tried it in light: solid and striped bars are both easy to see, and the finished bars (--done) stay clearly darker, also in the stacked column of today. The extra outline is not needed.

</details>

<details>
<summary><b>6.</b> The numbers of a single day can only be reached by pointing, not by keyboard or screen reader</summary>

**Place:** src/web/public/charts.js:94

**What happens:** Someone uses the keyboard or a screen reader and wants to know how much was searched yesterday or is planned for Tuesday. Pointing at a column shows "Heute: 31 gesucht, 19 geplant", but the columns cannot be focused. For assistive technology, the whole calendar is one image that only names the two sums.

**Evidence:** 32 presses of Tab on port 7501: the focus goes from "90 geplant, 33 später" straight to the legend. The accessibility tree has a single node for the calendar: image "98 Suchen, 25 Downloads in 14 Tagen. 90 geplant, 33 später." With a mouse and with a simulated tap, the numbers of the day do appear. The comment at the top of charts.js says that each picture also has its numbers in words, which is not true for the days.

**Suggestion:** Offer the days in words as well, for example as a visually hidden list beside the image with the days that are not empty (the texts dayPast, dayNow and dayAhead exist already). If that is left out on purpose, correct the comment.

**Second opinion (confirmed):** Confirmed: no element inside .time can be focused, and the accessibility tree has one image without children, whose name contains only the two sums. So the comment at the top of charts.js ('Each one also has its numbers in words') is not true for the days. The loss is small: the caption link leads straight to 'Als Nächstes', where the planned searches are listed by day, and 'Verlauf' lists every search with its time. Both work with the keyboard and a screen reader. Only the ready-made count per day is missing.

**Suggestion of the second opinion:** A visually hidden list with up to 29 entries per app would make the overview long for screen reader users. Less noisy: put today's numbers into the accessible name, since the text dayNow already exists ('... Heute: 31 gesucht, 19 geplant.'), leave the other days to the linked pages, and correct the comment in charts.js.

</details>

<details>
<summary><b>7.</b> "5 T 3 Std 19 Min" is hard to read in German and breaks between number and unit</summary>

**Place:** src/web/public/words.js:192

**What happens:** When everything was searched recently, this is the largest text on the page. "T" is not a usual short form for days in German. The same card writes "24 Std." with a full stop but "3 Std" without. At 320 px the line breaks into "5 T 3 Std 18 / Min", and at 801 px into "5 T 3 / Std 18 / Min", so a number stands apart from its unit.

**Evidence:** Pictures pruefer-3/w320-7501.png, pruefer-3/l801.png and pruefer-3/h7501.png. In words.js, daysLeft has "T", "Std" and "Min", and dayShort has "24 Std.". The spaces in daysLeft are ordinary ones.

**Suggestion:** Write "5 Tage 3 Std." (singular "1 Tag") and "5 days 3 h", and leave out the minutes, because the exact time stands right below. Put a non-breaking space (\u00a0) between each number and its unit.

**Second opinion (confirmed):** Confirmed. It is the biggest text on the card, the text is new in 0.4, and the same card writes '24 Std.' with a full stop but '3 Std' without. The breaks are real: '5 T 3 Std 27 / Min' at 320 px and also at 911 and 960 px, '5 T 3 / Std 27 / Min' at 801 px. At 390 px and in English at 320 px it fits on one line. It can still be understood, and the exact date stands right below, so low.

**Suggestion of the second opinion:** The proposal is good: '5 Tage 3 Std.' / '1 Tag 3 Std.' and '5 days 3 h' / '1 day 3 h', without minutes, with \u00a0 between number and unit. The comment above duration() has to mention the minutes too. The patterns in test/states.test.ts lines 131 and 309 have to change, including the ordinary spaces they expect.

</details>

<details>
<summary><b>8.</b> English times on another day have a leading zero: "08:05 AM" beside "8:05 AM"</summary>

**Place:** src/web/public/words.js:9

**What happens:** In English, the next search or next try on another day reads "Fri, January 1 at 08:59 PM". On the same day, and everywhere else on the page, the time is written "8:59 PM".

**Evidence:** Run in the page with language en: clock(today) gives "8:05 AM", clock(in three days) gives "Thu, December 31 at 08:05 AM", and moment() gives "Dec 31, 2026, 8:05 AM". Also visible in pruefer-3/e1280.png.

**Suggestion:** Use hour: 'numeric' for English only and keep '2-digit' for German. With 'numeric', German would turn into "8:05", while the other German times read "08:05" (tried).

**Second opinion (confirmed):** Reproduced in the page with English: clock() gives '8:05 AM' for today, but 'Thu, December 31 at 08:05 AM' and '... at 08:05 PM' for another day, while moment() gives 'Dec 31, 2026, 8:05 AM'. It is new in 0.4: the old clock() used moment() for other days and had no leading zero. Purely cosmetic.

**Suggestion of the second opinion:** As proposed: `hour: language === 'de' ? '2-digit' : 'numeric'` in dayAndTime. I checked that 'numeric' for both languages would turn German into 'um 8:05', so the distinction is needed.

</details>

<details>
<summary><b>9.</b> Three new short texts are not quite right</summary>

**Place:** src/web/public/words.js:225

**What happens:**

1. dryRunWhy, German: "Erst wenn du die Suche hier einschaltest, löst Retrievarr welche aus." The word "welche" has nothing in the plural to refer to. The English "after you have switched that on here" has the same gap. 2. short\_files\_lost, English: "Waits for you" stands alone as a headline, where English needs "Waiting for you", like the sign "Waiting". 3. soon: "gleich" / "any moment" appears as a large headline in lower case, while all others start with a capital ("Nichts fällig", "Nur Vorschau").

**Evidence:** words.js lines 225 (dryRunWhy), 263 (short\_files\_lost) and 193 (soon). The lower-case headline "gleich" is visible in pruefer-3/m801.png. In app.js, soon is only used as the big text, and in charts.js as the text of the countdown once it has run out.

**Suggestion:**

1. "Erst wenn du die Suche hier einschaltest, löst Retrievarr Suchen aus." / "Retrievarr starts searches only after you have switched searching on here." 2. "Waiting for you". 3. "Gleich" / "Any moment now".

**Second opinion (confirmed):** All three texts are there as quoted, but this is polishing, and nobody misunderstands them. 1. 'welche' has only the singular 'die Suche' before it, so the sentence is colloquial and bumpy. The English 'switched that on' was already in the old version and is not new. 2. 'Waits for you' follows the style of the whole sentences ('Waits because ...'), which is also old, but as a headline of its own 'Waiting for you' is better and matches the sign 'Waiting'. 3. 'gleich' / 'any moment' is the only large headline in lower case. It is seen often, because every countdown ends with it until the page looks again.

**Suggestion of the second opinion:** Use the proposed wording. For 3, 'Gleich' / 'Any moment' is enough. test/states.test.ts lines 123, 124 and 313 expect the old German texts and have to change too.

</details>

## Tests

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | No test notices if the calendar never shows a single search that was really done | medium | confirmed |
| 2 | The new switch: neither its lock without a result nor that it can always be switched off is tested | medium | confirmed as **low** |
| 3 | The written-out notice about the emergency stop can vanish from the overview without any test failing | medium | confirmed as **low** |
| 4 | The test browser answers every matchMedia question alike, so a wrong question in theme.js stays hidden | medium | confirmed as **low** |
| 5 | No test opens the overview across midnight | low | confirmed |
| 6 | What the ring and the colour of the card say, and the check time in the header, is only tested for the countdown or not at all | low | confirmed |

<details>
<summary><b>1.</b> No test notices if the calendar never shows a single search that was really done</summary>

**Place:** src/worker/handlers.ts:87

**What happens:** The past half of the calendar and the part of today's limit that is already used depend on one argument: store.broughtSince(connection.id, begin). If that breaks in a later change, every user sees "Keine Suche in 14 Tagen" for ever, and today's plan ignores what was already searched. All tests stay green. plan.test.ts only tests buildCalendar with made-up data, states.test.ts uses a made-up answer, and flow.test.ts only checks the planned numbers and never the searched ones. The same goes for the values beside it: the calendar may count the searches of all apps, and the ring may start from the oldest search or from another app's search.

**Evidence:** In my copy I replaced the argument with \[\]: flow, plan, theme, controls, states, page, switches, trouble and searcher all pass. With store.broughtSince(connection.id, Date.now()), the six page files pass. In store.ts I replaced "connection = ?" with "? IS NOT NULL" in broughtSince, did the same in lastSearch, and changed "ORDER BY id DESC" to "ORDER BY id" in lastSearch: searcher, trouble, switches, flow and controls pass each time. A search for "calendar" in test/ finds no other file that could notice it. prove-tests.ts has no entry for this either.

**Suggestion:** In controls.test.ts, after the line with 'Stunde1 / 5', add: expect(page.content.querySelector('.past')?.textContent).toBe('1 Suche, 0 Downloads in 14 Tagen'). I tried this: it passes unchanged and fails with \[\]. In searcher.test.ts, check broughtSince and view(id).last with two connections and at least two searches. Add an entry to prove-tests.ts that replaces the argument with \[\].

**Second opinion (confirmed):** Reproduced. The program itself is right today; this is a gap in the tests. With the argument replaced by \[\], flow, plan, controls and switches pass. With Date.now() as the start, flow and controls pass. With broughtSince counting all apps, flow, controls, switches and trouble pass. With lastSearch taking all apps or the oldest search, flow, controls and switches pass. I did not run the full searcher file against these. The gap is even wider than reported: if the page sends no days at all (look() instead of look(starts) in app.js line 430), the whole calendar disappears from the overview, and states and controls still pass. Medium is fair, because this is the wiring of a main part of 0.4 and nothing else would notice.

**Suggestion of the second opinion:** The proposed line in controls.test.ts works: .past equals '1 Suche, 0 Downloads in 14 Tagen', right after 'Stunde1 / 5'. It passes unchanged (5 repeats) and notices \[\], Date.now() and also look() without days. It cannot notice the mix-up between apps, because there is only one app. For that, extend the existing searcher test 'count separately for each app' instead of writing a new one. After the check of 'used': const first = clock.now; await pass(15 \* MINUTE); then expect broughtSince(one, 0).length to be \[2, 1\] for the two apps, view(id).last to be greater than first, and view(second).last to be first. I ran this: it passes unchanged and notices all three changes in store.ts. Add entries to prove-tests.ts for \[\], for look() without days, and for one of the changes in store.ts.

</details>

<details>
<summary><b>2.</b> The new switch: neither its lock without a result nor that it can always be switched off is tested</summary>

**Place:** src/web/public/app.js:509

**What happens:** Before 0.4 there were two buttons, and "switch off" was never locked. Now one button does both, with disabled: !active &amp;&amp; !totals. If "!active &amp;&amp;" gets lost, an app that is switched on can no longer be switched off as long as there is no result, for example after a restart while Radarr is unreachable (the result is only kept in memory). Only the emergency stop for all apps would be left. The other way round, the switch could be offered before the first check. The aria-label with the app's name is not tested either: without it, a screen reader reads "Suche" for every app.

**Evidence:** Three changes, each run against states, controls, page, theme and flow (the first two also against plan): "disabled: !totals", no "disabled" at all, and no aria-label. All tests pass every time.

**Suggestion:** In the states test 'an app that was never read says so', also check the .switch: with active: true and totals: null it is not disabled, with active: false it is, and its aria-label is 'Suche: Filme'. I tried this: it passes unchanged and notices all three changes. Add an entry for it to prove-tests.ts.

**Second opinion (confirmed as low):** Reproduced. 'disabled: !totals', no 'disabled' at all, and no aria-label each pass states, controls and page; the first also passes theme and flow. The code is right today. Medium is too high. While an app has no result, the worker sends no new search for it (searcher.ts returns early if checkedAt is null), the emergency stop is on every page, and the switch would work again after the first check. The other direction is harmless: the worker refuses to switch on without a result (not\_checked), and switches.test.ts 'what was never read cannot be switched on' tests that. The lock was not tested before 0.4 either. What is new is that one expression now also decides about switching off, so the check is worth having.

**Suggestion of the second opinion:** The proposed fix is good. In 'an app that was never read says so', the .switch must not be disabled with active: true and must have the aria-label 'Suche: Filme'; with active: false and state 'off' it must be disabled. I ran this: it passes unchanged and notices all three changes. One entry in prove-tests.ts is enough: 'disabled: !active &amp;&amp; !totals' to 'disabled: !totals'.

</details>

<details>
<summary><b>3.</b> The written-out notice about the emergency stop can vanish from the overview without any test failing</summary>

**Place:** src/web/public/app.js:455

**What happens:** In 0.4 the card only says "Angehalten / Keine Suchen" during an emergency stop. The old card still had the whole sentence "Angehalten durch den Notstopp.", and tests checked it. The line stopped &amp;&amp; notice(t('stoppedWhy')) is now the only place that says in full what the stop means, and that nothing goes on until someone clicks "Fortsetzen". The rule for 0.4 is that such warnings stay written out. If this line gets lost, nobody notices.

**Evidence:** I removed the line in my copy: flow, plan, theme, controls, states and page all pass. A search for 'stoppedWhy' and 'löst keine Suche mehr aus' in test/ finds nothing.

**Suggestion:** In the states test 'each state says what goes on', in the loop for the stop, add: expect(shown.all).toContain('bis du auf „Fortsetzen“ klickst.'). I tried this: it passes unchanged and fails without the notice. Add an entry to prove-tests.ts.

**Second opinion (confirmed as low):** Reproduced. Without the line, states, controls and page pass, and no test looks for this text. It is a real gap, because 0.4 demands that such warnings stay written out and the old test for the sentence in the card is gone. Medium is too high. Without the notice, the stop could still not be overlooked: the menu says 'Notstopp aktiv' with the button 'Fortsetzen' on every page, and the card says 'Notstopp', 'Angehalten' and 'Keine Suchen', all of which is tested. Only the explanation would be lost, including that an app still finishes what it has begun. The notice itself was there before 0.4 and was not tested then either.

**Suggestion of the second opinion:** The proposed line in the loop for the stop works: expect(shown.all).toContain('bis du auf „Fortsetzen“ klickst.'). I ran it: it passes unchanged and fails without the notice. Add an entry to prove-tests.ts that removes the line.

</details>

<details>
<summary><b>4.</b> The test browser answers every matchMedia question alike, so a wrong question in theme.js stays hidden</summary>

**Place:** test/browser.ts:340

**What happens:** matchMedia: () =&gt; system ignores the question. If theme.js asked for '(prefers-color-scheme: light)', or had a typo in it, everybody with the default "System" would get the opposite colours or never the dark ones in a real browser. All tests in theme.test.ts would still pass, although the test 'without a choice, the page follows the system' names exactly this.

**Evidence:** In my copy I changed the question in theme.js once to '(prefers-color-scheme: light)' and once to '(prefers-colour-scheme: dark)': theme.test.ts passes both times.

**Suggestion:** Answer only the right question: matchMedia: (query: string) =&gt; (query === '(prefers-color-scheme: dark)' ? system : { matches: false, addEventListener() {} }). I tried this: theme and states pass unchanged, and both mistakes are noticed. Add an entry to prove-tests.ts.

**Second opinion (confirmed as low):** Reproduced. theme.test.ts passes with '(prefers-color-scheme: light)' and with '(prefers-colour-scheme: dark)' in theme.js. The test named 'without a choice, the page follows the system' does not check that. Medium is too high: it is a single line in a file of 15 lines, it is right today, and a mistake there would only give wrong colours, which anyone sees at the first look at the page and can correct with the choice between Light and Dark.

**Suggestion of the second opinion:** Let the test browser fail loudly instead of quietly answering no: matchMedia: (query: string) =&gt; { if (query !== '(prefers-color-scheme: dark)') throw new Error(`nobody has told this browser what to answer to ${query}`); return system; }. theme.js is the only place that asks. I ran this: theme, states and controls pass unchanged, and both mistakes make three theme tests fail. It also stops any later new question from getting a made-up answer. Add an entry to prove-tests.ts.

</details>

<details>
<summary><b>5.</b> No test opens the overview across midnight</summary>

**Place:** src/web/public/app.js:429

**What happens:** Many leave the overview open for days. The days of the calendar must therefore be worked out anew with every look. If someone moves dayStarts() out of the function, for example to work it out only once, the page still shows yesterday as "heute" the next morning, and puts all searches and plans on the wrong day until it is loaded again. The test 'begins every day at midnight' only calls dayStarts() directly and does not notice this.

**Evidence:** In my copy I worked out dayStarts() once when the script loads and used that in overview(): states, controls, page, theme and flow all pass.

**Suggestion:** Add a states test that shows the calendar, moves the clock on by one day with setSystemTime(Date.now() + DAY), lets the page look again and expects the names of the days to have moved by one. I tried this: it passes unchanged and fails with the change. It should stand before the test that changes process.env.TZ, because deleting TZ there does not bring back the UTC that 'bun test' starts with.

**Second opinion (confirmed):** Reproduced. With dayStarts() worked out once when the script loads, states, controls and theme pass. The scenario is plausible, because the overview is made to stay open and looks again by itself every ten seconds. The code does it right today, and such a mistake would only shift the calendar until the page is loaded again. So low is right.

**Suggestion of the second opinion:** The proposed test works. I ran it in describe('the calendar'): remember the names of the days, setSystemTime(Date.now() + DAY), show again, and expect names 0 to 12 to equal the earlier names 1 to 13. It passes unchanged and fails with the change. The remark about TZ is true as a fact: after 'delete process.env.TZ', my test process stayed in Europe/Berlin and did not go back to UTC. My version of the test passed after that test as well, so the order is not strictly needed here. It is cleaner to repair the cause in the finally block of 'begins every day at midnight': process.env.TZ = zone ?? 'UTC'. Then no later test depends on the time zone of the computer. I tried that and it passes.

</details>

<details>
<summary><b>6.</b> What the ring and the colour of the card say, and the check time in the header, is only tested for the countdown or not at all</summary>

**Place:** src/web/public/app.js:544

**What happens:** The ring has four looks (empty, full, spinning, counting down), and the card gets its colour from the class is-…. Tests only look at the ring while it counts down. A running search could look like "nothing", a pause like "off", or all cards could lose their colour, and no test would fail. The same goes for the new line "Geprüft …" in the header: with two apps it has to name the older check. If it named the newer one, an app that was not checked for days would look freshly checked.

**Evidence:** Seven changes, each with all page tests passing: 'spinning' to 'empty', 'full' to 'empty' for a pause, 'empty' to 'full' when off, no class 'spinning', no class is-…, Math.min(...checked) to Math.max(...checked), and the check time removed.

**Suggestion:** In the loop of the states test 'each state says what goes on', also compare the look of the ring (class spinning, .value there or not) and the class is-… for each sign. I tried this: it passes unchanged and notices the five changes to ring and card. For the header, add one test with two apps that were checked at different times.

**Second opinion (confirmed):** Reproduced. All seven changes pass states and controls (I ran page only for the removed check time). Low is right: the ring is hidden from screen readers and is only a sign, and the words beside it are tested for each state. The part about the header is exaggerated. An app that cannot be checked has its own written-out notice in its card with the error and the date of the result shown, so it would not simply look freshly checked. Still, nothing holds the choice of the older check or the ring's states.

**Suggestion of the second opinion:** The proposed fix works. In the loop of 'each state says what goes on', compare for each sign: the class spinning, whether .value is there, and the class is-…. For the header, use one short test with two apps: checked now and three days ago, in both orders, must give t('scan\_done', the older one), and with one app that was never checked there must be no time at all. I ran both: they pass unchanged and notice all seven changes. Two entries in prove-tests.ts are enough, one for the class is-… or the ring and one for Math.min to Math.max.

</details>

## What was checked, even without a finding

<details>
<summary>Page</summary>

Read in full: app.js, charts.js, theme.js, words.js, shared.js, searcher.ts, handlers.ts, scanner.ts, plan.ts, condition.ts, store.ts, the protocol and the diff.

Tried out: in my own copies of the new and the old version I connected the real worker parts (Searcher, Scanner, store, handlers with a fake app) to the real page in the test browser. With a moved clock I went through these states: waiting for a limit, idle, idle with something due, rest over but no step yet, files lost, dry run/switched off. I also tried a new release, a second connection with last = null, focus on links, a failed switch-off, and a device clock that is 5 minutes off. The findings from this are compared with r2-vor-0.4 where that matters.

Real browser: I ran both pages in the built-in browser pane against my own stub servers on 127.0.0.1:47311 and :47312, with the same security policy and no login. This confirmed the rebuild finding. The proposed fixes for findings 1, 2 and 4 were tried in a separate copy (pruefer-1/fix) and work there against my scenarios; I did not run the project's own test suite against them.

Read only, not tried, and nothing wrong found: the other pause codes, midnight and changed clocks, localStorage holding nonsense, theme changes, large numbers, two apps with the same name, clicking the switch twice. If localStorage is blocked, the page does not start, but that was already so before 0.4.

Not verified: how coarse os.uptime() is under Linux in Docker. I measured it on Windows only.

Side note on the browser pane: a tab named "seed" on 127.0.0.1:7387, which is not mine, was open there at first. The pane was closed and opened anew between two of my calls (its generation id changed), and one of my navigate calls then landed in a tab that was again called "seed". Its history length (2, the same as a tab that was certainly fresh) indicates that this was a new tab made by my call, not the one on 7387, but I cannot prove that. If a page on 7387 is missing from the pane, please open it again. I closed my two tabs, which closed the pane, and stopped only my two stub servers. My test files are in pruefer-1.

</details>

<details>
<summary>Figures from the worker</summary>

I read the server-side diff and the current protocol.ts, schema.ts, plan.ts, store.ts, searcher.ts, handlers.ts, scanner.ts, hints.ts, both server.ts files and worker-client.ts. I also read the parts of app.js, charts.js and theme.js that use the new data. All experiments ran in copies in &lt;workspace&gt;/pruefer-2. I did not run the existing test suite again.

**Speed:** measured with 5,000 films, 60,000 episodes and 10,000 history rows per app, in old and new code in turns, on a busy machine.
- With two apps the overview takes about 0.26 to 0.56 s in the new version and 0.31 to 0.49 s in the old one. Nearly all of that is buildPlan, which was there before.
- The new parts for the large app are small: findHints 15 to 32 ms, broughtSince 5 to 14 ms, buildCalendar about 1 ms, lastSearch under 1 ms.
- With 100,000 rows, which takes ten apps because the store keeps 10,000 each, it was 1.2 to 1.8 s new and 3.3 s old. The runs were not side by side, so this only shows that it is not slower.
- Both new queries use the index searchesOf. No new index is needed.

**Odd input to "overview":** I sent 17 variants through the real web server and worker, among them empty, one value, 41 equal values, reversed, the whole time range, 42 values, fractions, text, null, nested, unknown field, \_\_proto\_\_ and -0. Each gave either a clean 400 or a valid answer. There was no crash and no "unfit answer" in the log.

**Access:** without a login, /theme.js answers 200 and holds only the theme logic. /charts.js, /words.js and /app.js answer 401. The Content Security Policy is unchanged and is sent with every answer. By reading the code, search.on is still in the list of commands that need the password.

**One failing part of an app:** if broughtSince or attempts throws for one app, only that app's card fails and the other app stays. If searcher.view throws, the whole overview still fails, but that was the same before.

**Calendar against the limits:** I simulated two days with six pairs of limits against the program's own nextSlot rule. It agrees to within one search, except in the case reported first.

</details>

<details>
<summary>Look and wording</summary>

I read style.css, words.js, app.js, charts.js, shared.js and theme.js, and the differences to r2-vor-0.4 in style.css and words.js.

With my own headless Edge against the running demo ports I took pictures of all six states in light and dark. I also covered 320, 390, 801 to 1100 and 1280 px, long names, large numbers, English, and forced colours (real --force-high-contrast mode, light palette only).

I measured limit boxes, touch target sizes, tab order, the accessibility tree, and the calendar by mouse and by simulated tap. Contrast was computed from the real colour values. Number, plural and time formats were run in the page.

Found in order:
- No sideways scrolling at 320 px, or with long names and seven-digit numbers.
- Text contrast is at least 5.7:1 for the normal and soft text colours in both themes.
- Tab order is logical. The switch, theme buttons, limits and legend have proper names and states.
- The singular and plural forms I tried are right.

Seen but not listed as findings: legend links on a phone are only 19 px high with rows 27 px apart, which still meets the WCAG 2.5.8 spacing exception. The white knob on the switched-on switch in dark has 2.49:1, but its position also shows the state.

Not tested: a real screen reader, a real phone or iOS Safari, 1920 px, a black Windows contrast theme, reduced motion (only read in the code), and dialogs. I ran no test files. The demo's times were already hours old in the later pictures, which only affects texts such as "Geprüft vor 16 Stunden".

</details>

<details>
<summary>Tests</summary>

I read all changes to the named test files, test/browser.ts, dev/prove-tests.ts and the new page (app.js, charts.js, theme.js, shared.js, words.js), plus the worker parts behind it (handlers, plan, store, searcher). All experiments ran in copies in my own folder, one test file at a time.

Clock and time zone: I ran the files with a shifted clock. Runs covered shortly before midnight on 31 December (Auckland, Los Angeles, UTC with a Berlin system), 31 October in Los Angeles, 28 February in Kolkata (flow, plan and theme only), both clock changes in Berlin and the one in Santiago. Not every file ran under every setting. All completed runs passed. One states run was cut off, most likely because the computer went to sleep, and it passed when repeated. I found no test that fails by date or time zone. I could not try Linux, and I did not simulate a slow computer.

prove-tests: I ran the 32 entries that are new or changed. Each was noticed, and by the test it names.

Breaking the page: I made about 30 further changes and ran the six page test files against each, plus searcher, switches and trouble where the worker is involved. For findings 1 to 6 I also wrote the suggested assertion. They pass on the unchanged code and fail on the broken one. Exceptions are the two worker assertions in finding 1 and the check-time line in finding 6, which I did not try out.

Left out because they were already untested before 0.4: the "Check now" button, the widths of the parts in the bar, the highlight in the legend, and the "you see the result from" text.

</details>
