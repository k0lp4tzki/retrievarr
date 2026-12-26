# Doubt: Access to the apps

[← All prompts](../README.md) · [Report](../../docs/reports/round-03.md)

|  |  |
|---|---|
| Part of | Round 3: attacks on login, keys and read access |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:46 (CET) |
| Runtime | 23 min |
| of which thinking | 6 min |
| Answers / tool calls | 38 / 72 |
| Output tokens | 82,129 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered. TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the
browser. Two processes: src/web (page, account, sessions) and src/worker (connections, encrypted API keys,
reads the apps), talking through a socket file with a fixed command list in src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde3-reader
Put scripts into <workspace>/runde3-reader/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test test/<name>.test.ts --timeout=20000" runs one test file). dev/fake-arr.ts provides fake
Radarr/Sonarr servers, dev/sample.ts invented libraries, test/app.ts starts the whole program in a temporary
folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Use only localhost and only programs you started yourself. Never contact
other hosts in the local network. Public web pages may be read if your topic needs them, but never send
anything about this user, this computer or this project to a website. Do not use browser-automation or
desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "Titles that are slow to compare block the worker for minutes: every page fails and the connection
  can no longer be removed on the page",
  "severity": "medium",
  "file": "src/worker/plan.ts",
  "line": 95,
  "scenario": "A connected Radarr that is broken, taken over or impersonated in the home network sends about
  25,000 to 40,000 monitored movies without dates. Their titles are 95-99 times U+0301 followed by 95-99 times
  U+0316 (accents in the wrong order). The movie list has only 12 to 19 MB, so every limit is respected. With
  equal dates, longestWaiting falls through to title.localeCompare, which costs a multiple for such text. Each
  'overview' command rebuilds the plan and blocks the worker for longer than the 20 s that WorkerClient waits.
  The pages overview, plan, open items and connections all start with 'overview' (app.js 155, 255, 312, 439),
  so all of them only show 'does not answer', also for the healthy apps, and the remove button never appears.
  A restart does not help, because the list is read again at once. The way out is to switch off the hostile
  app and restart, or to edit the database. evaluate() in handlers.ts is meant to prevent exactly this, but it
  only catches errors, not slowness. The line for 16/17 in section 11 of SICHERHEITSKONZEPT.md ('machen keine
  Seite unbrauchbar') is therefore not true yet. Expected: such a library costs about as much as any other.
  The same comparison in handlers.ts:110 blocks when someone opens the open items of that app.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/sort.ts, buildPlan with 5,000 titles: ordinary titles 18 ms, accents in the wrong order
  4,067 ms (about 233 s extrapolated to 200,000 items). End to end with the real src/worker/main.ts and the
  real WorkerClient: scratch/e2e-sort.ts with 25,000 items (12.1 MB): overview 18,884 ms, the next one
  WorkerGone after 20,001 ms, hints sent at the same time also WorkerGone. scratch/e2e-sort2.ts with 40,000
  items (19.4 MB) after a restart: 'hostile list read 0.4 s after the start', then overview WorkerGone 20,000
  ms, overview WorkerGone 20,001 ms, hints WorkerGone 20,001 ms. That the page then shows no remove button is
  from reading app.js; no browser was used.",
  "fix": "In plan.ts:95 the title is only a tie-break: compare with < and > instead of localeCompare. Tried in
  the copy: the 40,000 case then answers overview in 107 ms, and the arr, library, robust and plan tests still
  pass (47). In handlers.ts:110 sort by a key that is computed once per title and compared with <, for example
  title.slice(0, 60).normalize('NFKD').replace(/\\p{M}+/gu, '').toLowerCase(): 165 ms plus 17 ms for 200,000
  such titles. Cut before normalizing, because normalizing 60,000 accents took 16.7 s. Add one such library to
  robust.test.ts."
 },
 {
  "title": "Cut-off texts keep the whole original in memory, so a hostile app can fill the memory far below
  the item limit",
  "severity": "medium",
  "file": "src/shared/schema.ts",
  "line": 42,
  "scenario": "clip() uses v.slice(0, max). In Bun the short text only points into the long one and keeps it
  alive. A connected Sonarr sends episodes whose title has 980,000 characters. Each item is below 1,000,000
  characters and each list below 100 MB. 300 characters per episode are meant to stay, but about 1 MB stays.
  200,000 allowed items would be about 200 GB, so the limit does not protect. The worker grows until the
  system ends it. start.ts then ends the whole program, and at the next start all apps are read again at once,
  so it repeats. Expected: only the cut-off text stays in memory.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/clip.ts: 300 texts cut to 300 characters keep +300 MB, 600 texts +599 MB. The same traffic
  with the long text in an unused field: +1 MB. scratch/e2e-memory.ts with the real worker, 90 episodes and 88
  MB per list: 282 MB after 1 s, 1,290 MB after 6.5 s, 2,504 MB after 12.8 s with 16 lists asked for (at most
  1,440 episodes). My watchdog ended the process there, so the real out-of-memory end was not observed.
  Control run with the same traffic and the long text in an unused field: peak 222 MB after 32 lists. Separate
  remark: even without this effect the accepted fields are generous. 45,000 files with 100 languages and 1,000
  characters of audio text each took 1,125 MB (scratch/e2e-hints.ts), which extrapolates to about 4.7 GB for
  200,000.",
  "fix": "Make a real copy when something is cut: typeof v !== 'string' ? fail(at) : v.length <= max ? v :
  Buffer.from(v.slice(0, max), 'utf16le').toString('utf16le'). Tried in the copy: the same attack stays at a
  peak of 200 MB, and the four test files pass. In addition keep fewer languages and tracks per file, for
  example at most 30 different ones each."
 },
 {
  "title": "The language comparison for the hints blocks the worker for up to minutes, so start page and hints
  fail for all apps",
  "severity": "medium",
  "file": "src/worker/languages.ts",
  "line": 80,
  "scenario": "A hostile app sends files with 100 times the language 'Chinese' and 250 different three-letter
  audio codes, all within the limits. storedButNotHeard then compares 100 x 4 x 250 texts for every file, and
  this is repeated for every 'hints' command. From about 40,000 files on, the command takes longer than 20 s.
  The hints page fails for all connected apps, and so does the start page, because it waits for overview and
  hints together (app.js:155). Each visit blocks all other commands for that time. Unlike with the titles, the
  connection can still be removed on the connections page once the block is over. Expected: one library cannot
  take the hints away from the others.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/hintcost.ts: findHints for 2,000 such files 1,059 ms, about 106 s extrapolated to 200,000.
  scratch/e2e-hints.ts with the real worker, a healthy app and 45,000 such files (22 % of what is accepted,
  read in 8 s): 'start page: overview 13 ms ok', 'start page: hints 20000 ms WorkerGone', and the overview
  sent right afterwards had to wait another 4,639 ms.",
  "fix": "const heard = new Set(audio); return [...new Set(stored)].filter((name) => CODES[name] &&
  !CODES[name].some((code) => heard.has(code))). Tried in the copy: 43 ms instead of 1,059 ms for 2,000 files,
  tests still pass."
 },
 {
  "title": "The limit of 100 MB per list shuts out real large Radarr libraries completely, from roughly 16,000
  movies on",
  "severity": "low",
  "file": "src/worker/arr.ts",
  "line": 50,
  "scenario": "Someone with a large collection connects Radarr. Radarr sends all movies in one answer without
  paging, indented and with descriptions, pictures, keywords and the file of each movie. Above 100 MB the
  check ends with 'too_large'. Nothing is shown for this app at all, and the user cannot do anything about it.
  The comment at library.ts:50 calls 200,000 items several times what the largest collections have, but for
  movies the byte limit already applies at less than a tenth of that. Sonarr is not affected, because it is
  read series by series.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/large.ts and scratch/large2.ts with invented movies: 16,000 movies with file = 98.2 MB
  (6,136 bytes each) are read in 3.1 s with +45 MB memory. 25,000 movies without file = 112.1 MB (4,485 bytes
  each) end with 'ArrError too_large after 1821 ms'. The size per movie comes from my invented sample and was
  not measured on a real Radarr. The public Radarr source shows that GET /movie has no paging, that the
  MovieFile is set in the list and that the output is indented (WriteIndented = true).",
  "fix": "Raise LONG.bytes for lists, for example to 400 MB. Memory no longer depends on it since the list is
  read item by item (after the fix in clip), and the limits for item size, number of items and time stay. At
  least correct the comment at library.ts:50 and name the limit in the README."
 },
 {
  "title": "A valid score above one billion in any profile makes the whole app unreadable",
  "severity": "low",
  "file": "src/worker/library.ts",
  "line": 69,
  "scenario": "In Radarr or Sonarr someone enters a very high target score, for example 2147483647 for 'never
  stop upgrading'. The apps store scores as 32-bit numbers, so this is valid there. Retrievarr only accepts up
  to 1,000,000,000 and refuses the complete library, even if no movie uses this profile. The message then says
  that the address may lead to another program or a login page, which points in the wrong direction. The same
  limit applies to minFormatScore (line 68) and customFormatScore (line 77).",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/rest.ts with a second profile that no movie uses: cutoffFormatScore 1000000000 'ok 1',
  1000000001 'unexpected_answer', 2147483647 'unexpected_answer'. The public QualityProfileResource.cs of
  Radarr declares 'public int MinFormatScore' and 'public int CutoffFormatScore'.",
  "fix": "Use the range of a 32-bit number, int(-(2 ** 31), 2 ** 31 - 1), in library.ts lines 68, 69 and 77
  and for 'score' in src/shared/protocol.ts:101."
 }
]
```
