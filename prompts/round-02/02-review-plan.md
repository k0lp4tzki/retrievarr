# Review: Plan

[← All prompts](../README.md) · [Report](../../docs/reports/round-02.md)

|  |  |
|---|---|
| Part of | Round 2: core, plan, page, documents |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 22:56 (CET) |
| Runtime | 16 min |
| of which thinking | 8 min |
| Answers / tool calls | 22 / 56 |
| Output tokens | 105,261 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows, based on the quality profiles stored in Radarr/Sonarr, what would still be worth
searching, in which order and why. Version 0.1 is strictly read-only: a dry run, no search is triggered.
TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the browser. Two processes: src/web
(page, account, sessions) and src/worker (connections, encrypted keys, reads the apps), talking through a
socket file with a fixed command list in src/shared/protocol.ts.
KONZEPT.md (German) says what it should do, SICHERHEITSKONZEPT.md which security rules it follows, README.md
how to use it.

Your own copy, the ONLY place where you may create or change files: <workspace>/runde2-plan
Put scripts into <workspace>/runde2-plan/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: is the plan of searches right, and do all numbers the user sees fit together?
Read src/worker/plan.ts, src/worker/handlers.ts, src/worker/hints.ts, src/worker/scanner.ts,
src/worker/connections.ts, src/worker/store.ts, src/shared/protocol.ts, src/shared/schema.ts,
src/shared/throttle.ts, test/plan.test.ts, test/flow.test.ts and sections 3 to 6 of KONZEPT.md.
Write small random experiments (many random libraries, random settings) that check: every wanted item is
covered by exactly one search and nothing else is; season searches only from the chosen number of open
episodes; shares are kept over every stretch of the list as promised; order inside one reason; totals on the
overview equal the lists behind them; paging without gaps or repeats; "fresh" items are left out everywhere in
the same way; days and per-day limits; behaviour with all weights 0, with limits at their borders, with ties,
with items without dates, with dates in the future, with one file for several episodes across the season
threshold, with two connections. Also look at concurrency in scanner.ts and connections.ts: checks started
twice, changes during a check, deletion during a check, a failing app next to a healthy one, abort handling,
and the counter for failed attempts (take, release).
Report wrong numbers, wrong order, lost or doubled items, states that never end, and misleading results.

Be thorough and adversarial, but report only what you can support with a concrete case. An empty list is a
good result if nothing is wrong. Aim to finish within about 12 minutes.
```
