# Review: Tests

[← All prompts](../README.md) · [Report](../../docs/reports/round-16.md)

|  |  |
|---|---|
| Part of | Round 16: a larger correction that was withdrawn |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 00:11 (CET) |
| Runtime | 6 min |
| of which thinking | 1 min |
| Answers / tool calls | 5 / 11 |
| Output tokens | 8,358 |

## Prompt

```text
You review Retrievarr, a self-hosted program that starts searches in Radarr and Sonarr within strict limits.
Your own copy is in <workspace>/runde16/tests. Work only there, change what you like in it, and touch nothing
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

Your question: do the tests and texts hold what they promise? Build errors into the new code in
src/worker/store.ts and src/worker/searcher.ts and see whether test/trouble.test.ts, plan, searcher or the
default half-year notice them; also check the new entries about the clock in dev/prove-tests.ts. Is the
simulation in test/half-year.test.ts now as strict as it can be (era, noticed, isRecent, the limits), or does
it excuse something that the program should prevent? Run it with a raised probability of clock changes and
restarts of the computer and other seeds than 8000 to 8105, and look into every failure until you know who is
wrong. Check every sentence about the clock in SECURITY-CONCEPT.md, CONCEPT.md and README.md against the
program.
```
