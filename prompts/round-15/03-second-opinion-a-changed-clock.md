# Second opinion: A changed clock

[← All prompts](../README.md) · [Report](../../docs/reports/round-15.md)

|  |  |
|---|---|
| Part of | Round 15: a simulation that was made less strict |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 23:09 (CET) |
| Runtime | 6 min |
| of which thinking | 1 min |
| Answers / tool calls | 7 / 14 |
| Output tokens | 12,606 |

## Prompt

```text
You review Retrievarr, a self-hosted program that starts searches in Radarr and Sonarr within strict limits.
Your own copy is in <workspace>/runde15/clock. Work only there, change what you like in it, and touch nothing
outside. Bun is the only tool (no node, no python). There is no network access needed; do not contact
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
  "title": "An old \"met\" is never cleared: after a clock error that was put right, a later step back lifts
  waiting times and limits",
  "severity": "high",
  "where": "src/worker/store.ts: NOTICE and noticeFuture (lines 66-68, 327), used by startOf in
  src/worker/plan.ts:103 and by searchTimes; copied into the simulation in test/half-year.test.ts (event 'the
  clock was set')",
  "what": "\"met\" is set when a search date is found to lie in the future. It stays in the row after the
  clock has been set right. If the clock is later set back again by a smaller step, the date is in the future
  once more, and the program takes the old \"met\", which now looks weeks old. The item is due at once, and
  after a restart the old searches no longer count for the limits. The step that triggers this is one
  BACKWARDS; without the earlier, already corrected error the same step does no harm. The loosened test cannot
  see it, because its own \"met\" follows the same rule. Rated high because the daily limit is exceeded; in
  practice it needs two clock errors, and for the limits a restart as well.",
  "proof": "bun test --timeout=100000 ./test/probe.test.ts\nProbe A, one movie: search, clock -30 days for 30
  minutes, then set right, 12 h later -2 days. It is searched at 0.02 h and again at 13.08 h. Control without
  the first error: searched once only.\nProbe B, perDay 10: the same earlier error, then -6 h and a restart.
  16 searches within 5.02 real hours. Control: 10.\nSimulation: SEEDS=43001 JUMP=0.05 bun test
  --timeout=300000 ./test/hy-model.test.ts -t radarr. Movie 1 is searched on day 25.29 and again on day 30.07,
  right after a jump of -2 days (the +500 days came earlier, on day 28.79). SEEDS=42001 JUMP=0.02 with -t
  sonarr fails from the same cause. With the fix both seeds pass, probe A gives one search and probe B gives
  10.",
  "proposal": "In noticeFuture, also run for searches, spent and attempts: UPDATE <table> SET met = NULL WHERE
  met IS NOT NULL AND at <= $soon. Tried in fixed/src/worker/store.ts; the plan, trouble and searcher suites
  stay green (179). Price: if a clock keeps jumping to and fro, the wait starts again each time, so items wait
  longer, never shorter. Change the simulation in the same way (set search.met = null when search.shown <=
  soon) and add probe A as a test."
 },
 {
  "title": "The limits do not hold if the clock is set forward and the program is restarted, or if a
  connection is deleted while the clock is ahead",
  "severity": "high",
  "where": "src/worker/searcher.ts: #sent (memory only) and #slot; src/worker/store.ts: searchTimes and
  remove; SECURITY-CONCEPT.md lines 99, 150 and 161",
  "what": "After a forward jump, only #sent (uptime, in memory) protects the limits. A restart empties it, and
  the dates on disk then look days old, so the full daily budget is available again. Deleting a connection
  while the clock is ahead does the same: remove() keeps only searches of the last 24 hours by the wrong
  clock, and the new connection has another id in #sent. SECURITY-CONCEPT.md says \"The limits hold even if
  someone changes it\" and lists restarts, deleted connections and changed clocks without this exception. The
  simulation leaves the combination out on purpose (\"era\"), so no test shows it. The excess is one more
  daily budget for each such event. Rated high by the given scale; it is rare in practice.",
  "proof": "bun test --timeout=100000 ./test/probe.test.ts, with perHour 5 and perDay 10.\nProbe C: +2 days
  and a restart gives 20 searches within 4.82 real hours. Controls: +2 days without a restart gives 10, a
  restart without a jump gives 10.\nProbe I: +2 days, delete the connection, clock back to right, add it
  again: 20 searches within about 6 hours. Control without the jump: 10.",
  "proposal": "The least: state the exception in lines 99, 150 and 161, for example: \"The limits hold if the
  clock is changed while the program is running. If it is set forward and the program is then restarted, or a
  connection is deleted while the clock is wrong, the searches before that no longer count.\" Better: store
  the uptime and a boot id (on Linux /proc/sys/kernel/random/boot_id) with each search, and count by uptime as
  long as the boot id is the same. Price: two more columns and an upgrade of the database; a restart of the
  computer itself stays uncovered. Not tried."
 },
 {
  "title": "With a clock that is set back, items that were just in the queue or searched by the app itself are
  searched at once",
  "severity": "medium",
  "where": "src/worker/plan.ts: datesOf, function latest (drops every date later than now + 1 hour); table
  queued in src/worker/store.ts has no \"met\"",
  "what": "For its own searches, the program counts a future date from when it was noticed. For \"last seen in
  the queue\" it drops the date, although that one comes from its own clock and it could notice the change
  just as well. After a step back of more than an hour, an item that has just left the queue is no longer held
  for its 7 days. The same happens to searches noted by Radarr or Sonarr themselves; for those the code
  comment accepts it, but no document says so. CONCEPT.md line 47 promises \"never searched again before 7
  days\" also for these searches and for everything that was in the queue, and names only a forward step as
  the exception. The simulation does not check the wait after the queue at all.",
  "proof": "bun test --timeout=100000 ./test/probe.test.ts\nProbe D: the movie is in the queue for 30 minutes,
  then the queue is empty. Clock -2 days: searched after 0.58 h. Clock unchanged or only -2.4 h: nothing
  within 24 h.\nProbe K: the app itself searched the movie on the same day. Clock -2 days: searched after 0.58
  h. Clock unchanged: nothing within 24 h.",
  "proposal": "Give the table queued a \"met\" column as well (with ALTER TABLE for existing data), include it
  in NOTICE and use startOf for it in datesOf. For the date from the app, either name the limit in the
  documents or remember when the program first saw a future date. Add the wait after the queue to the check in
  the simulation."
 },
 {
  "title": "The sentence about the clock under \"Known limits\" is not exactly true",
  "severity": "low",
  "where": "SECURITY-CONCEPT.md line 161; the same statement in CONCEPT.md line 47",
  "what": "Three points are wrong or missing. (1) \"while the program is running\": it happens just the same
  if the clock is set forward while the program is off. (2) \"The limits hold even if someone changes it\" is
  false together with a restart or a deleted connection (finding 2). (3) Only setting the clock forward is
  named, but setting it back can also cause an early search (findings 1 and 3).",
  "proof": "Probe F in test/probe.test.ts: the movie is searched at 0.02 h, the program is ended, the clock is
  set +8 days, the program starts again: searched again at 0.52 real hours. For the other two points see
  probes A, B, C, D, I and K.",
  "proposal": "For example: \"Waiting times and limits follow the clock of the server. If it is set forward by
  days, whether the program is running or not, something that was searched only recently can be searched
  again. If it is set back, this can happen to what was searched by the app itself or was in its queue. The
  limits hold as long as the program is not restarted and no connection is deleted in between.\" Correct
  CONCEPT.md line 47 in the same way."
 },
 {
  "title": "The protection against a missing disk forgets vanished files when the clock jumps by more than a
  day",
  "severity": "low",
  "where": "src/worker/searcher.ts: #examine, filter Math.abs(now - at) < LOST_WITHIN",
  "what": "Vanished files are added up over 24 hours by the clock. If the clock jumps by more than a day in
  either direction in between, the first part is dropped and is also no longer among the files that should be
  there. A disk whose files vanish in two parts around such a jump then does not stop the searches, and its
  titles are searched as missing. SECURITY-CONCEPT.md line 101 promises a stop at more than 20 files within 24
  hours. This needs a clock jump at exactly the wrong time, so it is rare.",
  "proof": "Probe H in test/probe.test.ts: 60 movies with files, 15 vanish, a few minutes later 15 more, then
  3 hours pass. Without a jump: 30 counted as lost, 1 search in all. With +2 days in between: 0 counted as
  lost, 16 searches. With -2 days: 0 counted as lost, 15 searches.",
  "proposal": "Measure this span by uptime while the program runs, or keep the vanished files for one more
  check when a jump is noticed (the clock and the uptime have moved by different amounts since the last step).
  Otherwise name it under \"Known limits\"."
 },
 {
  "title": "If the clock is set back during a search, the history says that no indexer was asked",
  "severity": "low",
  "where": "src/worker/searcher.ts: #wasAsked (entry.lastSearch >= started) and #follow, which then calls
  store.notAsked",
  "what": "The app notes the start of the search before the change and the time of the search after it. The
  second date is then earlier than the first, and the program concludes that no indexer was asked. The history
  shows the wrong outcome, and the attempt is not counted, so the wait after the next search is shorter than
  it should be. The 7 days are still kept.",
  "proof": "Probe J in test/probe.test.ts: a search of 3 minutes with 3 working indexers, clock -4.8 h after 2
  minutes. Outcome \"no_indexer\", count 0. Without the change: outcome \"done\", count 1.",
  "proposal": "Compare with the date of the last search that was known before this one: if it has changed at
  all, the app has asked. Or leave the outcome open if the clock and the uptime have moved by different
  amounts since the search began. Not tried."
 }
]
```
