# Second opinion: The loosened check

[← All prompts](../README.md) · [Report](../../docs/reports/round-15.md)

|  |  |
|---|---|
| Part of | Round 15: a simulation that was made less strict |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 23:33 (CET) |
| Runtime | 10 min |
| of which thinking | 1 min |
| Answers / tool calls | 8 / 20 |
| Output tokens | 12,207 |

## Prompt

```text
You review Retrievarr, a self-hosted program that starts searches in Radarr and Sonarr within strict limits.
Your own copy is in <workspace>/runde15/loosened. Work only there, change what you like in it, and touch
nothing outside. Bun is the only tool (no node, no python). There is no network access needed; do not contact
anything.

What happened: test/half-year.test.ts lets a stand-in app live through 90 days in fast motion with random
trouble. On GitHub, one seed failed: SEEDS=208048517732 bun test test/half-year.test.ts -t sonarr said "was
searched only a few days ago". The clock had been set back by 500 days shortly after a search, and later
forward by 2 days. Then the item was searched again after 5.4 real days instead of 7. The program counts a
search whose date lies in the future from the moment it noticed that (columns at and met, noticeFuture in
src/worker/store.ts, startOf in src/worker/plan.ts). SECURITY-CONCEPT.md already names as a known limit that
setting the clock forward by days can cause a repeated search. The author concluded that the program is right
and the simulation was too strict, and loosened isRecent in the test: it now counts from "met" as well. The
version before is in half-year.before.txt. Compare the two.

Useful: SEEDS=7000 bun test --timeout=300000 test/half-year.test.ts -t radarr runs one seed (15 to 40 seconds
each). Raise the probability 0.003 of "the clock was set" in a copy of the test to get more jumps. Run at most
two processes at the same time, and keep single commands below two minutes. Report only what you have proved,
with a way to repeat it. No finding is a good result as well. Severity: high = limits, emergency stop or
secrets broken; medium = a real error of the program or a test that hides one; low = the rest, including wrong
sentences.

Another reviewer worked in the same copy and may have left changes there; half-year.before.txt and the
unchanged files in <workspace>/runde15/../r2 (read only) show the original. Give a second opinion on each of
these findings. Try to refute it, repeat the proof yourself, and say whether it is real and how severe. Use
the same titles.

[
 {
  "title": "A stale \"met\" lifts the daily limit: clock wrong once, set right, then back by 3 hours and a
  restart gives a second budget",
  "severity": "high",
  "where": "src/worker/store.ts: NOTICE / noticeFuture, used by searchTimes",
  "what": "noticeFuture sets met when a date lies in the future, but never clears it when the clock is right
  again. If the clock later goes back by a little more than an hour, the date is in the future again and the
  old met is used. That met is days or years old, so the search no longer counts for the hour or the day.
  Within one run the in-memory list #sent still protects the limit. After a restart it is empty and the full
  budget is given again. SECURITY-CONCEPT.md says that the limits hold even if someone changes the clock, and
  also after a restart. The simulation cannot see this: its limit check only looks at searches with the same
  number of starts or the same clock offset, and here both differ.",
  "proof": "Kept in loosened/.d/test/stale.test.ts, test 'limit': stage('radarr', movies(100).data, {
  settings: { perHour: 20, perDay: 10 } }); pass(HOUR); jump(-2*DAY); pass(10*MINUTE); jump(2*DAY);
  pass(10*MINUTE); jump(-3*HOUR); later = await restart(); later.pass(3*HOUR);
  expect(arr.commands).toHaveLength(10). Result: received 20. In an earlier run of the same history the 20
  orders fell within 1.8 real hours. It is also 20 with a first jump of 30 or 500 days. Without the restart it
  stays at 10. With the fix below it is 10 in all cases.",
  "proposal": "Clear met as soon as the date is no longer in the future. In NOTICE: UPDATE t SET met = CASE
  WHEN at > $soon THEN $now END WHERE (at > $soon AND IFNULL(met, $soon + 1) > $soon) OR (at <= $soon AND met
  IS NOT NULL). I tried this: both histories pass, and so do 242 existing tests. Add the history above to
  trouble.test.ts."
 },
 {
  "title": "The loosened isRecent hides a real error: an item is searched again after hours, although neither
  real time nor the clock justifies it",
  "severity": "medium",
  "where": "test/half-year.test.ts: isRecent and the event 'the clock was set'; cause in src/worker/store.ts
  noticeFuture and src/worker/plan.ts startOf",
  "what": "This is the same stale met, seen from the waiting time of 7 days. Example: search, clock back 30
  days, clock right again, clock back 2 days. The clock is then earlier than at the search and only hours have
  passed, but the program counts from the met of the first jump and searches again. This is not the known
  limit, because the clock is never ahead of the right time. The test keeps its own met in the same way and
  never clears it, so it calculates the same wrong value and accepts the search. The version before used
  max(real time, clock - shown) and would have reported it.",
  "proof": "Directed: loosened/.d/test/stale.test.ts, test 'week': movies(1); pass(HOUR); jump(-30*DAY);
  pass(HOUR); jump(30*DAY); pass(HOUR/2); jump(-2*DAY); pass(DAY); expected 1 order, received 2. With 500 days
  instead of 30, the second order came 2.5 real hours after the first.\nSimulation: raise 0.003 to 0.03 for
  'the clock was set' and run SEEDS=2 -t radarr. The loosened test passes. With met cleared once shown <=
  clock.now + HOUR it fails: movie 8 was searched on day 43.18 at clock 1046.94, then the clock went -500, +2,
  +500 and back by 1 to 2 days twice, and it was ordered again on about day 44.4 at clock 1046.2.",
  "proposal": "Fix the program as in the first finding and sharpen the test with it. Use a function notice()
  that sets, for every search, met = shown <= clock.now + HOUR ? null : (met ?? Infinity) > clock.now + HOUR ?
  clock.now : met. Call it in the clock event and right after 'clock.now += between(1, 60) * MINUTE'. With the
  fixed program this passed 16 seeds with ten times as many jumps, and seed 208048517732."
 },
 {
  "title": "After the clock is set back by 500 days, the simulation searches almost nothing, so the path in
  question is hardly tested",
  "severity": "low",
  "where": "test/half-year.test.ts: collection(), released: between(-20, 500), together with the jump of 500 *
  DAY",
  "what": "Nearly every item was released less than 500 days ago. After a jump of -500 days its release lies
  in the future, isFresh is true and it is left out. Whole stretches of a run then prove nothing about limits
  and waiting times. This is exactly the state in which met matters.",
  "proof": "I counted the orders of the 90 days, split by clock.jumped < -400 days, with jump probability 0.03
  (loosened/.d/test/hy-dead.test.ts). radarr seed 1: 71.7 days set back with 39 orders, 18.3 other days with
  115. Seed 2: 41.3 days with 2 orders, 48.7 with 182. Seed 3: 85.0 days with 0 orders, 5.0 with 33. sonarr
  seeds 11, 12 and 13: 74.1, 8.1 and 86.2 days set back with 0 orders each. With released: between(-20, 2000),
  radarr seed 1 has 139 orders in 85.6 days set back and seed 2 has 116 in 78.0 days.",
  "proposal": "Use released: between(-20, 2000) in collection(). Six radarr seeds (1, 2, 3, 5, 6, 7) passed
  with that, with the unchanged and with the fixed program."
 },
 {
  "title": "No test notices if noticeFuture sets \"met\" only once, although that stops all searches of a
  connection after two jumps back",
  "severity": "low",
  "where": "src/worker/store.ts NOTICE, the part IFNULL(met, $soon + 1) > $soon; missing test in
  test/trouble.test.ts",
  "what": "The program is right here, but the part that renews met when met itself lies in the future is not
  covered. With met IS NULL instead, a clock that is set back twice leaves met far in the future. The plan
  then calls the item due, begin refuses it every time (search_held), and nothing else in this connection gets
  its turn until the clock reaches that date.",
  "proof": "Replace IFNULL(met, $soon + 1) > $soon by met IS NULL. These still pass: plan, trouble, searcher
  and half-year, the 18 other test files except page and websites, the simulation with jump probability 0.03
  for radarr seeds 1, 2, 3, 5 and sonarr seeds 13 and 14, and radarr 1, 2, 3, 5 with wider release
  dates.\nThis history finds it (loosened/.d/test/twice.test.ts): movies(1); pass(HOUR); jump(-100*DAY);
  pass(5*MINUTE); jump(-100*DAY); pass(9*DAY, 20*MINUTE); expect 2 orders. The unchanged program gives 2, the
  changed one gives 1. With 100 movies and a restart, the changed program logs search_held again and again
  with 100 searches due and 0 used.",
  "proposal": "Add this history to 'a clock' in trouble.test.ts."
 },
 {
  "title": "Deleting a connection while the clock is ahead forgets its searches, and the budget is new once
  the clock is right again",
  "severity": "medium",
  "where": "src/worker/store.ts: remove(), the conditions at < now - DAY and at >= now - DAY",
  "what": "remove() keeps only the searches of the last 24 hours by the present clock. If the clock is ahead
  by days at that moment, none is kept. After the clock is set right and the connection is added again, the
  full daily limit is available once more. The concept says that the limit holds for a changed clock and for a
  connection that was deleted and created again. Strictly this is a broken limit. I rate it medium because
  someone has to delete the connection just while the clock is wrong.",
  "proof": "loosened/.d/test/q.test.ts, last test, with perHour 20 and perDay 10: pass(HOUR) gives 10 orders;
  jump(2*DAY); pass(5*MINUTE); connections.remove, searcher.forget, scanner.forget; jump(-2*DAY); restart({
  settings, active: true }); pass(2*HOUR). Result: 20 orders. The same history without the jump gives 10.",
  "proposal": "Keep by number and not by age, as the comment at KEEP_ITEMS already argues: copy the newest 200
  searches (the maximum of perDay) and trim spent by rowid. In a copy (loosened/.d2) with that change the
  result is 10 in both cases. I ran only this one test against it."
 },
 {
  "title": "After the clock is set back, the rest of 7 days for something that was in the queue is lost at
  once",
  "severity": "low",
  "where": "src/worker/plan.ts datesOf, latest(queued?.get(entry.id)); table queued in store.ts has no met;
  CONCEPT.md line 47",
  "what": "The dates in queued come from the program's own clock, but if they lie in the future they are
  simply dropped. Unlike attempts, they have no met. CONCEPT.md says that everything that was in the queue
  counts for the 7 days, and names only a clock that is set forward as an exception. The simulation does not
  check this rest at all, only whether something is in the queue right now.",
  "proof": "loosened/.d/test/q.test.ts: movies(1) with that movie in arr.queue; pass(7*HOUR); arr.queue = [];
  jump(-2*DAY); pass(9*DAY, 10*MINUTE). It was searched 1.2 real hours after it was last seen in the queue.
  Without a jump it was 168.0 hours, with -3 hours it was 171.0.",
  "proposal": "Give queued a met as well, include it in NOTICE and use startOf for it in datesOf. Otherwise
  name this case in CONCEPT.md and SECURITY-CONCEPT.md."
 }
]
```
