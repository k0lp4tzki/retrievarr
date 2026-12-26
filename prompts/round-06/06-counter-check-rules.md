# Counter-check: Rules

[← All prompts](../README.md) · [Report](../../docs/reports/round-06.md)

|  |  |
|---|---|
| Part of | Round 6: version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 11:50 (CET) |
| Runtime | 5 min |
| of which thinking | 3 min |
| Answers / tool calls | 9 / 19 |
| Output tokens | 32,533 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary code review of our own unreleased project before it is delivered. The project is
Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile). Version 0.1 only read. Version 0.2 is new: it starts searches, with limits, waiting times and an
emergency stop.

YOUR FOLDER: <workspace>/pruef/regeln-gegen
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
  command with: cd '<workspace>/pruef/regeln-gegen' && ...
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

YOUR PART: someone else has reviewed the project and reports the findings below. You are the second opinion.
Try to refute each of them. Reproduce it yourself in your own fresh folder; do not trust the description, the
severity or the proposed correction. Files that the finding names are in <workspace>/pruef/regeln and may be
read. Ask of each: does it really happen in this code, can it happen in practice, is there a guard elsewhere,
is it one of the final decisions, what is the effect for the owner? Then give a verdict for every number. If
the proposed correction would break something else or is larger than needed, propose a better one.

FINDINGS
[
 {
  "number": 1,
  "title": "A season search also lets Sonarr download PROPERs for the finished episodes of that season,
  although the program treats finished files as untouchable in a search.",
  "file": "src/worker/plan.ts:173-183 (seasonsToKeepApart / isLeftAlone); wrong assumption in
  src/worker/library.ts:165-168; KONZEPT.md:31 and :52",
  "severity": "medium",
  "scenario": "Sonarr has 'Propers and Repacks' on its default 'Prefer and Upgrade' (the same happens with 'Do
  not Upgrade Automatically'). A season has 4 missing episodes and 6 finished ones. Retrievarr orders one
  SeasonSearch. Sonarr then also judges releases for the 6 finished episodes. A PROPER of the same quality
  passes even though cutoff and target score are reached, as long as it has the profile's minimum score. If
  its score is at least that of the existing file, the finished file is replaced. If it is lower (file 12000,
  PROPER 8000, minimum 7000), Sonarr downloads it and then refuses the import, so a useless download stays in
  the queue. While it stands there, the finished episode counts as loading and the season is only searched one
  by one. In normal feed operation Sonarr prevents this for files older than 7 days, and always with 'Do not
  Upgrade Automatically'. That guard is off for searches, so the unwanted download only happens because of the
  season search. Files of profiles with upgrades switched off are affected in the same way.",
  "evidence": "Program side, run: test/zz-regeln.test.ts, tests 'A' and 'A2/B2' (bun test --timeout=30000
  test/zz-regeln.test.ts). With downloadPropersAndRepacks 'preferAndUpgrade' and 4 missing + 6 finished
  episodes: library.prefersPropers = true, reasons [missing x4, null x6], plan 'season S1 [1,2,3,4]', order
  sent {\"name\":\"SeasonSearch\",\"seriesId\":43,\"seasonNumber\":1}. isLeftAlone only looks at loading, at
  reasons that are switched off, and at 'only missing wanted'. Finished files (reason null) and prefersPropers
  are not considered.\nSonarr side, read in the sources of 4.0.10 and 4.0.20, not run:
  UpgradableSpecification.QualityCutoffNotMet returns true if IsRevisionUpgrade(current, new). IsUpgradable
  returns None for 'downloadPropersAndRepacks != DoNotPrefer && qualityRevisionCompare > 0' before it looks at
  the score. RssSync/ProperSpecification, which holds 'Proper for old file' and 'Proper downloading is
  disabled', begins with 'if (searchCriteria != null) return Accept'. The refusal at import is in
  EpisodeImport/Specifications/UpgradeSpecification: 'qualityCompare == 0 && newFormatScore <
  currentFormatScore' gives 'Not a Custom Format upgrade'. ConfigService default is PreferAndUpgrade.\nThe
  hint 'propers_first' (hints.ts:22-25) only covers open files that already are a PROPER.",
  "fix": "If library.prefersPropers is true, let isLeftAlone also return true for an entry with file !== null
  && reason === null, so such a season is searched episode by episode. If the single season search is
  preferred, say in KONZEPT.md and in a hint that Sonarr may load PROPERs for finished episodes, and correct
  the comment in library.ts.",
  "confidence": "likely"
 },
 {
  "number": 2,
  "title": "A completely missing season with only 2 or 3 episodes is always searched episode by episode, and
  Sonarr refuses every season pack in such a search, so a title that exists only as a pack is never found.",
  "file": "src/worker/plan.ts:186-190 (splitSeason), default seasonFrom = 4",
  "severity": "medium",
  "scenario": "A three-part mini-series is missing completely and is offered only as a season pack, which is
  usual for older titles. Retrievarr orders three EpisodeSearch commands. Sonarr finds the pack each time and
  refuses it with 'Full season pack'. This repeats after 7, 14, 30 and then every 90 days, uses three searches
  of the budget each time, and can never succeed. One SeasonSearch would have found the pack at the first try
  and cost one search. The page only shows 'no download started'. Neither the page nor KONZEPT.md:51 says that
  packs are out of reach below the threshold. Lowering the threshold to 2 helps, but it applies to all series
  and the owner has no reason to think of it.",
  "evidence": "Run: test/zz-regeln.test.ts, tests 'B' and 'A2/B2'. Three missing episodes, default settings:
  plan 'episode S1 [1]', 'episode S1 [2]', 'episode S1 [3]', orders sent [EpisodeSearch [61], EpisodeSearch
  [62], EpisodeSearch [63]], no SeasonSearch.\nSonarr 4.0.10 and 4.0.20, read:
  SingleEpisodeSearchMatchSpecification: 'if (!remoteEpisode.ParsedEpisodeInfo.EpisodeNumbers.Any()) ...
  Reject(\"Full season pack\")' for every single search of a standard series.",
  "fix": "Also choose the season search below seasonFrom if every monitored episode of the season that is
  already out is open, at least 2 units are open, and all are bundled. A pack can then really be accepted, and
  it is one search instead of two or three.",
  "confidence": "shown"
 },
 {
  "number": 3,
  "title": "After a change of the language in a Radarr profile (or of the minimum score step in either app)
  the waiting times do not start again, although KONZEPT.md promises it.",
  "file": "src/worker/library.ts:91-109 (profileShape) and :363-372 (rules hash); KONZEPT.md:55",
  "severity": "medium",
  "scenario": "A Radarr profile demands 'English' (or 'Original'), and a missing film has been searched four
  times without success. The owner notices the mistake and sets the language to 'German' or 'Any'. From now on
  Radarr would accept quite different releases, but Retrievarr sees no change in the profile and keeps the
  90-day wait. The film is not searched for up to 90 days. The same applies to 'Minimum Custom Format Score
  Increment' in Radarr and Sonarr for files with too low a score. The only way out is the button that shortens
  all waiting times, which is described for a new indexer.",
  "evidence": "Run: test/zz-regeln.test.ts, tests 'C' and 'C2'. profile.rules for language English / language
  German / German with minUpgradeFormatScore 5000: '54k7munasf4d' three times, identical. With minFormatScore
  changed: '32a1dbyi4fknq'. Four searches so far, the last 10 days ago: after the language change due = 0, the
  film is waiting with a due date 80 days ahead. After a change of the minimum score instead, due = 1.\nCause:
  profileShape does not pick 'language' and 'minUpgradeFormatScore', so both are missing in
  Bun.hash(JSON.stringify(rules)). The comment on the field says 'Changes with everything that decides which
  releases the app accepts.'\nApp side, read: QualityProfileResource of Radarr 5.10.4 and 7.1.2 has Language
  and MinUpgradeFormatScore, that of Sonarr 4.0.10 has MinUpgradeFormatScore. Radarr's LanguageSpecification
  refuses every release without the wanted language, in searches too.",
  "fix": "Add language: maybe(pick({ id })) and minUpgradeFormatScore: maybe(score) to profileShape. Both then
  enter the hash by themselves. The hash changes once for everybody with the update, which only means that the
  count starts again (never less than 7 days).",
  "confidence": "shown"
 },
 {
  "number": 4,
  "title": "If an indexer in Sonarr only allows season packs for older seasons, a season with 4 or more open
  episodes plus one finished or unmonitored one is searched again and again without any chance.",
  "file": "src/worker/plan.ts:186-190 (splitSeason)",
  "severity": "low",
  "scenario": "The owner has set 'Season Search Maximum Single Episode Age' on his indexers in Sonarr (off by
  default). In an old season 5 of 10 episodes are missing and 5 are finished. Retrievarr always orders a
  SeasonSearch. Sonarr refuses all single episodes ('season pack required') and also the packs, because an
  existing file already meets the cutoff or an episode is not monitored. So nothing can be found, after 7, 14,
  30 and every 90 days. Single episode searches would find the releases, but the plan never falls back to
  them.",
  "evidence": "Read in Sonarr 4.0.10 and 4.0.20, not run: SeasonPackOnlySpecification refuses '!FullSeason'
  releases if searchCriteria.Episodes.Count > 1, SeasonSearchMaximumSingleEpisodeAge > 0 and the last episode
  aired longer ago. With Episodes.Count == 1 it accepts. The option is a field of the indexer (migration 172,
  default 0). In the program splitSeason decides only by the number of open units. The earlier result of a
  season search has no influence, and nothing reads this option.",
  "fix": "After a season search without a download, search the open episodes one by one the next time, if the
  season also contains finished or unmonitored episodes. Otherwise name this Sonarr option as a known limit in
  KONZEPT.md section on season searches.",
  "confidence": "likely"
 },
 {
  "number": 5,
  "title": "A film for which Radarr has no date but only this year as its year counts as released and is
  searched at once, even if it is only announced.",
  "file": "src/worker/library.ts:253-258 (isOut)",
  "severity": "low",
  "scenario": "Minimum availability is 'Announced', and a film planned for later this year has a year in
  Radarr but no cinema, digital or disc date yet. Radarr reports isAvailable = true and no releaseDate.
  Retrievarr lists the film as missing and searches it immediately, because without a date the 14 days of rest
  for new titles do not apply either. A search for a film that is not out yet can only cost budget or hit a
  fake. KONZEPT.md:33 says that exactly this is avoided ('Sonst gälte mit der Einstellung Angekündigt jeder
  geplante Film als fehlend'). It is rare, because a film with a year usually has a date as well.",
  "evidence": "Run: test/zz-regeln.test.ts, test 'F'. Film with released = null and the current year: [\"Nur
  angekündigt (2026)\", available true, released null, \"missing\"], due = 1. The line is 'year > 0 && year <=
  new Date(now).getUTCFullYear()'. The existing test in library.test.ts only covers 1962 and next year, not
  the current year. Radarr, read: GetReleaseDate returns null if none of the three dates is known.",
  "fix": "Use 'year < current year'. The price is that a film without any date that really came out this year
  (some TV films) waits until January. Its comment 'Old movies often have a year only' fits that.",
  "confidence": "shown"
 }
]
```
