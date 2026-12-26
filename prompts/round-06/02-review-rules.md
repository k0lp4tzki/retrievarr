# Review: Rules

[← All prompts](../README.md) · [Report](../../docs/reports/round-06.md)

|  |  |
|---|---|
| Part of | Round 6: version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 11:38 (CET) |
| Runtime | 12 min |
| of which thinking | 8 min |
| Answers / tool calls | 23 / 56 |
| Output tokens | 76,313 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary code review of our own unreleased project before it is delivered. The project is
Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile). Version 0.1 only read. Version 0.2 is new: it starts searches, with limits, waiting times and an
emergency stop.

YOUR FOLDER: <workspace>/pruef/regeln
It is your own copy of the project. Run things there and add temporary tests or scripts there. Read README.md,
KONZEPT.md and SICHERHEITSKONZEPT.md first (German), they say what is promised. Architecture: "web" (page,
account, sessions; src/web) and "worker" (connections, keys, plan, searches; src/worker) are two processes
with a fixed list of commands between them (src/shared/protocol.ts). The heart of 0.2 is
src/worker/searcher.ts (the steps), src/worker/plan.ts (what is due, limits), src/worker/store.ts (SQLite),
src/worker/condition.ts (whether an app can take a search), src/worker/handlers.ts (commands),
src/web/server.ts (which commands need the password).

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace> except what is named here. No git,
  no installs, no web requests.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=30000 test/searcher.test.ts -t 'words'"), never the whole suite, never dev/prove-tests.ts, only
  one run at a time, and keep your own scripts below a minute. The shell is Git Bash on Windows. Begin each
  command with: cd '<workspace>/pruef/regeln' && ...
- test/stage.ts shows how to set up store, scanner and searcher with a clock of your own. That is the quickest
  way to try something.

WHAT COUNTS, most important first
1. A search too many: limits exceeded, the same item twice within a week, a search after the emergency stop,
   after switching off or in the dry run, or for something that must not be searched.
2. No search although there should be one: something blocks for ever or far too long, or something never gets
   its turn.
3. A sentence on the page or in the documents that is not true.
4. Crash, hang, unusable page, lost data, a secret in the wrong place.
5. Any other real defect with an effect that the owner would notice.
Not wanted: matters of style or naming, tests for their own sake, features that are planned for later (Docker,
second factor, quiet hours, loop protection, following a download up to its import), theoretical points
without a plausible way to happen.

DECISIONS THAT ARE FINAL (do not report them)
- Defaults 5 searches an hour and 50 a day per app, spread evenly; at most 20 and 200. Queue limit 20: own
  downloads count in any state, those of others only while they load or are queued or delayed. More than 20
  vanished files between two checks end the searches until someone confirms.
- Every problem means a pause of 10 minutes. A single indexer that fails does not end the searches. No pause
  for a wrong system clock of the app.
- An unclear answer to an order counts as "unknown" and is never repeated; the items wait as after a search. A
  refused order uses up budget, but its items get their old waiting time back.
- Raising limits needs no password. Switching off does not abort a request that is on its way. A new key at
  the same address leaves the searches on; a new address switches them off.
- The limits of deleted connections count per kind of app for 24 hours.
- A running search is still followed after a stop, by reading only.
- The start of the counting for waiting times: other profile rules or another reason. Never less than 7 days.
- A season search may cover new releases a little early. Specials and anime are always searched one by one.
- With http:// the key can be read in the network; without containers every program of the same user can read
  database and secret. Both are documented.

HOW TO REPORT
At most 8 findings, the most important first. Each one needs a concrete scenario (state and order of events,
then what goes wrong for the owner) and evidence: best a small test or script that shows it (leave it in your
folder and name it), otherwise the exact lines and why nothing prevents it. Try to refute your own finding
before you report it: look for the guard elsewhere, and read the comments, because many cases are handled on
purpose. An empty list is a good result if that is the truth. Also say in "covered" what you really looked at
and tried, and what you did not get to.

YOUR PART: the rules, compared with the real Radarr and Sonarr. plan.ts, library.ts, condition.ts, arr.ts, and
how searcher.ts reads the end of a search.
The real source code of both apps is on this computer, for reading only:
<workspace>/recherche/decision/src_Radarr_v5.10.4.9218, src_Radarr_v7.1.2.11103, src_Sonarr_v4.0.10.2544 and
src_Sonarr_v4.0.20.3014 (parts of the repositories), more parts in <workspace>/recherche/endpunkte (r5104,
r712, s4010, s4020). Facts that were already checked against it: <workspace>/pruef/fakten/fakten-geprueft.txt
and fakten-geprueft-4.txt.
Check: Are paths, parameters, field names, value ranges and the shape of answers right for the oldest and the
newest supported version, for each of the new requests (queue, health, rootfolder, command list, single
command, order, re-reading of one movie or season)? Are the rules about health, queue, free space and root
folders read the right way round? Does each case in the plan make sense for how the apps really decide: files
with several episodes, seasons with mixed reasons, daily series, specials, anime, movies without dates or not
yet available, unmonitored seasons or series, profiles without upgrades, several profiles in one season? Can a
search lead to a download or a replacement that the owner did not want and that the program could have
foreseen? Is there something open that is never searched, or something searched again and again although it
can never succeed?
```
