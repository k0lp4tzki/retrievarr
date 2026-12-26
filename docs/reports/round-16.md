# Round 16: a larger correction that was withdrawn

[← All review rounds](../review-rounds.md)

Two reviewers looked at a new way to follow a changed clock. The owner ended the round early, because the case is unlikely and no matter of security. One reviewer had already finished. Its report showed that the new way broke the limits after moving the data to another computer, so it was withdrawn and never uploaded.

|  |  |
|---|---|
| Start | Dec 27, 00:11 (CET) |
| Duration | 6 min |
| Findings | 6, of which 6 were justified |
| Agents | 3, 0:12 h in total |
| Reasoning | level medium, 0:02 h of pure thinking time |
| Tool calls | 31 |
| Prompts | [prompts/round-16](../../prompts/round-16/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Core

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Data opened with another uptime (other computer, or two programs) moves all dates back and breaks the limits | high | not checked |
| 2 | A restart of the computer is taken for a changed clock if the program starts later after it than it was last seen before | medium | not checked |
| 3 | Without a battery-backed clock, every hour switched off is added to all waiting times | medium | not checked |
| 4 | After a restart with the clock right or behind, setting it forward later still allows early searches, against the documentation | medium | not checked |
| 5 | Two programs that call keepTime at almost the same time can be taken for a restart of the computer | low | not checked |
| 6 | A clock set while the app is answering moves a date twice, and the item waits longer | low | not checked |

<details>
<summary><b>1.</b> Data opened with another uptime (other computer, or two programs) moves all dates back and breaks the limits</summary>

**Place:** src/worker/store.ts, #followClock: jump = booted - known.booted, MOVE

**What happens:** The clock table does not say which computer its uptime belongs to. If the data folder is opened where the uptime is longer, seen &gt;= known.seen holds, and the difference between the two start times is taken for a clock that was set back. All dates since 'since' then become older by that difference, although no clock was ever touched. The daily limit and the waiting time of a week are gone. This can happen by moving the folder or restoring a backup to a server that has been running longer. It should also happen when changing between environments that report their own uptime, for example a virtual machine and its host (not run). With two programs on the same data and different uptimes it repeats at every change between them: one is taken for a restart, the other for a clock set back. SECURITY-CONCEPT.md line 150 says that the limits hold with two programs. This is new: the version from before/ held in both cases.

**Evidence:** bun test --timeout=100000 test/x.test.ts -t E1 (perDay 10, 2 hours, end, clock.booted -= 40 days, restart, 5 hours): 20 searches instead of 10. The control with the same uptime gives 10. A single movie is searched twice within a day instead of after 7 days. test/z.test.ts: an uptime that is 24 hours longer is enough for the budget (6 -&gt; 16 with a limit of 10), and the page then shows used 0 of the day and dates the newest search 40 days back. -t E2 (two stages on one folder, uptimes 5 days apart, same clock): 400 searches in 12 hours with a limit of 10, which was every movie there was. Old version, in old/: bun test ./test/y.test.ts gives 10, 1 and 10.

**Suggestion:** Store an identity of the running system with the clock row (on Linux /proc/sys/kernel/random/boot\_id, elsewhere at least a stable machine id), and treat another identity as a restart, never as a changed clock. As a second safeguard, never let a move make a date older when now is not before the last noted moment (known.booted + known.seen): then the clock was not visibly set back. For two programs, keep the limits independent of moved dates, for example with a list in memory like #sent.

</details>

<details>
<summary><b>2.</b> A restart of the computer is taken for a changed clock if the program starts later after it than it was last seen before</summary>

**Place:** src/worker/store.ts, #followClock: if (seen &lt; known.seen)

**What happens:** A restart is recognised only by a smaller uptime. If the program ran only during the first hour after one start and is started two hours after the next one, seen &gt;= known.seen holds. The whole time in between, including the time switched off, is then treated as a clock set forward, and all dates move along. Everything waits longer by about that time, and searches from days ago count against today's limit again. On the same computer this only errs towards waiting too long.

**Evidence:** bun test --timeout=100000 test/x.test.ts -t E3: the program runs in the first hour after a start, the computer is off for 5 days, and the program starts 2 hours after the next start. The second search of the movie comes after 12.0 days instead of 7. The control (program starts 1 minute after the start) gives 7.0 days.

**Suggestion:** The same identity of the running system (boot\_id) solves this. Without one, the uptime alone cannot tell the two cases apart.

</details>

<details>
<summary><b>3.</b> Without a battery-backed clock, every hour switched off is added to all waiting times</summary>

**Place:** src/worker/store.ts, #followClock: goesOn keeps 'since', then MOVE

**What happens:** Some small computers go on after a start with the time at which they were switched off, and are set right a moment later over the network. If the program starts before that, goesOn is true, so 'since' stays. The correction then moves all older dates forward by the time switched off. That time never counts, and this adds up with every start. The daily limit is affected in the same way. It is the safe direction, and the test 'set forward some time after the computer was started again' wants exactly this. But it is not documented, and CONCEPT.md says 'It does not matter if someone changes the clock of the server.'

**Evidence:** bun test --timeout=100000 test/x.test.ts -t E4: 12 hours on and 12 hours off each day, the clock goes on where it stood and is set right after a minute. The movie is searched again after 13.6 days instead of 7. By the same rule, a computer that is on for 2 hours a day would need about 12 weeks (calculated, not run).

**Suggestion:** Either write it down as a known limit, or limit the effect: after a restart, move dates from before it by at most a day in total.

</details>

<details>
<summary><b>4.</b> After a restart with the clock right or behind, setting it forward later still allows early searches, against the documentation</summary>

**Place:** src/worker/store.ts, #followClock: goesOn, since: booted; CONCEPT.md line 47; SECURITY-CONCEPT.md, known limits

**What happens:** If the computer was off for more than a day, or its clock is a little behind the last noted moment after the start, 'since' becomes the start of the computer. Older dates then no longer move along. If someone sets the clock forward later, those dates count as old, so one more daily budget and an early repeated search are possible. The documentation names only a clock that is ahead after the restart. Here it was right or behind at that time. After an update from the version before, the same should hold for dates from before the last start of the computer (by reading: 'since' is booted there too).

**Evidence:** bun test --timeout=100000 test/x.test.ts -t E5: search, computer off for 25 hours, start with the right clock, one hour later set forward by 8 days. The movie is searched a second time about 28 hours after the first. With 20 hours off it is not. bun test --timeout=100000 test/w.test.ts -t F: limit 10 a day, 9 used, start with the clock 15 minutes behind, then set forward by 2 days: 15 searches instead of 10.

**Suggestion:** Do not leave older dates behind. While the computer keeps running, a jump forward can move every date that is not in the future, whatever 'since' says, because that only lengthens a wait. Or correct both sentences: 'if the clock is ahead after a restart, or is set forward after one'.

</details>

<details>
<summary><b>5.</b> Two programs that call keepTime at almost the same time can be taken for a restart of the computer</summary>

**Place:** src/worker/store.ts, keepTime: seen is measured before the transaction

**What happens:** seen is read before the lock. If another program with the same data notes a later value in between, seen &lt; known.seen holds although nothing was restarted, and 'since' is set to the start of the computer. Older dates then no longer move along with a changed clock, as in finding 4. The wait for the lock can last up to 3 seconds. The comment 'Another program with the same data was faster' covers only the case in which isKept is true.

**Evidence:** bun test --timeout=100000 test/w.test.ts -t G: after a restart of the computer, a second store calls keepTime with a value 50 ms older, then the clock is set forward by 2 days. 16 searches with a limit of 10. Without the second call there are 10. bun test/cost.ts shows 'since' changing from -1 h to 1.98 h.

**Suggestion:** Measure uptime and clock inside the transaction, and accept a small step back (SLACK) as no restart.

</details>

<details>
<summary><b>6.</b> A clock set while the app is answering moves a date twice, and the item waits longer</summary>

**Place:** src/worker/searcher.ts, #next: #noteQueue after readCondition, without keepTime before it

**What happens:** If the clock is set while the queue is being read, sawQueued already writes the new time. The next keepTime moves this date by the same jump once more. It then lies in the future and counts from 'met', but later, when that date arrives, once again from the date itself. The item waits longer by the size of the jump.

**Evidence:** bun test --timeout=100000 test/x.test.ts -t E6: set forward by 5 days during the request for the queue. The item is searched after 12.00 days instead of 7.00.

**Suggestion:** Call store.keepTime(this.now()) directly before #noteQueue in #next, or inside every method of the store that writes a date.

</details>

## What was checked, even without a finding

<details>
<summary>Core</summary>

- Setup: all runs in &lt;workspace&gt;/runde16/core. My scripts there are test/x.test.ts (E1 to E6), test/z.test.ts, test/w.test.ts (F, G), test/cost.ts, and old/, which holds the store, searcher, plan and stage from before/ with old/test/y.test.ts. I did not run the half-year test or a real container, virtual machine or second computer. Different uptimes were simulated with the stage.
- Existing tests: bun test test/trouble.test.ts -t 'a clock' gives 25 pass.
- Data opened on a computer that has been running longer, clock never touched: the daily limit and the week are broken (finding 1). With the version from before/ both held.
- Two programs with the same data: with different uptimes the limit is gone completely (finding 1). The version from before/ stayed at 10 of 10.
- A restart of the computer that is mistaken for a changed clock: proved, everything waits longer (finding 2).
- Computer without a battery whose clock goes on where it stopped: proved, the waiting times grow by the time it was off (finding 3). A paused virtual machine whose uptime stands still takes the same path through the code. I did not run that case separately.
- Clock right or behind after a start of the computer, set forward later: searches come too early (finding 4).
- Clock set while the app is answering: no early search found for -8 days, but +5 days holds an item back for longer (finding 6).
- Full or locked disk at the moment of the change, simulated by keepTime throwing: nothing goes out meanwhile (6 before, 6 during), and it stops at the limit of 10 afterwards. No finding.
- Crash between two writes, by reading: moving the dates and noting the clock are one transaction, and the NOTICE statements can be repeated without harm. No finding.
- Database from the version before: covered by the existing test for the column met. Its older dates are not covered by 'since', as in finding 4.
- Extreme numbers: keepTime with -1e13, 0 and 8.64e15 throws no error.
- Small steady corrections: covered by the existing test. The booted value stays until the difference exceeds 5 seconds and is then followed. No finding.
- Cost with 200,000 attempts and 200,000 queued items: keepTime takes about 85 ms per call when nothing has changed, 760 to 780 ms when the clock was set, and 820 ms after a restart with all dates in the future. Reading both lists takes 334 ms by comparison. No finding.
- Dates of deleted connections, by reading: spent is moved and noticed like the other tables, and remove() calls keepTime first. No finding.
- Removal of #sent: I found no way past the limits through a clock set during a step of a single program. But #sent did not depend on the stored dates. While one process keeps running, it would have held the limits in the case of two programs in finding 1. It would not have helped after moving the data, because it was only in memory.

</details>
