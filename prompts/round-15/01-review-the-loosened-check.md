# Review: The loosened check

[← All prompts](../README.md) · [Report](../../docs/reports/round-15.md)

|  |  |
|---|---|
| Part of | Round 15: a simulation that was made less strict |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 22:50 (CET) |
| Runtime | 42 min |
| of which thinking | 2 min |
| Answers / tool calls | 31 / 71 |
| Output tokens | 35,036 |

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

Your question: is the loosened check still as sharp as it can be, or does it now hide errors that the version
before would have found? Try to disprove the conclusion of the author. Is "met" in the test the same moment as
in the program, or could it allow more than the program is meant to do? Are there histories (several jumps,
small jumps, restarts, a connection that was deleted and added again, orders that were refused) in which the
test now accepts a repeated search although neither the real time nor the clock justifies it? Build errors
into src/worker/plan.ts and src/worker/store.ts around startOf, noticeFuture, begin and datesOf, and see
whether the simulation or the other tests notice them. An error that no test at all notices is a finding.
```
