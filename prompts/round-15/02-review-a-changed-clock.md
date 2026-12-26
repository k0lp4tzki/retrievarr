# Review: A changed clock

[← All prompts](../README.md) · [Report](../../docs/reports/round-15.md)

|  |  |
|---|---|
| Part of | Round 15: a simulation that was made less strict |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 22:50 (CET) |
| Runtime | 19 min |
| of which thinking | 2 min |
| Answers / tool calls | 15 / 23 |
| Output tokens | 27,476 |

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

Your question: does the program itself handle a clock that is set back and forward correctly? Do not take the
word of the author. Could the program have known better in the failed case, with what it already stores or
measures, and at what price? Look for real errors around clock changes in src/worker/plan.ts, store.ts,
searcher.ts and scanner.ts: limits per hour and day exceeded, items locked for far too long, items searched
again far too early without any forward jump, a rest or a check that never ends. Run the simulation with many
jumps and different seeds from the ones named here, for both apps, and look into every failure until you know
whether the program or the simulation is wrong. Also check whether the sentence about the clock in
SECURITY-CONCEPT.md under "Known limits" is exactly true.
```
