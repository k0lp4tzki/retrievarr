# Round 6: version 0.2

[← All review rounds](../review-rounds.md)

Four reviewers, four second opinions, and one agent that only asks: what did nobody check?

|  |  |
|---|---|
| Start | Dec 26, 11:38 (CET) |
| Duration | 51 min |
| Findings | 26, of which 26 were justified, 2 without a second opinion |
| Agents | 9, 1:46 h in total |
| Reasoning | level xhigh, 0:40 h of pure thinking time |
| Tool calls | 328 |
| Prompts | [prompts/round-06](../../prompts/round-06/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Searching

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | If a check of the library ends while a step is waiting for an answer, a file that has just vanished with many others is still searched, although more than 20 vanished files should end all searches. | medium | confirmed as **low** |
| 2 | A single failed read of the database in one of the two timers ends the whole program, page included, instead of causing a pause. | medium | confirmed |
| 3 | If the clock is set forward by a week or more while the program runs, everything it has just searched is due again at once and is searched a second time. | low | confirmed |
| 4 | Whoever confirms that 25 files are really gone also confirms all others that a newer check has found missing in the meantime, without having seen their number. | low | confirmed |

<details>
<summary><b>1.</b> If a check of the library ends while a step is waiting for an answer, a file that has just vanished with many others is still searched, although more than 20 vanished files should end all searches.</summary>

**Place:** src/worker/searcher.ts:248 (#examine runs only at the start of a step), 312 (store.lost is asked only once), 362-377 (#choose takes the newest library from the scanner)

**What happens:** Searches are on. A pause has just passed or is being cut short, for example because Radarr had trouble with a disk. The disk is missing and Radarr has forgotten its files. The owner clicks "Jetzt prüfen": scan.start starts the check and a step at the same moment. The step sees no loss yet (lost = 0). While it asks for queue, health and folders, the check ends with 60 missing files. #choose then takes this new library, which nobody has compared with the known files, reads the first vanished movie again and sends its search. Only the next step notices the 60 files and stops. The same happens if the regular check ends during a step. Effect: one search, and possibly a download, for a file that is only on a missing disk. It is at most one per incident, but README and SICHERHEITSKONZEPT promise that nothing is searched there until someone confirms. The folder check does not help if the folder itself is still reachable, for example with several disks behind one path.

**Evidence:** test/probe-checknow.test.ts (handler scan.start, 60 vanished files, one item due): one order is sent for a vanished film while store.lost is still 0, and afterwards lost = 60. This happens when the folders answer at once and also when they take 300 ms. test/probe-events.test.ts: the check ends during each of the five read requests of a step (queue, health, command, rootfolder, movie/#). In all five cases one search for a vanished film goes out, and none after that. The comment at line 367 covers a check that ends in between, but only for justRead, not for vanished files.

**Suggestion:** In the loop of #choose, right after `if (!library) return null;`: `this.#examine(id, lane); if (this.parts.store.lost(id) > 0) return null;`. #examine does nothing if the check is already known. I tried this in my copy: 0 searches in all cases of both probes, and test/searcher.test.ts still passes (83 of 83). The file is back in its original state.

**Second opinion (confirmed as low):** Reproduced with my own test, &lt;workspace&gt;/pruef/suche-gegen/test/gegen-1.test.ts (60 or 3000 known files, all vanish).

Results:
- If the check ends during any of the five read requests of a step (queue, health, command, rootfolder, movie/#), one order goes out for a vanished film. At that moment store.lost is still 0; the next step sets it to 60 and nothing more is sent within 3 hours.
- The same happens through the handler scan.start ("Jetzt prüfen") with 60 and 3000 films, and with answers taking 0 and 60 ms.
- Control: if the check ends before the step begins, 0 orders.

No guard elsewhere: #examine runs only at the start of step(), store.lost is asked once in #next, and WorkerStore.begin does not ask for it. It is not one of the final decisions; it contradicts one of them.

Why low and not medium: it is at most one search per incident, and three things must come together. Many files must vanish while their folder stays reachable (several disks behind one path). A search slot must be free at that moment, which on a click is mostly the case after a pause. The check must end inside a step.

**Suggestion of the second opinion:** Put the question into the permit in #send, directly before store.begin:
`this.#examine(id, this.#lane(id)); if (!this.#stopped && store.lost(id) === 0 && this.#slot(id) <= this.now()) row = store.begin(...)`.

I tried this and the proposed place in #choose in my copy. Both give 0 orders in all cases above, and test/searcher.test.ts passes 83 of 83 with either. The permit also covers a check that ends while the address is looked up for the order itself (test/gegen-1b.test.ts: #choose version 1 order, permit version 0, and the next step shows files\_lost). That remaining order is harmless, though, because the item was chosen from the older library. So the proposed fix is sufficient too; the permit is the more complete place and fits "Letzte Frage vor dem Senden".

</details>

<details>
<summary><b>2.</b> A single failed read of the database in one of the two timers ends the whole program, page included, instead of causing a pause.</summary>

**Place:** src/worker/searcher.ts:107 and 170-172 (#stepAll); src/worker/scanner.ts:44 and 57-58 (scanDue)

**What happens:** Retrievarr runs unattended. Another program keeps worker.db closed to readers for more than 3 seconds, or a read fails once. Possible causes are a backup or virus scanner on Windows, a tool with an exclusive transaction, or a short failure of the disk or network drive. If a 15-second tick falls into that time, connections.list() throws directly in the setInterval callback, outside of the try in step(). Bun ends the worker with code 1, and start.ts then ends the web process too. Without a service that restarts it, nothing is searched any more and the page is gone. A second effect follows from the code (not run): an emergency stop that could not be written because of the same lock lives only in memory, so it is lost with this crash, and after a restart the searches go on.

**Evidence:** probe/locked-worker.ts (real worker process, BEGIN EXCLUSIVE held by a second program): "SQLiteError: database is locked at list (connections.ts:53) at #stepAll (searcher.ts:171)", WORKER ENDED with code 1. probe/locked-program.ts (src/start.ts): "bun run start" has ended with code 1 after 17.1 s, same stack. A lock that begins and ends between two ticks does no harm. scanDue has the same gap: it is async and called with void, and a separate check showed that Bun 1.4.5 also ends with code 1 on an unhandled rejection. There is no handler for uncaught errors in src. Inside step() everything is caught: with exactly one failing store call at every possible place (test/probe-once.test.ts), nothing crashed, blocked or was sent twice.

**Suggestion:** Catch and log errors in both timers: in #stepAll put a try/catch around connections.list(), and in Scanner.start use `this.scanDue().catch(...)` with a log line. The next tick tries again by itself.

**Second opinion (confirmed):** Reproduced with the real worker process, &lt;workspace&gt;/pruef/suche-gegen/gegen/lock.ts (run: `bun gegen/lock.ts stop 20`). A second program holds BEGIN EXCLUSIVE for 20 s. At the next 15-second tick: "SQLiteError: database is locked at list (connections.ts:53) at #stepAll (searcher.ts:171)", worker ends with code 1. By src/start.ts, onExit with a code other than 0 then ends the web process too.

The second effect, which the reviewer had only read in the code, also happens. The emergency stop pressed during the lock was logged as stop\_not\_stored. After the crash and a restart the worker reported stopped=false and sent a search 15 s later. With a service that restarts the program, searches therefore go on after an emergency stop. The page does warn that an unstored stop would be gone after a restart, but here the program causes that restart itself.

scanDue has the same gap: it is called with void, and a separate check (gegen/reject.ts) shows that Bun 1.4.5 ends with code 1 on a rejection from a timer as well as on a thrown error. There is no global handler in src, and step() itself is fully caught.

Limit: it needs an exclusive lock of more than 3 s, or a failed read, exactly at a tick. An ordinary reader or BEGIN IMMEDIATE does not block reads. So it is rare, but the result is a dead program and possibly a lost stop.

**Suggestion of the second opinion:** Catch and log in both timer callbacks, nothing global:
- Searcher.start: `setInterval(() => { try { this.#stepAll(); } catch (error) { this.parts.log('search_crashed', { error: String(error) }); } }, this.every)`. Catching in the timer rather than inside #stepAll keeps errors visible for commands that call wake().
- Scanner.start: `void this.scanDue().catch((error) => this.log('scan_crashed', { error: String(error) }))`.

I ran the first part against the same lock: the worker stays alive, logs one line, and the stop is written by itself as soon as the database is free (stopped = true, stored = true, 0 orders). The Scanner part I did not run.

</details>

<details>
<summary><b>3.</b> If the clock is set forward by a week or more while the program runs, everything it has just searched is due again at once and is searched a second time.</summary>

**Place:** src/worker/plan.ts:113-129 (datesOf) and src/worker/store.ts:366-372 (isRecent) use only the date of the computer; src/worker/searcher.ts:88-89 and 404 keep an independent clock only for the limits

**What happens:** A small computer without a battery-backed clock was off for ten days and starts with its old date. Radarr runs on the same computer and has the same wrong date. Retrievarr checks and starts searching. Then the clock is set right over the network. The items searched minutes ago now look ten days old, both in the attempts of Retrievarr and in lastSearchTime of Radarr, and are searched again. The hourly and daily limits hold, because they also use the time since the start of the computer. So only the few searches between start and correction are doubled. If the app runs elsewhere with a correct clock, its own date prevents this.

**Evidence:** test/probe-once.test.ts, "the clock is set right by ten days while the program runs": 3 movies, 3 orders in the first hour, jump(+10 days), 6 orders one hour later. Each movie was searched twice within about two hours. test/half-year.test.ts does not report this, because its isRecent accepts whichever of the two clocks shows more time (line 123). It may therefore be a known compromise, but README and KONZEPT say without exception that nothing is searched again before 7 days.

**Suggestion:** Keep the time by elapsed() for each item sent since the program started, like #sent, and leave out items sent less than 7 days ago by that clock (in the plan and in the permit). After a restart nobody can know. Otherwise name this limit in the documents.

**Second opinion (confirmed):** Reproduced with test/gegen-34.test.ts (3 films, clock set forward by 10 days while the program runs, app on the same computer):
- Set right after 1 hour: 3 films searched before, all 3 searched a second time within a day.
- After 5 minutes: 1 film twice.
- After 1 minute: none twice, but in the stand-in app the search was still running then, so do not read a general rule into that.
- App elsewhere with the right time: none twice, because its own date protects the items.

The limits hold in every case. SICHERHEITSKONZEPT promises only the limits for a wrong clock, but KONZEPT section 4 says without exception "Früher als nach 7 Tagen wird nie dasselbe gesucht", and README says the same in other words.

In practice very small: the computer must have been off for 7 days or more, have no battery-backed clock, run Radarr on the same machine, and get its time only minutes after the searches have begun. Then one or a few titles are searched twice, once. test/half-year.test.ts accepts this on purpose or by its construction (isRecent takes the larger of the two clocks); no comment names it.

**Suggestion of the second opinion:** One sentence in KONZEPT.md section 4 (and among the known limits in SICHERHEITSKONZEPT.md): the waiting times follow the clock of the server; if it is set forward by days while the program runs, what was searched just before can be searched once more.

I advise against the proposed code for this effect. It needs a second memory per item in the plan as well as in the permit. Built only into the permit, the refused item would stay at the top of the plan and hold up all others for days.

</details>

<details>
<summary><b>4.</b> Whoever confirms that 25 files are really gone also confirms all others that a newer check has found missing in the meantime, without having seen their number.</summary>

**Place:** src/worker/searcher.ts:286-292 (acceptLoss); src/worker/handlers.ts:228-233; src/web/public/app.js:349-355 (sends only the connection)

**What happens:** The page says that 25 files have vanished. The owner really deleted those and opens the confirmation, which says "Es geht um 25 Dateien". While the window is open, the next check ends, and now a whole disk is missing. The owner types the password and confirms. acceptLoss saves the newest library as the new normal state, so all 300 files count as confirmed. The protection is then off for this disk, and Retrievarr searches for them bit by bit, up to 50 a day. It takes an unlucky moment: the check has to end between opening the window and confirming, or up to 15 seconds before the window is opened.

**Evidence:** test/probe-once.test.ts, "more files have vanished than the ones someone says yes to": overview shows lost = 25, a check then finds 300 missing, overview still shows 25, files.accept is called. Result: { shown: 25, stillShown: 25, lostAfterwards: 0, ordersInADay: 51 } (the 51st falls just after the first 24 hours).

**Suggestion:** Send the number shown along with files.accept, and refuse if the number for the current library is higher (for example with the existing code changed\_meanwhile), so that the page shows the new number first.

**Second opinion (confirmed):** Reproduced with test/gegen-34.test.ts through the real handlers: the overview shows 25, then a check finds 300 missing, then files.accept is called. It is accepted, lost becomes 0, and 51 orders follow within the day. This happens both when no step has looked at the new check yet (overview still 25) and when the overview already says 300 but the open question still names 25: in src/web/public/app.js, lossView keeps the old number in the open dialog and sends only the connection.

No guard: acceptLoss saves whatever the scanner holds now. Losses found after the confirmation are caught again, because the comparison then starts from the confirmed state.

In practice rare: 25 files must really be gone, and a disk must fail and a check must end exactly while the question is open or up to 15 s before. Checks run only every six hours, at the start and on a click. The limits still apply, and it can be stopped. Hence low.

**Suggestion of the second opinion:** Send the shown number along and compare it in the worker:
- protocol.ts: files.accept takes `lost: count`.
- app.js: send `{ connection: id, lost }`.
- acceptLoss(id, seen): first `this.#examine(id, this.#lane(id))`, then refuse if `store.lost(id) > seen`. The #examine is necessary, otherwise a check that no step has looked at yet slips through.

Tried in my copy: refused in both cases, lost stays 300, 0 orders. The tests on vanished files in switches, controls and searcher pass, after adding the number in test/switches.test.ts. test/flow.test.ts line 154 also calls the command and needs the number; I did not run it.

Do not reuse changed\_meanwhile as it is: its text says "Diese Verbindung wurde inzwischen geändert oder gelöscht", which would be untrue here. Add an own refusal such as more\_lost, with a sentence that meanwhile more files are missing and the page shows the new number.

</details>

## Rules

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A season search also lets Sonarr download PROPERs for the finished episodes of that season, although the program treats finished files as untouchable in a search. | medium | confirmed as **low** |
| 2 | A completely missing season with only 2 or 3 episodes is always searched episode by episode, and Sonarr refuses every season pack in such a search, so a title that exists only as a pack is never found. | medium | confirmed |
| 3 | After a change of the language in a Radarr profile (or of the minimum score step in either app) the waiting times do not start again, although KONZEPT.md promises it. | medium | confirmed |
| 4 | If an indexer in Sonarr only allows season packs for older seasons, a season with 4 or more open episodes plus one finished or unmonitored one is searched again and again without any chance. | low | confirmed |
| 5 | A film for which Radarr has no date but only this year as its year counts as released and is searched at once, even if it is only announced. | low | confirmed |

<details>
<summary><b>1.</b> A season search also lets Sonarr download PROPERs for the finished episodes of that season, although the program treats finished files as untouchable in a search.</summary>

**Place:** src/worker/plan.ts:173-183 (seasonsToKeepApart / isLeftAlone); wrong assumption in src/worker/library.ts:165-168; KONZEPT.md:31 and :52

**What happens:** Sonarr has 'Propers and Repacks' on its default 'Prefer and Upgrade' (the same happens with 'Do not Upgrade Automatically'). A season has 4 missing episodes and 6 finished ones. Retrievarr orders one SeasonSearch. Sonarr then also judges releases for the 6 finished episodes. A PROPER of the same quality passes even though cutoff and target score are reached, as long as it has the profile's minimum score. If its score is at least that of the existing file, the finished file is replaced. If it is lower (file 12000, PROPER 8000, minimum 7000), Sonarr downloads it and then refuses the import, so a useless download stays in the queue. While it stands there, the finished episode counts as loading and the season is only searched one by one. In normal feed operation Sonarr prevents this for files older than 7 days, and always with 'Do not Upgrade Automatically'. That guard is off for searches, so the unwanted download only happens because of the season search. Files of profiles with upgrades switched off are affected in the same way.

**Evidence:** Program side, run: test/zz-regeln.test.ts, tests 'A' and 'A2/B2' (bun test --timeout=30000 test/zz-regeln.test.ts). With downloadPropersAndRepacks 'preferAndUpgrade' and 4 missing + 6 finished episodes: library.prefersPropers = true, reasons \[missing x4, null x6\], plan 'season S1 \[1,2,3,4\]', order sent {"name":"SeasonSearch","seriesId":43,"seasonNumber":1}. isLeftAlone only looks at loading, at reasons that are switched off, and at 'only missing wanted'. Finished files (reason null) and prefersPropers are not considered.
Sonarr side, read in the sources of 4.0.10 and 4.0.20, not run: UpgradableSpecification.QualityCutoffNotMet returns true if IsRevisionUpgrade(current, new). IsUpgradable returns None for 'downloadPropersAndRepacks != DoNotPrefer &amp;&amp; qualityRevisionCompare &gt; 0' before it looks at the score. RssSync/ProperSpecification, which holds 'Proper for old file' and 'Proper downloading is disabled', begins with 'if (searchCriteria != null) return Accept'. The refusal at import is in EpisodeImport/Specifications/UpgradeSpecification: 'qualityCompare == 0 &amp;&amp; newFormatScore &lt; currentFormatScore' gives 'Not a Custom Format upgrade'. ConfigService default is PreferAndUpgrade.
The hint 'propers\_first' (hints.ts:22-25) only covers open files that already are a PROPER.

**Suggestion:** If library.prefersPropers is true, let isLeftAlone also return true for an entry with file !== null &amp;&amp; reason === null, so such a season is searched episode by episode. If the single season search is preferred, say in KONZEPT.md and in a hint that Sonarr may load PROPERs for finished episodes, and correct the comment in library.ts.

**Second opinion (confirmed as low):** PROGRAM SIDE, REPRODUCED (test/zz-gegen.test.ts, 'F1'): 4 missing + 6 finished episodes give one SeasonSearch, whatever downloadPropersAndRepacks says. I then put a finished episode into the fake queue as a download that never gets imported. The remaining episodes were searched one by one for the rest of the 30 days. isLeftAlone (plan.ts:178-183) does not look at prefersPropers. An existing test even expects a season search over finished files ('done' -&gt; \['season'\]), on the assumption that the app refuses everything for them.

SONARR SIDE, NOT VERIFIED: I had no sources and did not run it. From memory the description fits: a higher revision of the same quality passes before the score is looked at, and the 7-day guard for propers applies only outside of searches. The program's own page text agrees: words.js:383 says that even with upgrades switched off a PROPER or REPACK can still replace the file.

WHY ONLY LOW: Sonarr only does what its own setting 'Prefer and Upgrade' asks for. By the reviewer's own reading, the finished file is only replaced if the new score is not lower. KONZEPT.md:52 already says that Sonarr may load or replace every monitored episode in a season search. What remains is an occasional useless download. If it gets stuck it does not count for the queue limit of 20, because finished episodes have no attempts and countDownloads then only counts it while it moves. What is not true is KONZEPT.md:31 ('ist sie fertig', under 'Was die App ohnehin ablehnt') and the comment in library.ts:165-168.

**Suggestion of the second opinion:** Do not take the proposed change of isLeftAlone. I measured it: 20 seasons with 6 missing and 4 finished episodes each need 120 searches instead of 20, and that with Sonarr's default setting. Correct the text instead. In KONZEPT.md:52 add: 'Bevorzugt Sonarr PROPER und REPACK (Voreinstellung), kann es dabei auch fertige Folgen durch eine nachgebesserte Ausgabe derselben Qualität ersetzen. Mit „Nicht bevorzugen“ in Sonarr geschieht das nicht.' Correct the comment in library.ts:165-168 in the same way.

</details>

<details>
<summary><b>2.</b> A completely missing season with only 2 or 3 episodes is always searched episode by episode, and Sonarr refuses every season pack in such a search, so a title that exists only as a pack is never found.</summary>

**Place:** src/worker/plan.ts:186-190 (splitSeason), default seasonFrom = 4

**What happens:** A three-part mini-series is missing completely and is offered only as a season pack, which is usual for older titles. Retrievarr orders three EpisodeSearch commands. Sonarr finds the pack each time and refuses it with 'Full season pack'. This repeats after 7, 14, 30 and then every 90 days, uses three searches of the budget each time, and can never succeed. One SeasonSearch would have found the pack at the first try and cost one search. The page only shows 'no download started'. Neither the page nor KONZEPT.md:51 says that packs are out of reach below the threshold. Lowering the threshold to 2 helps, but it applies to all series and the owner has no reason to think of it.

**Evidence:** Run: test/zz-regeln.test.ts, tests 'B' and 'A2/B2'. Three missing episodes, default settings: plan 'episode S1 \[1\]', 'episode S1 \[2\]', 'episode S1 \[3\]', orders sent \[EpisodeSearch \[61\], EpisodeSearch \[62\], EpisodeSearch \[63\]\], no SeasonSearch.
Sonarr 4.0.10 and 4.0.20, read: SingleEpisodeSearchMatchSpecification: 'if (!remoteEpisode.ParsedEpisodeInfo.EpisodeNumbers.Any()) ... Reject("Full season pack")' for every single search of a standard series.

**Suggestion:** Also choose the season search below seasonFrom if every monitored episode of the season that is already out is open, at least 2 units are open, and all are bundled. A pack can then really be accepted, and it is one search instead of two or three.

**Second opinion (confirmed):** REPRODUCED over 200 days (test/zz-gegen.test.ts, 'F2'): a season with 3 of 3 episodes missing and default settings gets 15 orders, all of them EpisodeSearch (5 rounds of 3). With seasonFrom = 2 the same season gets 5 SeasonSearch orders. No guard elsewhere: splitSeason only counts the open units and does not know that the season is missing completely.

That Sonarr refuses packs in a single-episode search ('Full season pack') matches what I know of its code, but I did not run or read it here. The threshold itself is documented (KONZEPT.md:51, settings page). The consequence is not: the hint only says that one search 'is enough'.

For a mini-series with 2 or 3 parts that is only offered as a pack, this means no success ever, at two to three times the budget. The owner can work around it with the threshold 2, but has no reason to think of it.

**Suggestion of the second opinion:** The direction is right, but the condition should be stricter and simpler: EVERY monitored episode of the season is open, not only those already out. To my knowledge Sonarr refuses a pack as long as an episode has not aired, so the looser condition gains nothing. In buildPlan: const all = group(entries, seasonOf); then splitSeason(open, apart.has(season) ? Infinity : open.length === all.get(season)?.length ? 2 : settings.seasonFrom). The check for 'apart' must stay first.

Tried in zz-fix: 5 SeasonSearch orders instead of 15 single ones, 34 plan tests pass. Two tests have to be adapted because they use completely open seasons with 3 units ('four or more gaps become one search, fewer stay single' and 'a file with several episodes counts once'). half-year.test.ts:129 also demands at least seasonFrom open episodes and needs the same exception; I did not run that test. Add the exception to KONZEPT.md:51 and to seasonFromHint in words.js, otherwise those sentences become untrue.

</details>

<details>
<summary><b>3.</b> After a change of the language in a Radarr profile (or of the minimum score step in either app) the waiting times do not start again, although KONZEPT.md promises it.</summary>

**Place:** src/worker/library.ts:91-109 (profileShape) and :363-372 (rules hash); KONZEPT.md:55

**What happens:** A Radarr profile demands 'English' (or 'Original'), and a missing film has been searched four times without success. The owner notices the mistake and sets the language to 'German' or 'Any'. From now on Radarr would accept quite different releases, but Retrievarr sees no change in the profile and keeps the 90-day wait. The film is not searched for up to 90 days. The same applies to 'Minimum Custom Format Score Increment' in Radarr and Sonarr for files with too low a score. The only way out is the button that shortens all waiting times, which is described for a new indexer.

**Evidence:** Run: test/zz-regeln.test.ts, tests 'C' and 'C2'. profile.rules for language English / language German / German with minUpgradeFormatScore 5000: '54k7munasf4d' three times, identical. With minFormatScore changed: '32a1dbyi4fknq'. Four searches so far, the last 10 days ago: after the language change due = 0, the film is waiting with a due date 80 days ahead. After a change of the minimum score instead, due = 1.
Cause: profileShape does not pick 'language' and 'minUpgradeFormatScore', so both are missing in Bun.hash(JSON.stringify(rules)). The comment on the field says 'Changes with everything that decides which releases the app accepts.'
App side, read: QualityProfileResource of Radarr 5.10.4 and 7.1.2 has Language and MinUpgradeFormatScore, that of Sonarr 4.0.10 has MinUpgradeFormatScore. Radarr's LanguageSpecification refuses every release without the wanted language, in searches too.

**Suggestion:** Add language: maybe(pick({ id })) and minUpgradeFormatScore: maybe(score) to profileShape. Both then enter the hash by themselves. The hash changes once for everybody with the update, which only means that the count starts again (never less than 7 days).

**Second opinion (confirmed):** REPRODUCED with scanner, store and searcher (test/zz-gegen.test.ts, 'F3'): a missing film was searched 4 times in 60 days, then the profile changed. After language English -&gt; German the next search came 82 days later. After a change of the minimum score instead, it came after 1 day.

Cause: profileShape (library.ts:91-109) does not pick language and minUpgradeFormatScore, so they are not in the hash. This contradicts KONZEPT.md:55 ('Ändern sich die Regeln im Profil ..., beginnt die Zählung neu') and the comment on Profile.rules. It is not one of the final decisions; those name 'other profile rules' as a reason to start again. The only way out is the button that shortens all waiting times, which is described for a new indexer.

**Suggestion of the second opinion:** DO NOT take the correction as proposed: maybe(pick({ id })) breaks Radarr. The local id check is int(0, 2^31-1), but Radarr uses -1 for 'Any' and -2 for 'Original'. Tried in zz-fix/test/zz-fix3.test.ts: with 'German' the check works, with 'Any' and 'Original' the whole library check fails with 'unexpected\_answer', so nothing in Radarr would be shown or searched any more.

Use the name instead, as fileShape already does: language: maybe(pick({ name: clip(60) })), plus minUpgradeFormatScore: maybe(score). Tried: all three languages are read, each gives its own hash, and all 26 tests in library.test.ts pass. Add a profile with language { id: -1, name: 'Any' } to dev/sample.ts, because the sample profile has no language and the existing tests would not notice the mistake.

</details>

<details>
<summary><b>4.</b> If an indexer in Sonarr only allows season packs for older seasons, a season with 4 or more open episodes plus one finished or unmonitored one is searched again and again without any chance.</summary>

**Place:** src/worker/plan.ts:186-190 (splitSeason)

**What happens:** The owner has set 'Season Search Maximum Single Episode Age' on his indexers in Sonarr (off by default). In an old season 5 of 10 episodes are missing and 5 are finished. Retrievarr always orders a SeasonSearch. Sonarr refuses all single episodes ('season pack required') and also the packs, because an existing file already meets the cutoff or an episode is not monitored. So nothing can be found, after 7, 14, 30 and every 90 days. Single episode searches would find the releases, but the plan never falls back to them.

**Evidence:** Read in Sonarr 4.0.10 and 4.0.20, not run: SeasonPackOnlySpecification refuses '!FullSeason' releases if searchCriteria.Episodes.Count &gt; 1, SeasonSearchMaximumSingleEpisodeAge &gt; 0 and the last episode aired longer ago. With Episodes.Count == 1 it accepts. The option is a field of the indexer (migration 172, default 0). In the program splitSeason decides only by the number of open units. The earlier result of a season search has no influence, and nothing reads this option.

**Suggestion:** After a season search without a download, search the open episodes one by one the next time, if the season also contains finished or unmonitored episodes. Otherwise name this Sonarr option as a known limit in KONZEPT.md section on season searches.

**Second opinion (confirmed):** PROGRAM SIDE, REPRODUCED (test/zz-gegen.test.ts, 'F4'): with 5 of 10 episodes missing and no download ever, 200 days bring five SeasonSearch orders and nothing else. An earlier result has no influence on the kind of search.

SONARR SIDE, NOT VERIFIED: from memory the option exists per indexer, is off by default, and refuses single episodes when more than one episode is searched and the season is old enough.

It only concerns owners who have set this option themselves, and any other season search in Sonarr would then behave the same way. There is a working way out: with seasonFrom = 50 (the maximum) the same season was searched episode by episode in my run. Nothing in the documents points to it.

**Suggestion of the second opinion:** One sentence is enough, in KONZEPT.md section 7, where the limits of season searches already stand: 'Ist bei einem Indexer in Sonarr ein Höchstalter für einzelne Folgen bei der Staffelsuche eingestellt, lehnt Sonarr in älteren Staffeln einzelne Folgen ab. Dann hilft es, „Ganze Staffel suchen ab“ hoch einzustellen.' The proposed fallback to single searches is larger than needed: it would multiply the searches for everybody after each season search without a download. It also cannot work as described, because the program only keeps monitored episodes and does not know the unmonitored ones.

</details>

<details>
<summary><b>5.</b> A film for which Radarr has no date but only this year as its year counts as released and is searched at once, even if it is only announced.</summary>

**Place:** src/worker/library.ts:253-258 (isOut)

**What happens:** Minimum availability is 'Announced', and a film planned for later this year has a year in Radarr but no cinema, digital or disc date yet. Radarr reports isAvailable = true and no releaseDate. Retrievarr lists the film as missing and searches it immediately, because without a date the 14 days of rest for new titles do not apply either. A search for a film that is not out yet can only cost budget or hit a fake. KONZEPT.md:33 says that exactly this is avoided ('Sonst gälte mit der Einstellung Angekündigt jeder geplante Film als fehlend'). It is rare, because a film with a year usually has a date as well.

**Evidence:** Run: test/zz-regeln.test.ts, test 'F'. Film with released = null and the current year: \["Nur angekündigt (2026)", available true, released null, "missing"\], due = 1. The line is 'year &gt; 0 &amp;&amp; year &lt;= new Date(now).getUTCFullYear()'. The existing test in library.test.ts only covers 1962 and next year, not the current year. Radarr, read: GetReleaseDate returns null if none of the three dates is known.

**Suggestion:** Use 'year &lt; current year'. The price is that a film without any date that really came out this year (some TV films) waits until January. Its comment 'Old movies often have a year only' fits that.

**Second opinion (confirmed):** REPRODUCED (test/zz-gegen.test.ts, 'F5'): a film without a date and with the current year is 'missing' and is searched 5 times in 200 days. The line in isOut (library.ts:257) does this on purpose for films with a year only. The existing test covers 1962 and next year, but not the current year.

The effect is small: about five searches within the limits for a rare film. From memory it can only happen with minimum availability 'Announced', because without any date Radarr does not call a film available otherwise. With that setting Radarr itself would also take any release of it from the feed. KONZEPT.md:33 is incomplete here, since it only speaks of the release date.

**Suggestion of the second opinion:** Leave the code as it is. The proposed 'year &lt; current year' does more harm. Tried in zz-fix/test/zz-cost.test.ts: a film of 2026 with a year only, for example a TV film shown in January, is not searched on 20 January, 30 June or 26 December 2026, and only counts as missing from January 2027. Up to a year without a search is worse than five searches too many. At most, complete KONZEPT.md:33: 'Nennt Radarr kein Datum, zählt das Jahr.'

</details>

## Protection

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | With a full disk the emergency stop fails: the web process answers 500, usually before it has told the worker anything. | high | confirmed |
| 2 | A search still goes out although more than 20 files have vanished, if the check that notices this ends while a search step is under way. | medium | confirmed as **low** |
| 3 | An app that claims absurd download numbers makes the overview fail for all apps, and with it the page on which the connection could be deleted. | medium | confirmed as **low** |
| 4 | Titles of a deleted connection can stay readable in worker.db, although the document says they disappear at once. | low | confirmed |
| 5 | A single root folder whose free space is negative or above 2^53 ends all searches of that app for good. | low | confirmed |
| 6 | The memory figures for a compromised app in section 11 are too low for what is new in 0.2. | low | confirmed |
| 7 | Section 11 does not say that a stolen session can also switch off the space check, the queue pause and disabled reasons. | low | confirmed |

<details>
<summary><b>1.</b> With a full disk the emergency stop fails: the web process answers 500, usually before it has told the worker anything.</summary>

**Place:** src/web/auth.ts:174 (touchSession), src/web/server.ts:281 (addEvent after the command), src/web/store.ts:147 and 164-173

**What happens:** Searches are on and downloads fill the disk that also holds the data folder. The owner opens the page, or it has been open for more than a minute, and clicks the stop. sessionFor() first writes 'seenAt' to web.db. That write throws, so the answer is 500 and the worker never hears of the stop. seenAt stays old, so every further request fails the same way: overview, switching off, even GET /. As soon as there is room again, the searches go on, although the owner pressed stop.

If the last request was less than a minute ago, the stop does arrive. But writing the event afterwards throws, the answer is again 500, and the page says 'Der Notstopp ist nicht angekommen' (app.js:66-69), which is wrong.

Section 7 and section 11 promise the opposite: 'Er wirkt auch, wenn die Festplatte voll ist. Dann sagt die Seite, dass er sich nicht speichern ließ.' The existing tests only let the worker's store fail, never web.db.

**Evidence:** test/pruef-1-full-disk.test.ts runs the whole program. From one moment on, every INSERT/UPDATE/DELETE in both databases throws 'database or disk is full'. This is a simulated error, not a really full volume.

Case B, session last seen 61 s ago: 'B stop -&gt; 500 {"error":"internal"}', 'B overview -&gt; 500', 'B off -&gt; 500', 'B GET / -&gt; 500', and once writing works again 'stopped = false'. The worker log has no search\_stopped line.

Case A, within the minute: 'A stop -&gt; 500 {"error":"internal"}', while the worker logs 'search\_stopped changed=true stored=false' and the overview says stopped true.

A WAL file that has already grown can be overwritten for a while without new space, so on a real disk the failure can start a little later.

**Suggestion:** Being unable to write must not end a request. Catch the error around touchSession in sessionFor (the session is valid anyway). In addEvent, catch and log a failed insert, because the log line is already written before it. Add a test in which web.db cannot be written.

**Second opinion (confirmed):** Reproduced through the whole program without the reviewer's mock: a second connection held the write lock on web.db, so SQLite itself refused every write (test/gegen-1-web-db.test.ts).

Session last seen 61 s ago: stop -&gt; 500, GET / -&gt; 500, afterwards stopped=false, and the worker log has no search\_stopped line. Session within the minute: stop -&gt; 500, although the worker logs search\_stopped changed=true and the overview says stopped=true. In that case the sentence 'Der Notstopp ist nicht angekommen' is false.

I found no guard. validSession() runs before the route, and addEvent runs unprotected after the command. Sections 7 and 11 promise the opposite.

Three things soften it:
- web.db and worker.db lie in the same data folder. While the disk is really full, begin() cannot write either, so no search goes out (trouble.test.ts covers that). The harm comes afterwards: once there is room, searches go on although stop was pressed.
- When the stop is lost, the page says so correctly and advises ending the program.
- A WAL file that has already grown can take writes for a while longer.

I did not test on a really full volume. I keep 'high' because the central safety function and the whole page fail in exactly the situation the document names.

**Suggestion of the second opinion:** Two small places, tried in fixed/: stop, GET / and overview then answer 200, and stopped=true also with both databases blocked (stored=false). sessions, login, searcher and trouble tests still pass.

1. In sessionFor, catch errors around touchSession, and also around removeSession for expired sessions.
2. In addEvent, catch and log a failed insert. Let resetAccount call the raw insert, so that a reset without its 'login\_reset' entry still fails: signedInFrom relies on that entry.

This does not help someone who still has to sign in: login needs a new row in web.db and answers 500 (shown). Add half a sentence to section 7: the stop works on a full disk only in a session that is already open, otherwise end the program.

</details>

<details>
<summary><b>2.</b> A search still goes out although more than 20 files have vanished, if the check that notices this ends while a search step is under way.</summary>

**Place:** src/worker/searcher.ts:248 (#examine only at the start of a step), 364-379 (#choose takes over the new library), 402 (permit)

**What happens:** A step begins with the old library and waits for queue, health, tasks and root folders. The folder request may take up to 60 s, and is slow exactly when a disk has trouble. Meanwhile a complete check ends and reports 30 files as gone. #choose picks the new library up on purpose ('A whole check has ended in the meantime'), plans the vanished files as 'missing', reads one again and sends the search. Only the next step looks at the loss and pauses.

'Jetzt prüfen' starts check and step at the same moment (handlers.ts:195-199), so this can happen when someone looks into a missing drive. The app may then load a file again that is only on an unplugged disk. It is one search per such event. Section 7 says that in this case nothing more is searched.

**Evidence:** test/pruef-3-lost-files.test.ts: 30 movies with files, 5 of them to be upgraded, and all files vanish.

'before the step -&gt; lost 30 orders \[\] files\_lost' (correct).

'during the step -&gt; lost 30 orders \[{"name":"MoviesSearch","movieIds":\[61\]}\]', with the log order search\_started, files\_lost, search\_paused.

store.begin() checks stop, switch, limits and waiting time, but not 'lost'. Nothing compares lane.examined with the current check before sending.

**Suggestion:** In the permit callback, or at the top of the loop in #choose, stop the step if scanner.view(id).checkedAt !== lane.examined. The next step then examines the new check first. In addition, begin() could refuse when lost(connection) &gt; 0.

**Second opinion (confirmed as low):** Reproduced with the real command scan.start ('Jetzt prüfen') and 30 vanished files (test/gegen-2-lost.test.ts): lost=30, and exactly one search still went out. Its log line comes before files\_lost. In the next three hours there was none.

The slow folder request is not needed. With a small library it also happened when the folders answered at once, because check and step start together. The normal six-hourly check can hit the same gap.

No guard exists: #examine runs only at the start of a step, #choose takes over the new library on purpose, and begin() does not ask for 'lost'.

I rate it lower than reported. It needs more than 20 vanished files and a check that ends during the short time of a step that really sends. The result is always one single search per event. It still breaks the sentence in section 7 ('sucht Retrievarr in dieser App nichts mehr').

**Suggestion of the second opinion:** One condition in the permit callback in #send, next to #stopped and #slot: only call store.begin if scanner.view(id).checkedAt === this.#lanes.get(id)?.examined.

This is better than a check at the top of the loop in #choose, because it also covers the wait for the name lookup right before sending. The step then ends as 'held'. There is no ten-minute rest, because the rest belongs to the old check, so the next step examines the new one first.

Tried: 0 searches with 30 vanished files, normal searching with 15. All 83 searcher tests, 32 trouble tests and the half-year simulation pass. The extra check for lost in begin() is not needed.

</details>

<details>
<summary><b>3.</b> An app that claims absurd download numbers makes the overview fail for all apps, and with it the page on which the connection could be deleted.</summary>

**Place:** src/shared/protocol.ts:133 and 180 (count up to 1e9), src/worker/store.ts:346-354 (sum), src/worker/searcher.ts:445 (up to 999999 per search)

**What happens:** A compromised or broken app answers every search with '999999 reports downloaded'. After 1001 searches within 30 days (5 days at the highest limit, about 20 at the default) the sum for 'lately.grabbed' exceeds 1e9. The output check then refuses the whole overview answer, not just this app's part, because the check runs after evaluate() in handlers.ts.

From then on, Übersicht, Als Nächstes, Verlauf, Offen, Hinweise and Verbindungen all fail, because each of them calls look() first (app.js:308, 513, 595, 629, 717, 762). The owner can no longer delete or edit the bad connection on the page, and sees no state for the healthy apps either. It lasts until enough searches are older than 30 days. The stop button still works.

This contradicts the comment in handlers.ts:34 ('must not break the pages: then nobody could remove it any more').

**Evidence:** test/pruef-5-overview.test.ts, with the stand-in app and brings = 999999: 'searches 1001 \| days 5.1 \| lately {"searches":1001,"grabbed":1000998999} \| overview: Error: unfit answer, Invalid: invalid value: overview.connections\[\].search.lately.grabbed'. With 936 searches it was still ok. A second, innocent Sonarr was connected and is lost from the page as well.

**Suggestion:** Cap the number when it is read, for example Math.min(Number(number), 1000) in #follow, or cap the sum in broughtSince with MIN(..., 1000000000).

**Second opinion (confirmed as low):** Reproduced (test/gegen-3-5.test.ts). The program stores 999999 from real searches. I inserted further rows of the same kind directly into the database. With 1000 searches the overview is ok. With 1001 it fails for all apps: 'unfit answer, invalid value: overview.connections\[\].search.lately.grabbed'. The check of the whole answer runs after evaluate(), so evaluate() does not catch it.

In app.js six of the eight pages call look() without a catch, among them Verbindungen, so the connection cannot be deleted there. Settings, account and the stop still work. Deleting it past the page works and repairs everything at once.

1001 searches in 30 days are possible with the default limits (about 20 days).

I rate it lower because only a deliberately hostile app does this: real apps report 0 or a few downloads per search. It still contradicts the stated aim in handlers.ts:34.

**Suggestion of the second opinion:** Smallest: in #follow accept only up to three digits, /\b(\d{1,3}) reports? downloaded/. An absurd number then counts as 'not known' (null) instead of being stored as an invented value. With 10,000 kept searches the sum can no longer reach 1e9. Tried: 999999 becomes null and the searcher tests pass.

</details>

<details>
<summary><b>4.</b> Titles of a deleted connection can stay readable in worker.db, although the document says they disappear at once.</summary>

**Place:** src/worker/store.ts:77 (secure\_delete) and 175-186 (remove)

**What happens:** Someone has three or more connections whose searches are mixed in the table, and deletes one. SQLite overwrites deleted rows, but not old copies of rows that remain in the unused part of a page after pages were split or merged. One to three titles of the deleted connection then stay in the file, and in every later backup of it.

Section 6 says: 'Eine entfernte Verbindung verschwindet mit ihrem Verlauf sofort aus den Dateien des Programms.' The existing test deletes a connection without any history.

**Evidence:** pruef/traces4.ts uses the real store with random ordinary titles, 300 rounds, and deletes connections with store.remove().

Four connections: titles left in 4 of 13 runs, for example 'TAG1Q unter Uhrmacherin Eis nach Eis (2020)'. Three connections: 2 of 17 runs. Two connections: none in 8 longer runs.

In all cases the table itself has no such rows any more. In the three-connection runs I also ran VACUUM, after which none was left.

test/pruef-2-deleted.test.ts shows a fixed case (6 places in the file).

Replaced sealed keys were never found again in about 10,000 replacements and deletions (pruef/keys.ts).

**Suggestion:** Run VACUUM after remove() (with PRAGMA temp\_store = MEMORY, and without failing the deletion if it does not work). Extend the test in secrets.test.ts to several connections with history. Otherwise weaken the sentence in section 6.

**Second opinion (confirmed):** Reproduced with my own generator (gegen/traces.ts, gegen/traces-seeded.ts). After store.remove(), a title of the deleted connection sometimes stays readable in worker.db, together with the connection's id.

The report says it takes three or more connections. That is wrong: it also happens with two, the usual setup of one Radarr and one Sonarr. I found 2 of 51 random rounds, and 1 of 45 with fixed seeds (seed 18), one title each time. My few rounds with three to five connections showed none, so it is rare everywhere.

The cause fits the description: secure\_delete overwrites the deleted row, but not an older copy in the unused part of a page.

The effect is small, a single film title in the file and in later backups. But the sentence 'verschwindet mit ihrem Verlauf sofort aus den Dateien' in section 6 is not strictly true.

**Suggestion of the second opinion:** Run VACUUM in remove() after the transaction, inside try/catch so that a full disk does not prevent the deletion, and set PRAGMA temp\_store = MEMORY when opening.

Tried: the same 45 seeds leave 0 titles instead of 1. VACUUM took at most 58 ms with these small databases.

</details>

<details>
<summary><b>5.</b> A single root folder whose free space is negative or above 2^53 ends all searches of that app for good.</summary>

**Place:** src/worker/condition.ts:148 (freeSpace: maybe(int(0, Number.MAX\_SAFE\_INTEGER)))

**What happens:** Radarr or Sonarr has several root folders, and one lies on a mount that reports a nonsense size, as some cloud or network file systems do. The strict check refuses the whole folder list. The app pauses every ten minutes with 'hat nicht richtig geantwortet', for ever, also for titles in healthy folders. Nothing tells the owner that this folder is the cause, or that the limit 0 would help. KONZEPT section 4 says that a problem with a folder only concerns titles in that folder. Sizes in the queue are read leniently, this one is not.

**Evidence:** test/pruef-4-session.test.ts, second test: three missing movies in a healthy folder, plus a second folder '/other'.

freeSpace 2e12: 3 orders in an hour. freeSpace 2^56: 0 orders, pause {code:'no\_answer', error:'unexpected\_answer'}. freeSpace -1: the same.

The behaviour of the code is shown. I could not check how often real apps report such values, so whether it happens in practice is unsure.

**Suggestion:** Read freeSpace leniently: a finite number above 2^53 counts as very much, a negative or unusable one as null. A null already leads to the pause 'no\_space' for this folder only.

**Second opinion (confirmed):** Reproduced with values of my own (test/gegen-3-5.test.ts): three due movies in a healthy folder, plus a second folder that no title uses.

freeSpace 2e12, 2^50 or null: 3 searches in six hours. 2^53, 9223372036853727232, -4096 or 1.5: 0 searches, with the pause no\_answer / unexpected\_answer. This repeats every ten minutes without end, because the strict check refuses the whole folder list. The message gives the owner no hint about the folder. KONZEPT section 4 says a folder problem only concerns titles in that folder.

In practice it is rare but not invented. From memory, not looked up: some network and bucket file systems without a real limit report about 8 or 16 EiB, which is above 2^53 and can turn negative in the app. Ordinary disks and mounts that report 1 PiB are not affected.

**Suggestion of the second opinion:** Read freeSpace leniently in condition.ts: value is a number and &gt;= 0 -&gt; take it as it is, otherwise null. A huge number then simply means enough space. Null already leads to 'no\_space' for titles in that folder only.

Tried: all seven values give 3 searches, and the condition and searcher tests pass.

</details>

<details>
<summary><b>6.</b> The memory figures for a compromised app in section 11 are too low for what is new in 0.2.</summary>

**Place:** src/worker/condition.ts:36 (FOLDERS with 50 MB for one item), src/worker/store.ts:250-258 (queued kept for 14 days), SICHERHEITSKONZEPT.md section 11, last limit

**What happens:** Section 11 says about half a gigabyte permanently and a good gigabyte briefly during a check. Two new paths exceed that.

(1) A single root folder entry may have 50 MB and is parsed as a whole. That happens before searches, on top of the stored library.

(2) Every item that was ever in the queue is remembered for 14 days. An app that names other numbers with every check lets this table grow by up to 200,000 rows each time. The table is read completely for each overview and each plan. On a small server this can end the worker, and the page gets slower with every day.

**Evidence:** pruef/memory.ts folders-objects: one answer of 49.9 MB ('unmapped' list of empty objects) raised the process from 41 MB to a peak of 1454 MB and held up everything for 3.3 s.

pruef/queued.ts, 200,000 new numbers per check and four checks a day, store only: after 7 days 5.6 million rows, 4.1 s for one reading, 1016 MB of memory, 230 MB file. The 14 days allow twice as many rows.

For comparison, a hostile queue or task list of 199 MB stayed at about 60 MB.

**Suggestion:** Lower the limit for one folder entry to about 5 to 10 MB. Limit the rows per connection in sawQueued (for example the newest 200,000). Then measure again, or correct the figures.

**Second opinion (confirmed):** Both paths measured with my own script (gegen/memory.ts).

(1) One folder entry of 49.9 MB: from 26 MB to a peak of 1467 MB, and everything stood still for 3.1 s. With 9.9 MB it was 326 MB and 0.8 s.

(2) 'queued' with 200,000 new numbers per check: after 5 days 4 million rows, 4.3 s for one reading, 1118 MB of memory, 164 MB file. Rows are kept for 14 days, so it can grow to almost three times that. I checked through the whole path that the table really grows when an app names other numbers with each check (50, 100, 150, 200 remembered with 50 in the library), also in the dry run.

The figures in the last limit of section 11 are therefore too low, above all 'dauerhaft etwa ein halbes Gigabyte'.

Only a hostile app does this. A real library comes nowhere near these numbers.

**Suggestion of the second opinion:**

1. Limit one folder entry to 10 MB (item: 10\_000\_000). Do not go down to 5 MB: a large folder with many unknown subfolders is legitimate, and 'too\_large' would block all searches of that app.
2. In sawQueued keep only the newest 200,000 rows per connection, with the same OFFSET pattern as KEEP\_SEARCHES. That is as many as one check can name, so nothing current is lost.

Tried: the table stays at 200,000 rows, 0.15 s per reading and about 110 MB, and the half-year simulation passes. After that the figures in section 11 should roughly hold again. Measure once more before delivery.

</details>

<details>
<summary><b>7.</b> Section 11 does not say that a stolen session can also switch off the space check, the queue pause and disabled reasons.</summary>

**Place:** SICHERHEITSKONZEPT.md section 11 (limit 'Wer eine Sitzung gestohlen hat'), src/web/server.ts:126

**What happens:** The document names three things that a stolen session can do while searching is on: raise the limits up to the fixed maximum, shorten waiting times, delete connections. With the same settings command it can also set the free space to 0, so nothing is checked any more. It can raise the queue pause to 1000 and give a share to a reason that the owner had set to 0. So searches start at once that the owner had deliberately ruled out, and the disk can fill up. The event only says 'Einstellungen geändert', not what was changed.

That this needs no password is your decision. Only the list of consequences is incomplete.

**Evidence:** test/pruef-4-session.test.ts, first test, after switching on with the password and then using only the session:

'full disk \| held: \[0, "no\_space"\] \| settings.set 200 \| searches afterwards: 1'
'full queue \| held: \[0, "queue\_full"\] \| ... \| searches afterwards: 1'
'reason off \| held: \[0, undefined\] \| ... \| searches afterwards: 1'

The event has detail null.

**Suggestion:** Extend the sentence: also the pauses for full disks and full queues can be switched off, and disabled reasons switched on. If wanted, put the changed values into the detail of the event.

**Second opinion (confirmed):** Reproduced for the space check (test/gegen-6-7.test.ts): the pause 'no\_space' held the search. settings.set with minFree 0, using only the session and no password, answered 200 and one search went out at once. The event is settings\_changed with detail null.

The queue limit (up to 1000) and disabled reasons go through the same command, which is not in CONFIRMED. I read that in the code but did not run it separately.

That this needs no password is not a defect. It follows the decision about limits, and switching on, lifting the stop and confirming vanished files stay protected. The only fault is the document: the sentence in section 11 reads like a complete list and leaves out the consequence that matters most to the owner, that the disk can fill up.

**Suggestion of the second opinion:** Only extend the sentence in section 11, for example: 'Läuft sie schon, kann er aber alle Einstellungen ändern: die Limits bis zu den festen Höchstwerten anheben, die Prüfung auf freien Platz abschalten, die Grenze für die Warteschlange anheben und abgeschaltete Gründe einschalten. Außerdem kann er Wartezeiten verkürzen und Verbindungen löschen.' And: 'Im Protokoll steht, dass Einstellungen geändert wurden, aber nicht welche.' No change to the code is needed.

</details>

## Page

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The message that the emergency stop did NOT get through disappears by itself within 10 seconds, or never appears at all. | high | confirmed as **medium** |
| 2 | After a disk was missing, the page tells the owner to click "Jetzt prüfen", but that cannot help until Radarr or Sonarr has read its folders again. | high | confirmed as **medium** |
| 3 | A settings page left open in one window silently undoes limits that were lowered in another window, and says "Gespeichert." | medium | confirmed as **low** |
| 4 | The dialog for switching on says "In Radarr ist kein Papierkorb eingerichtet", although the owner has just set one up as the README asks. | medium | confirmed |
| 5 | An overview that stays visible stops looking for changes in the dry run, after an emergency stop and after a single failed request, and then shows an old state. | medium | confirmed |
| 6 | After a restart the card says the app could not be checked "seit über einem Tag", although it was checked minutes before. | medium | confirmed as **low** |
| 7 | Downloads that are stuck are shown as "laden schon", and when they fill the limit the page only says to wait, although nothing goes on without the owner. | medium | confirmed as **low** |
| 8 | Three README sentences promise something other than what happens: evenly spread searches, a pause for indexer problems, and an emergency stop on every page. | low | confirmed |

<details>
<summary><b>1.</b> The message that the emergency stop did NOT get through disappears by itself within 10 seconds, or never appears at all.</summary>

**Place:** src/web/public/app.js:54-73 (showState, stopEverything) and 237-247 (attempt)

**What happens:** Searching is on and the overview is open, so it refreshes every 10 s. Wi-Fi, proxy or worker stops answering, and the owner presses Notstopp. The page says "Der Notstopp ist nicht angekommen. Um sicherzugehen, beende Retrievarr ganz." The next refresh also fails, the sign changes from "Suche ist an" to "Stand unbekannt", showState refills the box, and the sentence is gone. If the refresh fails before the stop does, the old button is already detached, so button.after() does nothing and the sentence never appears. The owner sees only "Stand unbekannt" with a fresh Notstopp button and may think the stop worked, while the server keeps searching. The same happens to every error next to a button on the overview: a failed "Suche ausschalten" loses its reason after at most 10 s.

**Evidence:** test/seite-b.test.ts, run with bun test. B1: at once "...Notstopp ist nicht angekommen. Um sicherzugehen, beende Retrievarr ganz...", after 9988 ms only "Stand unbekanntNotstopp". B2 (refresh fails first): the sentence never appears anywhere on the page. B5: the error next to "Suche ausschalten" is gone after 9986 ms and the switch is still on. The existing test in states.test.ts only presses the stop when the state is already unknown, so it does not see this.

**Suggestion:** Keep the failed stop as a variable of its own and let showState draw it until a stop gets through or the server reports "stopped". For other buttons, let renew() keep an existing .status.bad, or skip the automatic refresh while one is shown.

**Second opinion (confirmed as medium):** Reproduced with my own test/gegen-b.test.ts. 1a: the sentence "Der Notstopp ist nicht angekommen ..." was gone after 7.0 s, as soon as the next automatic refresh failed too. 1c: if a refresh fails while the stop is still on its way, the sentence never appears, because showState has already detached the button and button.after() then does nothing.

Nothing elsewhere guards against this. The existing test in states.test.ts only presses the stop when the state is already unknown.

Medium instead of high, for two reasons. The page never claims success: a stop that got through has its own sentence ("Der Notstopp ist angekommen"). The main area also keeps saying that Retrievarr or its worker does not answer, next to a fresh Notstopp button. What gets lost is the instruction to end Retrievarr completely, and that matters because the server goes on searching. If only the stop fails and the overview still answers, the sentence stays (1b, 11 s).

The part about "Suche ausschalten" follows from renew() in the code; I did not run it. It is minor, because the card still shows the switch as on.

**Suggestion of the second opinion:** Give the message an element of its own beside `state`, which showState does not refill: `const stopFailure = el('p', { class: 'status bad', role: 'status' })`.
- stopEverything fills it on failure and returns.
- It is emptied by a successful stop, and in showState when `now?.stopped`.

Tried in test/gegen-e.test.ts: it survives both orders of failure and disappears after a stop that got through or one from another device. page.test.ts and controls.test.ts still pass. One test in states.test.ts must be adapted, because it looks for the sentence inside `.state` and expects it to go once the server answers again.

Do NOT take the proposed "skip the automatic refresh while an error is shown". `again` does not re-arm itself, so the overview would stop looking for good, which is finding 5.

</details>

<details>
<summary><b>2.</b> After a disk was missing, the page tells the owner to click "Jetzt prüfen", but that cannot help until Radarr or Sonarr has read its folders again.</summary>

**Place:** src/web/public/words.js:257-266 (lost, acceptLossText), README.md:46, src/worker/searcher.ts:269-284

**What happens:** A disk drops out, and the app forgets 25 or more files. The owner follows the dialog: cancel, reconnect the disk, click "Jetzt prüfen". Retrievarr only reads the app's database, and the app still lists the files as missing until its own next folder scan. The same warning stays. The page offers only one other way, "Sie sind wirklich weg" and then "Ja, neu suchen". Whoever takes it has everything searched and loaded again, which is exactly what this guard should prevent. README line 46 adds to this: it says nothing is searched "bis du sagst, dass sie wirklich weg sind", although the pause also ends by itself once the files are back.

**Evidence:** test/seite-c.test.ts, C3: 25 vanished; "Jetzt prüfen" sends only GET system/status, config/mediamanagement, qualityprofile, queue/details and movie, and still reports 25. Only after the app's own data has the files again does it report 0. src/worker/arr.ts can send only the three search commands, so Retrievarr cannot start a folder scan itself. That the apps rescan only about every 24 h (Radarr) or 12 h (Sonarr), or on "Update All", is from my knowledge of the apps and was not checked here.

**Suggestion:** Add the missing step to acceptLossText and lost: "Schließe es wieder an, lass in Radarr alle Filme aktualisieren (Alle aktualisieren), und klicke danach auf Jetzt prüfen." Say in the README that it goes on by itself once the files are back.

**Second opinion (confirmed as medium):** The part inside Retrievarr is reproduced (test/gegen-c.test.ts, '2 disk'). With 25 files gone, "Jetzt prüfen" still reports 25 as long as the app's own data is unchanged. Once the app knows the files again, the pause ends without any confirmation and searching goes on.

So the dialog's instruction ("schließe es wieder an und klicke dann auf Jetzt prüfen") does not work at first, and the page does not say why. The only other button is "Sie sind wirklich weg". Cost of taking it wrongly ('2 what', defaults): about 50 needless searches within 24 h, and none after the app has read its folders.

Not verifiable here: that Radarr and Sonarr rescan by themselves only about once or twice a day. This matches my knowledge of the apps. They also skip the scan if the whole root folder is missing or empty, so this mainly affects libraries spread over several disks.

Medium instead of high: the owner has to confirm against the explicit text and with the password, the limits hold, and it resolves itself within about a day.

**Suggestion of the second opinion:** Only wording.
- acceptLossText: "Fehlt nur ein Laufwerk, brich hier ab, schließe es wieder an und lass ${app} seine Ordner neu einlesen („Alle aktualisieren“). Klicke danach auf „Jetzt prüfen“. Ohne das kann es einen Tag dauern, bis ${app} die Dateien wieder kennt."
- README.md:46: add "oder bis die App sie wieder findet". The same inaccuracy is in SICHERHEITSKONZEPT.md:101 ("bis jemand das bestätigt").

Check the name of the button in the German interface of both apps before using it.

</details>

<details>
<summary><b>3.</b> A settings page left open in one window silently undoes limits that were lowered in another window, and says "Gespeichert."</summary>

**Place:** src/web/public/app.js:964-975 (settings, send), src/worker/handlers.ts:249

**What happens:** The settings are open on the PC with 20 an hour and 200 a day. An indexer complains, and the owner lowers the limits to 1 and 5 on the phone. Back at the PC, the page still shows 20 and 200, because this page is never reloaded. The owner changes only the free space and saves. All values are sent, the limits are back at 20 and 200, and the page says "Gespeichert." Searches then run at many times the intended rate.

**Evidence:** test/seite-a.test.ts, A2: after coming back to the tab the fields show 20 and 200, although 1 and 5 are stored. After changing only minFree and saving, 20 and 200 are stored again.

**Suggestion:** Send the values the page was opened with, and refuse with changed\_meanwhile if they no longer match what is stored. Or reload the fields when the tab becomes visible again and nothing has been typed.

**Second opinion (confirmed as low):** Reproduced (test/gegen-a.test.ts, '3'). The form still shows 20 and 200 after coming back to the tab, although 1 and 5 are stored. Changing only the free space and saving stores 20 and 200 again.

Cause: settings is not in WITHOUT\_FIELDS, so becoming visible only refreshes the sign, and settings.set always sends all values. Connections have a guard for exactly this (changed\_meanwhile); settings have none.

Low, because the form visibly shows 20 and 200 right above the button and stores exactly what it shows, the fixed maximum still holds, and it needs a settings page left open on a second device. Opened again through the menu, the page is up to date.

**Suggestion of the second opinion:** In `send`, read settings.get first and refuse if it differs from what the page was opened with. After a successful save, remember the new values; otherwise a second save on the same page would be refused. The proposal does not mention that.

Do not reuse the code changed\_meanwhile: its text is "Diese Verbindung wurde inzwischen geändert oder gelöscht", which would be wrong here. It needs a text of its own, such as "Die Einstellungen wurden inzwischen an anderer Stelle geändert. Bitte öffne diese Seite neu."

Tried with gegen-patch.ts and test/gegen-f.test.ts: two saves in a row work, the old form is refused, and opening the page again helps.

</details>

<details>
<summary><b>4.</b> The dialog for switching on says "In Radarr ist kein Papierkorb eingerichtet", although the owner has just set one up as the README asks.</summary>

**Place:** src/web/public/app.js:408-421 (switchOn), src/web/public/words.js:278-281, src/worker/handlers.ts:206

**What happens:** The README order is: connect, look at the plan, then set up a recycling bin, then switch on. Retrievarr read the setting when it connected and reads it again only at the next check, up to 6 hours later. So an owner who follows the README is told that every replaced file is gone for good, and has to tick "Trotzdem ohne Papierkorb einschalten". Nothing says that "Jetzt prüfen" would help. The other way round, a bin that was removed since the last check is not noticed, and searching goes on without the promised confirmation.

**Evidence:** test/seite-a.test.ts, A3: recycleBin is set to /trash in the stand-in app after the first check; the dialog still says "In Radarr ist kein Papierkorb eingerichtet. Jede ersetzte Datei ist sofort und endgültig weg." Page and worker both use library.recycleBin from the last full check.

**Suggestion:** Read config/mediamanagement freshly for search.on. At the least, add to the notice: "Gerade erst eingerichtet? Dann klicke zuerst auf Jetzt prüfen."

**Second opinion (confirmed):** Reproduced in the order of the README (test/gegen-a.test.ts, '4'): connect, look at the plan, set up the bin, open "Suche einschalten". The dialog says "In Radarr ist kein Papierkorb eingerichtet" and requires the tick. It does not mention "Jetzt prüfen", and neither does the entry under "Hinweise". After "Jetzt prüfen" the sentence is gone.

This is the normal path of a new owner who follows the instructions, so it will happen often. The effect is a false sentence and a confusing confirmation, but no damage.

The reverse case (a bin removed later) is not a defect. The promise only covers the moment of switching on, and a bin can be removed at any time after that too.

**Suggestion of the second opinion:** Add a sentence to `noBin`: "Gerade erst eingerichtet? Dann brich ab und klicke zuerst auf „Jetzt prüfen“." Add the same step to the bullet about the bin in the README.

The first proposal (reading config/mediamanagement freshly for search.on) would not solve it alone. The page builds the notice and the required checkbox from `recycleBin` in the overview (app.js:408-421), before search.on is sent. It would also make switching on depend on the app answering at that moment.

</details>

<details>
<summary><b>5.</b> An overview that stays visible stops looking for changes in the dry run, after an emergency stop and after a single failed request, and then shows an old state.</summary>

**Place:** src/web/public/app.js:314-315 and 346 (again, isGoingOn), 150-155 (error case of show), SICHERHEITSKONZEPT.md:161

**What happens:** The overview is visible on the PC in the dry run. The owner switches searching on from the phone. The PC goes on saying "Probelauf. Es wird nichts gesucht." and has no Notstopp button, while searches run. After a stop that was lifted on the phone, the PC still says "Notstopp aktiv". One failed refresh, for example during a restart, leaves "antwortet nicht" on the screen although everything works again. This lasts until someone clicks or the tab is hidden and shown again. The security document says the overview "fragt regelmäßig nach", which is not true in the dry run, so the session does end after 24 hours there.

**Evidence:** test/seite-a.test.ts, A1: 0 requests in 12 s, sign "Probelauf", card "Es wird nichts gesucht", while the app had received a search; after a resume elsewhere the sign was still "Notstopp aktiv" with stopped = false. test/seite-b.test.ts, B3: 12 s after the server was back, the page still said "antwortet nicht".

**Suggestion:** Always call again(true) on the overview, also after an error, perhaps once a minute if nothing is going on. Correct the sentence in SICHERHEITSKONZEPT.md if it stays as it is.

**Second opinion (confirmed):** Reproduced (test/gegen-b.test.ts).
- 5a: after one failed refresh there were 0 requests in 12 s, although the server was back. "Stand unbekannt" and "antwortet nicht" stayed.
- 5b: 0 requests in 11 s in the dry run and after an emergency stop, against 2 when searching is on.

Cause: `again(true)` is only called if isGoingOn, and the error branch of show() never calls `again`. The only remedy is a click or hiding and showing the tab.

The error case is the most likely one: a short network gap or a restart is enough to freeze a visible overview on a false message. In the dry-run case, a second window says "Es wird nichts gesucht" and has no stop button while searches run.

The sentence in SICHERHEITSKONZEPT.md:161 is indeed untrue for the dry run, though on the safe side: the session ends earlier than stated.

**Suggestion of the second opinion:** Two lines in app.js:
- in overview(), replace `else if (apps.some(...)) again(true)` with `else again(true)`
- in the catch branch of show(), add `if (name === 'overview') again(true);`

The interval of 10 s can stay: hidden tabs do not ask, and renew() changes nothing if the content is the same. SICHERHEITSKONZEPT.md:161 then becomes true as it stands.

Tried in test/gegen-e.test.ts; page.test.ts and controls.test.ts still pass. Do it together with finding 1, because more frequent refreshes would otherwise wipe the failed-stop message even more often.

</details>

<details>
<summary><b>6.</b> After a restart the card says the app could not be checked "seit über einem Tag", although it was checked minutes before.</summary>

**Place:** src/worker/searcher.ts:315-318, src/web/public/words.js:222-225 and 197

**What happens:** The server restarts, and Retrievarr is up before Radarr. The first check fails. The time of the last check is only kept in memory, so it is unknown now, and the card says "Wartet, weil sich Radarr seit über einem Tag nicht prüfen ließ." The owner looks for a fault that has lasted a day, although Radarr is just starting. Also after a restart, while the first check is still running (up to 30 minutes are allowed), the card says "Die nächste Suche startet gleich.", although nothing can start before that check has ended.

**Evidence:** test/seite-c.test.ts, C1: last complete check 35 minutes ago, pause code not\_checked. C2: during the first check the view is state "waiting", next null, which the page turns into "Die nächste Suche startet gleich." Cause: checkedAt === null is treated like a check that is older than a day.

**Suggestion:** Change the sentence to one that is always true, such as "Wartet, weil sich Radarr zurzeit nicht prüfen lässt." For checkedAt === null without an error, show "Wartet auf die erste Prüfung."

**Second opinion (confirmed as low):** Reproduced (test/gegen-d.test.ts). Restart 30 minutes after the last complete check, app still starting: the pause is not\_checked at once, and the page turns that into "seit über einem Tag nicht prüfen ließ". It ended by itself after 10 minutes, with the next check.

One limit the finding leaves out: it only happens if the next search slot is already free. Shortly after a search, the slot check in #next comes first and there is no pause (test/gegen-c.test.ts, '6').

The second part is confirmed too: while the first check runs, the view is "waiting" with next null, which becomes "Die nächste Suche startet gleich."

Low: it only shows after a restart, passes by itself, the true reason stands right beside it, and the card header says "Wird gerade geprüft …".

**Suggestion of the second opinion:**

- pause\_not\_checked: "Wartet, weil sich ${app} zurzeit nicht prüfen lässt." That is always true, because this pause is only set when the last check failed.
- searchText: before the last line, `if (scan.checkedAt === null) return [`${t('scan\_waiting')}.`]`. The text "Wartet auf die erste Prüfung" already exists.

One expectation in states.test.ts quotes the old sentence and must be changed.

</details>

<details>
<summary><b>7.</b> Downloads that are stuck are shown as "laden schon", and when they fill the limit the page only says to wait, although nothing goes on without the owner.</summary>

**Place:** src/web/public/words.js:174 (alsoLoading), 228-231 (pause\_queue\_full), 300-305 (loads, loadsWhy)

**What happens:** Radarr has loaded releases but cannot import them without a decision by hand, or the client is paused or failed. The overview says "3 laden schon", and the plan lists them under "Lädt schon". Own downloads count in any state, so after 20 of them all searches of this app end. The card says "Wartet, weil in Radarr noch 20 Downloads ausstehen. Weiter geht es, sobald es weniger als 20 sind." and offers "Grenze ändern". That sounds like something that passes by itself. It never does, and the offered link leads to raising the limit instead of clearing the queue. The counting itself is a final decision; this is only about what the owner is told.

**Evidence:** test/seite-a.test.ts, A4: three queue entries with status warning, failed and paused give "3 laden schon." test/seite-c.test.ts, C5 (limit 3, downloads that wait for an import by hand): 3 searches, and still 3 after five more days, pause queue\_full.

**Suggestion:** Say "stehen schon in der Warteschlange" instead of "laden schon". Add to pause\_queue\_full: "Hängt dort etwas fest, sieh in Radarr unter Aktivität nach." Download.moving is already known, so the number of stuck ones could be named.

**Second opinion (confirmed as low):** Reproduced. Three queue entries with status warning, failed and paused give "3 laden schon." (test/gegen-a.test.ts, '7'). With a limit of 3 and own downloads that wait for an import by hand, there were 3 searches and still 3 after three more days, pause queue\_full. After the queue was cleared, searching went on at once (test/gegen-c.test.ts, '7').

The counting is a final decision and correct. Only "laden" is untrue for stuck entries.

The pause sentence itself is true ("Weiter geht es, sobald es weniger als 20 sind") and names the app and the number. It only fails to say that someone may have to act, and its only link leads to raising the limit. The queue is easy to see in the app, hence low.

**Suggestion of the second opinion:** Wording only.
- alsoLoading: "${n} stehen schon in der Warteschlange." (singular "steht")
- heading `loads`: "Schon in der Warteschlange"
- pause\_queue\_full: add "Geht es dort nicht voran, sieh in ${app} unter „Aktivität“ nach."

Naming the number of stuck downloads would need a new field in the protocol and is more than necessary. The expectations for queue\_full in states.test.ts must be adapted.

</details>

<details>
<summary><b>8.</b> Three README sentences promise something other than what happens: evenly spread searches, a pause for indexer problems, and an emergency stop on every page.</summary>

**Place:** README.md:43, 45, 47

**What happens:** (1) "höchstens 5 Suchen pro Stunde und 50 in 24 Stunden, gleichmäßig verteilt" reads as one search about every half hour, all day. In fact one runs every 12 minutes for ten hours, and then none for about 14 hours, which looks like a fault. (2) "meldet sie Probleme mit Indexern oder Download-Client ... dann wartet Retrievarr": with one failing indexer out of several it goes on searching, so an owner who relies on the pause is wrong. (3) "Notstopp: Er steht auf jeder Seite": in the dry run there is no such button, so whoever looks for it before switching on does not find it.

**Evidence:** (1) test/seite-c.test.ts, C4: with the defaults the fiftieth search is after 9.8 h, the longest gap is 14.2 h and the usual gap 12 min. (2) src/worker/condition.ts, problemIn: an IndexerStatusCheck stops the searches only with type "error", that is when all indexers fail. (3) src/web/public/app.js:61: the button exists only for the states "on" and "unknown"; A1 shows the sign "Probelauf" without it.

**Suggestion:** (1) "Innerhalb einer Stunde sind sie gleichmäßig verteilt, bei 5 also alle 12 Minuten eine. Sind die 50 verbraucht, geht es erst am nächsten Tag weiter." (2) "ist laut App kein Indexer oder kein Download-Client bereit". (3) "Sobald die Suche eingeschaltet ist, steht er auf jeder Seite."

**Second opinion (confirmed):** All three sentences are inexact; the behaviour itself is as decided.
(1) Run with the real searcher and the defaults (test/gegen-c.test.ts, '8'): one search every 12 minutes, the fiftieth after 9.85 h, then a break of 14.2 h, repeating daily. KONZEPT.md says it correctly ("Die Suchen einer Stunde sind gleichmäßig verteilt"); the README can be read as spread over the day. The card does show the next time and "50 von 50", so the owner can find out why.
(2) The existing searcher.test.ts:346-348 confirms it: all indexers down gives a pause, one indexer down gives none. The README promises a pause for "Probleme mit Indexern" in general.
(3) In the dry run there is no Notstopp button (sign only "Probelauf"). That does no harm, because nothing is searched then.

**Suggestion of the second opinion:** (1) The proposed "erst am nächsten Tag weiter" is also inexact, because the window slides. Better: "Innerhalb einer Stunde sind sie gleichmäßig verteilt, bei 5 also alle 12 Minuten eine. Sind die 50 verbraucht, geht es weiter, sobald die erste davon 24 Stunden her ist."
(2) As proposed: "ist laut App kein Indexer oder kein Download-Client bereit".
(3) As proposed: "Sobald eine Suche eingeschaltet ist, steht er auf jeder Seite." The same sentence is in KONZEPT.md:65.

</details>

## What is still missing?

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | If the folder for temporary files is tidied up while the program runs, the page loses the worker until the next restart: the searches go on, but neither the overview nor the emergency stop gets through any more, and the log says nothing about it. | medium | not checked |
| 2 | On Windows, marking text in the program's console window freezes the program at its next log line: the page then loads for ever, and the emergency stop gets no answer. | medium | not checked |

<details>
<summary><b>1.</b> If the folder for temporary files is tidied up while the program runs, the page loses the worker until the next restart: the searches go on, but neither the overview nor the emergency stop gets through any more, and the log says nothing about it.</summary>

**Place:** src/start.ts:53-55 (socket in tmpdir()/retrievarr-XXXXXX), src/worker/server.ts:16-37 (never looks at the file again), src/web/server.ts:336 (no log line for WorkerGone)

**What happens:** The program runs for weeks on Windows with searching switched on. Disk Cleanup, Storage Sense or the owner empties %TEMP%, which commonly covers files not used for about a week. Windows allows the socket file to be deleted although the worker is listening on it. The connection that is still open works for a few more seconds. Once no page has asked for a while, every command gets 503 worker\_gone. The worker goes on searching by its timer. The owner opens the page, sees "Stand unbekannt", and the emergency stop answers that it did not get through. Only ending the whole program helps. The page adds "Näheres steht im Log", but there is no line in the log. /health still answers ok, so a monitoring tool notices nothing. Nothing in start.ts, worker or web checks or renews the file. dev/demo.ts refreshes its own folder every hour against a similar clean-up, start.ts does not.

**Evidence:** test/rest-2-socket.test.ts (fails on purpose) uses the real worker, socket and web server. The file is deleted with rmSync while both run, then searching is switched on over the connection that is still open, then 16 s without a request. Output: "searches after the file was deleted: 1", "overview: 503 {\"error\":\"worker\_gone\"} \| emergency stop: 503 {\"error\":\"worker\_gone\"} \| health: 200 ok", "new lines in the log: \[\]". test/rest-7-restart.test.ts shows that the real start.ts puts its retrievarr-XXXXXX folder into TEMP. I did not run Disk Cleanup or Storage Sense themselves. That they would pick this file is from general knowledge. As far as I know, systemd on Linux spares sockets that are in use.

**Suggestion:** Let start.ts check once a minute whether the socket file still exists, and end the program with a clear message if not (then nothing is searched without a brake), or have the worker listen again. Alternatively put the socket into the data folder if the path is short enough. Also write one log line when the web process cannot reach the worker, so that "Näheres steht im Log" is true.

</details>

<details>
<summary><b>2.</b> On Windows, marking text in the program's console window freezes the program at its next log line: the page then loads for ever, and the emergency stop gets no answer.</summary>

**Place:** src/start.ts:73 (stdio 'inherit'), src/shared/log.ts:26 (console.log), README.md section "Starten"

**What happens:** The README tells the owner to take the setup code from this window and to leave it open. In the classic console of Windows 10, a click into the window starts a selection (QuickEdit, on by default as far as I know), and Windows then holds back every output until the selection ends. Both processes write directly into this window. The first one that logs something stands still completely: the web process with the next sign-in or change, the worker with the next search or check. From then on the browser waits without any message, because the page has no time limit of its own, and the emergency stop hangs as well. By reading only: if the worker freezes at its line "search\_started", the permission has already been given, so that one search still goes out when the selection ends, even if the emergency stop was pressed in the meantime.

**Evidence:** pruef-rest/console-program.ps1 starts the real src/start.ts in a hidden console window and triggers "Markieren" from the window menu. Result in pruef-rest/console-result.txt: before: health 200 (0.2 s), login 403 (0.4 s). While marked: health 200 (0 s), login timeout after 5 s, then health timeout after 5 s too. After Escape: health 200 (0 s). pruef-rest/console.ps1 shows the same for a small script with the program's own log function: 24 lines before, still 24 five seconds later, 40 shortly after Escape. Not shown: the same through a real mouse click, and the worker itself. It uses the same log function and the same window.

**Suggestion:** At least one sentence in the README under "Starten": a selection in the window halts the program, Esc ends it. Better: start.ts takes the output of both processes through pipes and passes it on, so that only start.ts waits for the window and not the page or the emergency stop (until the pipe is full, which takes long with so few lines).

</details>

## What was checked, even without a finding

<details>
<summary>Searching</summary>

READ COMPLETELY: searcher.ts, store.ts, plan.ts, scanner.ts, arr.ts, library.ts, condition.ts, handlers.ts, connections.ts, worker/main.ts, worker/server.ts, start.ts, boot.ts, protocol.ts, README, KONZEPT, SICHERHEITSKONZEPT, stage.ts, trouble.test.ts, half-year.test.ts, fake-arr.ts. searcher.test.ts only in large parts.

TRIED, WITHOUT A DEFECT:
- Twelve cases (nothing, off, off and on, stop, stop and resume, all reasons off, lower queue limit, delete, new key, check now, waits anew, program ends) at each of the six requests of a step: no search after stop, switching off or deletion except the one already on its way, nothing twice (test/probe-actions.test.ts). In that run nothing was searched after "new key"; the cause was my simulated day, which gave the check no real time. A separate run with real time went on normally.
- Exactly one failing database call at every place of three steps, also with a refused order: nothing twice, nothing blocked.
- fetch of Bun 1.4.5 does not repeat a POST by itself if a kept connection is closed or reset after the order was read.
- Answers with status 500 or 404 whose body never ends do not hang. Time limits also fire under constant garbage collection.
- A weekly or daily running series with 0 to 14 days for new releases: its season keeps getting searches (test/probe-turn.test.ts).

SEEN, BUT NOT REPORTED AS A FINDING: if the app answers for one single movie or series with an error every time, although the complete check works, that item stays first in the plan and nothing else in that app is searched any more. The page only says that the app did not answer properly. With the stand-in app: 0 of 5 searches in 3 days (last test in test/probe-turn.test.ts). I know of no real case in which Radarr or Sonarr do this for one item only, so I left it out.

BY READING ONLY: change to a new address during a step, two programs with the same data, command numbers given again, the app losing its commands, clock set back, sleep, several connections, libraries with very many items.

NOT DONE: whole test suite, half-year.test.ts with other seeds, load measurements with 100,000 items or more, Linux and macOS (including os.uptime during sleep there), a real full disk, real sleep of the computer.

LEFT IN MY FOLDER: test/probe-actions, probe-checknow, probe-events, probe-once, probe-turn (.test.ts), probe/locked-worker.ts, probe/locked-program.ts. They mostly print results instead of checking them. src is unchanged.

</details>

<details>
<summary>Rules</summary>

Read completely: plan.ts, library.ts, condition.ts, arr.ts, searcher.ts (with the end of a search), scanner.ts, hints.ts, the relevant parts of store.ts, schema.ts, protocol.ts and words.js, KONZEPT.md, README.md, test/stage.ts, dev/fake-arr.ts, dev/sample.ts and the related existing tests.

Compared with the sources of Radarr 5.10.4 / 7.1.2 and Sonarr 4.0.10 / 4.0.20 by reading, never against a real app:
- queue/details, health, rootfolder, command list, single command, posting an order, single movie, single series, moviefile and episodes of one season: paths, parameters, field names, spelling of the states and 404 answers fit in all four versions.
- Health: DownloadClientCheck (warning = none), DownloadClientStatusCheck, IndexerStatusCheck and IndexerLongTermStatusCheck (error = all), IndexerSearchCheck and its interactive exception are read the right way round in both apps and versions. Free space and unreachable root folders are read correctly.
- End of a search: the final message text and lastSearchTime (standard and daily seasons, no indexer) agree with how the program reads them.
- Sorting into reasons, locked files, profiles without upgrades and files with several episodes agree with the apps' decision rules. A series has one profile, so a season cannot have several. Unmonitored series, seasons and episodes are not searched.

Run: one temporary file, test/zz-regeln.test.ts in my folder, 7 tests passing. They print the program's behaviour rather than assert it. It uses only the stand-in app. No other tests were run and nothing else was changed.

Looked at and not reported, because it is deliberate, tested or a final decision:
- An entry that stays in the queue (also finished but refused at import) keeps its title out of the search as long as it stands there, and an entry with only the series known keeps the whole series out. The same test file, test 'E', shows this 200 days later. The page names the queue as the reason, and existing tests demand this behaviour.
- Specials and anime one by one, a season search that covers new releases early, a season in progress that is searched weekly because a new episode joins it, films with 'Announced' counted from the cinema date that Radarr names.

Not checked: SICHERHEITSKONZEPT.md, the page itself in a browser, behaviour with very large libraries, and any real answer of a real app. What the real apps do in the findings is concluded from their source code.

</details>

<details>
<summary>Protection</summary>

**Read completely:** the three documents, src/shared/protocol.ts, schema.ts, log.ts, guard.ts, address.ts and throttle.ts, src/web/server.ts, auth.ts, store.ts, net.ts and worker-client.ts, and everything in src/worker except languages.ts. Also src/start.ts and boot.ts, and the parts of app.js, shared.js and words.js that concern stop, polling, settings and deleting. Of the tests: switches, states, controls, robust, source, stage, app, parts of secrets and searcher, and the stand-in app.

**Checked and found in order:**
- Exactly search.on, search.resume and files.accept ask for the password. I found no other command that switches searches on, ends the stop or clears the vanished files. The five attempts are shared with the change of password, and the session is asked about again after the password check.
- The command list is as narrow as promised: no key comes out, no free path, no name of something to search.
- The only POST to the apps is built from three fixed commands with one checked number. Redirects are not followed.
- In the code, stop, switch, limits and the 7 days are asked again in the same database step that notes the search. I did not test the limits myself.
- Titles with line breaks, zero bytes, control characters, direction marks, lone surrogates and 300 characters pass store, history and log without faking a log line.
- Hostile queue and task lists of 199 MB end with too\_large or a timeout at about 60 MB of memory. The longest standstill was about 3 s. A deeply nested folder answer is refused cleanly.
- Replaced sealed keys do not stay in the file.

**Run:** the existing tests secrets, switches and condition (all pass), and my own tests and scripts.

**Left in the folder:** test/pruef-1 to pruef-5, of which 2, 3 and 5 fail on purpose because they show a finding, and pruef/\*.ts. One of my early test runs took 78 s, longer than you asked for. I shortened that test afterwards.

**Not done:**
- No really full volume. The write errors in finding 1 are simulated.
- Nothing under Linux, so socket and file rights were only read.
- Two programs at once, changed clocks and the half-year simulation were not repeated.
- Signing in was left out as asked. languages.ts, the look of the page and the English texts were not reviewed.
- I did not measure how the page behaves with a full queued table through the whole program, only the store.

</details>

<details>
<summary>Page</summary>

Read completely: README.md, KONZEPT.md, SICHERHEITSKONZEPT.md, app.js, shared.js, login.js, words.js, style.css, and in src/worker searcher, plan, condition, store, scanner, handlers, library, hints, arr and connections. In src/web I read server, auth, store and worker-client, plus the tiny browser and the page tests. I compared the German sentences on the page and in README and KONZEPT with the code. The English ones I read along, mainly looking for differences from the German.

My scripts are test/seite-a.test.ts, test/seite-b.test.ts and test/seite-c.test.ts in the review folder. Most of these tests pass when the defect is present. All of them passed in their last run; C3 first failed because of a mistake in my test (the clock did not move) and passes since I corrected it.

One more thing shown but not listed, because it needs an unusual delay: if an overview answer from before the stop arrives after the stop's own refresh, the sign beside the menu turns back to "Suche ist an" and stays that way, while the card says "Angehalten durch den Notstopp" (B4). look() calls showState without checking whether a newer answer was already shown.

Looked at in the code and found in order: double clicks (buttons are off while sending), wrong password in a confirmation, too many wrong passwords (the waiting time is named), expired session (leads to the login), a connection deleted in another window (is named), and focus after a dialog. Text typed on Einstellungen, Offen and Konto survives refreshes, but is lost without a question when leaving the page.

Known but judged minor: while a dialog is open the browser blocks everything behind it, so Notstopp needs one click on "Abbrechen" first, and during sending it cannot be reached at all. Requests from the page have no time limit of their own. After the last "Weitere anzeigen" the button is hidden, so the keyboard focus probably falls back to the start of the page.

Not done: a real browser, so layout, colours, phone view and screen readers are judged from the code only. No real Radarr or Sonarr, so their folder scan times are from memory. The full test suite, start.ts, reset-login and the demo were not run, only read. The SICHERHEITSKONZEPT was checked only where it describes behaviour the owner can see.

</details>

<details>
<summary>What is still missing?</summary>

READ: README, KONZEPT and SICHERHEITSKONZEPT completely. In src: start.ts, reset-login.ts, everything in shared, everything in web except the pages' HTML/CSS and login.js, and everything in worker except languages.ts. app.js up to the plan page, words.js, demo.ts, fake-arr.ts, sample.ts, stage.ts, start.test.ts. Of the other search tests I read only the names.

WHAT NOBODY HAD LOOKED AT, TRIED WITHOUT A DEFECT:
- Data of 0.1 with 0.2 (test/rest-5-upgrade): old tables and old settings are taken over, nothing is searched until someone switches it on. The 0.1 tables are my reconstruction from the code, I had no real 0.1 database. If 0.1 allowed higher limits than 20 and 200, such settings would count as unreadable. I could not check that.
- reset-login while the program runs with searching switched on: old session gets 401, new account works at once, searching, history and limits stay.
- The whole program killed and started again at once with open connections (test/rest-7-restart): port free again after 0.3 s, emergency stop still there.
- The border between web and worker: an app that never answers, or only after 9 and 9.6 s, gives the right answer and the right event (test/rest-1-slow-app). 180 commands with pauses of 7.5 to 14 s between them, around the moment when idle connections are closed: none lost (pruef-rest/keepalive.ts).
- Size: with 100,000 episodes and 10,000 past searches the overview takes about 0.17 s, a step at most 0.4 s (test/rest-4-load).
- Growth: about 700 searches in simulated days, memory levels off, the database grows by about 0.2 kB for each search (test/rest-6-weeks). By reading: searches, attempts, queue notes and events all have an upper limit, and repeated pauses and failed checks do not flood the log.
- The demo starts, shows a history and goes on searching as the README says (test/rest-3-demo).

SEEN, NOT REPORTED AS FINDINGS: the count of vanished "Dateien" in Sonarr counts episodes, so 11 files with two episodes each already exceed the limit of 20. That is only more careful than promised. With a very long path for temporary files the start ends with ENAMETOOLONG after the setup code was already printed. The message names the path.

NOT DONE: Linux and macOS, a real browser, real standby, real clean-up tools, a real mouse click into the console, real time over weeks, the English documents and texts beyond reading along, prove-tests and the whole suite.

LEFT BEHIND: test/rest-1 to rest-7 and the folder pruef-rest. rest-2 fails on purpose, the others mostly print results. src is unchanged. \[Sentence about the computer removed.\] I did not delete any there because I could not tell mine from those of the other reviewers.

</details>
