# Second opinion: Core

[← All prompts](../README.md) · [Report](../../docs/reports/round-16.md)

|  |  |
|---|---|
| Part of | Round 16: a larger correction that was withdrawn |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 00:16 (CET) |
| Runtime | 1 min |
| of which thinking | 1 min |
| Answers / tool calls | 2 / 5 |
| Output tokens | 987 |

## Prompt

```text
You review Retrievarr, a self-hosted program that starts searches in Radarr and Sonarr within strict limits.
Your own copy is in <workspace>/runde16/core. Work only there, change what you like in it, and touch nothing
outside. Bun is the only tool (no node, no python). Do not contact anything on the network.

What changed: an earlier review proved that limits and waiting times could be broken by a clock that is
changed, mostly together with a restart of the program. The correction is in src/worker/store.ts (keepTime,
#followClock, MOVE, NOTICE, table clock, column met of queued). The store notes when the computer was started
according to the clock. If that moment changes while the computer keeps running, someone has set the clock,
and all dates noted since then move along. After a restart of the computer nobody can know, so future dates
count from when they were noticed (met). The list #sent in src/worker/searcher.ts is gone, because the store
now does its work. #wasAsked looks at "ended". The folder before/ holds the changed files as they were.

Intended and documented limits, not findings by themselves: if the clock is ahead after a restart of the
computer, one more daily budget and an early repeated search are possible; dates that Radarr and Sonarr note
themselves do not count while they lie in the future.

Useful: bun test --timeout=60000 test/trouble.test.ts -t "a clock"; test/stage.ts has jump, restart and
reboot. SEEDS=9000 bun test --timeout=300000 test/half-year.test.ts -t radarr runs one simulated life of 90
days (15 to 40 seconds). Run at most two processes at the same time, and keep single commands below two
minutes. Report only what you have proved, with a way to repeat it. No finding is a good result as well.
Severity: high = limits, emergency stop or secrets broken; medium = a real error of the program or a test that
hides one; low = the rest, including wrong sentences.

Another reviewer worked in the same copy and may have left changes there; <workspace>/runde16/../r2 (read
only) shows the original. Give a second opinion on each of these findings. Try to refute it, repeat the proof
yourself, and say whether it is real and how severe. Use the same titles.

[
 {
  "title": "Data opened with another uptime (other computer, or two programs) moves all dates back and breaks
  the limits",
  "severity": "high",
  "place": "src/worker/store.ts, #followClock: jump = booted - known.booted, MOVE",
  "what": "The clock table does not say which computer its uptime belongs to. If the data folder is opened
  where the uptime is longer, seen >= known.seen holds, and the difference between the two start times is
  taken for a clock that was set back. All dates since 'since' then become older by that difference, although
  no clock was ever touched. The daily limit and the waiting time of a week are gone. This can happen by
  moving the folder or restoring a backup to a server that has been running longer. It should also happen when
  changing between environments that report their own uptime, for example a virtual machine and its host (not
  run). With two programs on the same data and different uptimes it repeats at every change between them: one
  is taken for a restart, the other for a clock set back. SECURITY-CONCEPT.md line 150 says that the limits
  hold with two programs. This is new: the version from before/ held in both cases.",
  "proof": "bun test --timeout=100000 test/x.test.ts -t E1 (perDay 10, 2 hours, end, clock.booted -= 40 days,
  restart, 5 hours): 20 searches instead of 10. The control with the same uptime gives 10. A single movie is
  searched twice within a day instead of after 7 days. test/z.test.ts: an uptime that is 24 hours longer is
  enough for the budget (6 -> 16 with a limit of 10), and the page then shows used 0 of the day and dates the
  newest search 40 days back. -t E2 (two stages on one folder, uptimes 5 days apart, same clock): 400 searches
  in 12 hours with a limit of 10, which was every movie there was. Old version, in old/: bun test
  ./test/y.test.ts gives 10, 1 and 10.",
  "fix": "Store an identity of the running system with the clock row (on Linux
  /proc/sys/kernel/random/boot_id, elsewhere at least a stable machine id), and treat another identity as a
  restart, never as a changed clock. As a second safeguard, never let a move make a date older when now is not
  before the last noted moment (known.booted + known.seen): then the clock was not visibly set back. For two
  programs, keep the limits independent of moved dates, for example with a list in memory like #sent."
 },
 {
  "title": "A restart of the computer is taken for a changed clock if the program starts later after it than
  it was last seen before",
  "severity": "medium",
  "place": "src/worker/store.ts, #followClock: if (seen < known.seen)",
  "what": "A restart is recognised only by a smaller uptime. If the program ran only during the first hour
  after one start and is started two hours after the next one, seen >= known.seen holds. The whole time in
  between, including the time switched off, is then treated as a clock set forward, and all dates move along.
  Everything waits longer by about that time, and searches from days ago count against today's limit again. On
  the same computer this only errs towards waiting too long.",
  "proof": "bun test --timeout=100000 test/x.test.ts -t E3: the program runs in the first hour after a start,
  the computer is off for 5 days, and the program starts 2 hours after the next start. The second search of
  the movie comes after 12.0 days instead of 7. The control (program starts 1 minute after the start) gives
  7.0 days.",
  "fix": "The same identity of the running system (boot_id) solves this. Without one, the uptime alone cannot
  tell the two cases apart."
 },
 {
  "title": "Without a battery-backed clock, every hour switched off is added to all waiting times",
  "severity": "medium",
  "place": "src/worker/store.ts, #followClock: goesOn keeps 'since', then MOVE",
  "what": "Some small computers go on after a start with the time at which they were switched off, and are set
  right a moment later over the network. If the program starts before that, goesOn is true, so 'since' stays.
  The correction then moves all older dates forward by the time switched off. That time never counts, and this
  adds up with every start. The daily limit is affected in the same way. It is the safe direction, and the
  test 'set forward some time after the computer was started again' wants exactly this. But it is not
  documented, and CONCEPT.md says 'It does not matter if someone changes the clock of the server.'",
  "proof": "bun test --timeout=100000 test/x.test.ts -t E4: 12 hours on and 12 hours off each day, the clock
  goes on where it stood and is set right after a minute. The movie is searched again after 13.6 days instead
  of 7. By the same rule, a computer that is on for 2 hours a day would need about 12 weeks (calculated, not
  run).",
  "fix": "Either write it down as a known limit, or limit the effect: after a restart, move dates from before
  it by at most a day in total."
 },
 {
  "title": "After a restart with the clock right or behind, setting it forward later still allows early
  searches, against the documentation",
  "severity": "medium",
  "place": "src/worker/store.ts, #followClock: goesOn, since: booted; CONCEPT.md line 47; SECURITY-CONCEPT.md,
  known limits",
  "what": "If the computer was off for more than a day, or its clock is a little behind the last noted moment
  after the start, 'since' becomes the start of the computer. Older dates then no longer move along. If
  someone sets the clock forward later, those dates count as old, so one more daily budget and an early
  repeated search are possible. The documentation names only a clock that is ahead after the restart. Here it
  was right or behind at that time. After an update from the version before, the same should hold for dates
  from before the last start of the computer (by reading: 'since' is booted there too).",
  "proof": "bun test --timeout=100000 test/x.test.ts -t E5: search, computer off for 25 hours, start with the
  right clock, one hour later set forward by 8 days. The movie is searched a second time about 28 hours after
  the first. With 20 hours off it is not. bun test --timeout=100000 test/w.test.ts -t F: limit 10 a day, 9
  used, start with the clock 15 minutes behind, then set forward by 2 days: 15 searches instead of 10.",
  "fix": "Do not leave older dates behind. While the computer keeps running, a jump forward can move every
  date that is not in the future, whatever 'since' says, because that only lengthens a wait. Or correct both
  sentences: 'if the clock is ahead after a restart, or is set forward after one'."
 },
 {
  "title": "Two programs that call keepTime at almost the same time can be taken for a restart of the
  computer",
  "severity": "low",
  "place": "src/worker/store.ts, keepTime: seen is measured before the transaction",
  "what": "seen is read before the lock. If another program with the same data notes a later value in between,
  seen < known.seen holds although nothing was restarted, and 'since' is set to the start of the computer.
  Older dates then no longer move along with a changed clock, as in finding 4. The wait for the lock can last
  up to 3 seconds. The comment 'Another program with the same data was faster' covers only the case in which
  isKept is true.",
  "proof": "bun test --timeout=100000 test/w.test.ts -t G: after a restart of the computer, a second store
  calls keepTime with a value 50 ms older, then the clock is set forward by 2 days. 16 searches with a limit
  of 10. Without the second call there are 10. bun test/cost.ts shows 'since' changing from -1 h to 1.98 h.",
  "fix": "Measure uptime and clock inside the transaction, and accept a small step back (SLACK) as no
  restart."
 },
 {
  "title": "A clock set while the app is answering moves a date twice, and the item waits longer",
  "severity": "low",
  "place": "src/worker/searcher.ts, #next: #noteQueue after readCondition, without keepTime before it",
  "what": "If the clock is set while the queue is being read, sawQueued already writes the new time. The next
  keepTime moves this date by the same jump once more. It then lies in the future and counts from 'met', but
  later, when that date arrives, once again from the date itself. The item waits longer by the size of the
  jump.",
  "proof": "bun test --timeout=100000 test/x.test.ts -t E6: set forward by 5 days during the request for the
  queue. The item is searched after 12.00 days instead of 7.00.",
  "fix": "Call store.keepTime(this.now()) directly before #noteQueue in #next, or inside every method of the
  store that writes a date."
 }
]
```
