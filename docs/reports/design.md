# Criticism of the design of version 0.2

[← All review rounds](../review-rounds.md)

Before a line of code is written, three critics look for errors in the design: security, behavior, usefulness.

|  |  |
|---|---|
| Start | Dec 26, 09:59 (CET) |
| Duration | 23 min |
| Agents | 3, 1:04 h in total |
| Reasoning | level max, 0:52 h of pure thinking time |
| Tool calls | 183 |
| Prompts | [prompts/design](../../prompts/design/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

There was no second opinion here. The suggestions went into the design before anything was programmed. The design itself is not published, because it contains details about the real library. References such as "Design §3.7" therefore lead nowhere. What became of it is described in the [concept](../../CONCEPT.md).

## Security

| No. | Problem | Weight |
|---|---|---|
| 1 | The hard limits belong to the connection, not to the app: deleting and re-adding it, or adding it twice, multiplies them | must |
| 2 | A wrong clock opens the whole budget again | must |
| 3 | With upgrades switched off, a season search still replaces files | must |
| 4 | Settings saved by 0.1 cannot be read by 0.2 | must |
| 5 | Triggered searches are missing from the log, and deleting a connection wipes the history | must |
| 6 | Unclear answers are treated as a clear refusal, and it is open when the waiting time is stored | should |
| 7 | Five stuck downloads block an app for good | should |
| 8 | Right after a start of the app, its queue and health are empty and look fine | should |
| 9 | A stop that could not be stored is lost at the next start | should |
| 10 | A step that began before a change can still send, to the wrong app | should |
| 11 | A stolen session can switch searching on and lift every stop | should |
| 12 | The stop button is missing when the overview fails | should |

<details>
<summary><b>1.</b> The hard limits belong to the connection, not to the app: deleting and re-adding it, or adding it twice, multiplies them</summary>

**What would happen:** Radarr has used 50 of 50 searches today. The user deletes the connection and adds it again, a common repair step. "Deletes everything about it" removes the stored searches. The new connection gets a new id and an empty table, so after one check another 50 (at most 200) are free on the same day. The first goes out at once, even if the last command of the old connection is still running. This can be repeated without end. The same happens without deleting anything if one app is added as http://10.0.0.5:7878 and again as http://nas:7878: both are accepted, which gives two budgets and two own commands at once.

**Suggestion:** When a connection is deleted, keep only the bare times and the kind of app of its searches from the last 24 hours (no name, address, title or id). Count them for every connection of that kind until they are 24 hours old, and say so in the delete dialog. Also refuse a key that another stored connection of the same kind already uses, with the hint to create a new key if it really is a second app.

**Evidence:** Design §2 last bullet and §3.3. src/worker/connections.ts:71 (new random id) and 113-115 (the duplicate check compares only kind and address text). KONZEPT.md:51 (limits per app, at most 20 and 200). SICHERHEITSKONZEPT.md:96.

</details>

<details>
<summary><b>2.</b> A wrong clock opens the whole budget again</summary>

**What would happen:** The clock jumps two days ahead while the program runs (bad time server). All stored searches are now older than 24 hours, so another 50 to 200 go out. Then the clock is corrected. These entries now lie more than one window in the future and are ignored, so the day ends with twice the limit or more. The other direction: a small server without a clock battery starts with an old date. Every stored search lies "in the future", none counts, and after each power cut the budget is free until the time is set.

**Suggestion:** Never ignore an entry from the future. Note once when it was first seen, without overwriting its own time (a later correction of the clock needs it), and let it count for one window from then. That way a wrong date cannot block for ever. In addition, the one sending function counts its own sends in memory with a clock that cannot jump (performance.now()), and both counts must be below the limit. This also keeps the maximum if someone empties the table while the program runs. A start with a clock that is already ahead stays possible, so treat the app's health entry SystemTimeCheck as a reason to pause (health is read in 3.6 anyway).

**Evidence:** Design §3.3, last sentence. fakten.txt:224 and 230 (SystemTimeCheck = clock off by a day or more).

</details>

<details>
<summary><b>3.</b> With upgrades switched off, a season search still replaces files</summary>

**What would happen:** There is no recycle bin, and the user does not want files replaced. He sets the shares of the three upgrade reasons to 0 and leaves only "missing" on. A season has 4 missing episodes and 8 files with a low score. The plan leaves the 8 out, sees 4 open episodes and sends SeasonSearch. Sonarr searches the whole season, including episodes that have a file, and replaces some of the 8. Without a recycle bin the old files are gone for good, although the page says that 0 switches a reason off.

**Suggestion:** Use a season search only if no monitored episode of that season is open for a reason that is switched off. Otherwise search the wanted episodes one by one. Check the same in the second look of 3.7.

**Evidence:** src/worker/plan.ts:36-42 and 52-56 (switched-off reasons are filtered out before the season is formed). Sonarr v4.0.10.2544 and v4.0.20.3014, SeasonSearchService.cs, Execute: SeasonSearch(..., missingOnly false, monitoredOnly true, ...). KONZEPT.md:34 (each class can be switched off). words.js, weightsWhy. Design §8 (no recycle bin in Sonarr).

</details>

<details>
<summary><b>4.</b> Settings saved by 0.1 cannot be read by 0.2</summary>

**What would happen:** The user saved his settings in 0.1. Version 0.2 adds maxQueue and minFree. The stored row lacks them, so the strict check throws in every command that reads the settings: overview, plan, open items, settings, and even saving new settings, because that reads the old ones first. The page only says that the worker does not answer, and nothing can be repaired from there. The same happens if someone edits the row to a value above the limits.

**Suggestion:** Read the settings as defaults overlaid with the stored values. If the result is still invalid, show the defaults and send nothing until settings are saved again. The stop must never need the settings.

**Evidence:** src/shared/protocol.ts:79-85 (strict). src/worker/store.ts:65-68 (parses the row and throws). src/worker/handlers.ts:48, 62, 92, 171 and 174. src/web/worker-client.ts:32-33.

</details>

<details>
<summary><b>5.</b> Triggered searches are missing from the log, and deleting a connection wipes the history</summary>

**What would happen:** Someone with a stolen session switches searching on in the evening, lets it run overnight, switches it off and deletes the connection. That removes the whole history. The event list only shows that it was switched on and off, and the design has no log entry for searches. Nobody can find out what was searched and which files may have been replaced.

**Suggestion:** The worker writes one log line when a search is stored (app, scope, title, reason) and one for its result, and also logs switching on and off, stop and resume. No new page is needed.

**Evidence:** SICHERHEITSKONZEPT.md:75 demands that triggered searches are recorded on the page and in the log, and that nobody can remove anything from the log through the page. Design §2 ("deletes everything about it") and §6 (event list without searches). The worker already logs changes: src/worker/handlers.ts:143, 150, 161.

</details>

<details>
<summary><b>6.</b> Unclear answers are treated as a clear refusal, and it is open when the waiting time is stored</summary>

**What would happen:** (1) Radarr sits behind a reverse proxy. It stores the command and restarts, and the proxy answers 502. The design calls that "clearly refused", so 10 minutes later the next search is sent although Radarr still has the first one waiting and runs it after its start. (2) A broken app answers 500 to every command. The same title stays first and is sent every 10 minutes until the budget of the day is gone, day after day, and nothing else gets its turn. (3) The process dies, or a time-out or the stop hits, between storing the search and the answer. The design does not say whether the waiting time is already stored, or what step 2 does with a search that has no command id.

**Suggestion:** The transaction of step 8 also stores the waiting time of everything the search covers. It is taken back only for 3xx, 4xx and 503, where nothing was accepted. Everything else (other 5xx, time-out, broken connection, stop, crash, 2xx without a whole number as id) is one state, "no clear answer": the waiting time stays, and the app waits the 6 hours of 3.2.

**Evidence:** Design §3.2, §3.9 and last bullet of §7. fakten.txt:101 (queued commands run after the restart), 147 (a tool that repeats on 5xx would repeat for ever), 11 (503 while starting).

</details>

<details>
<summary><b>7.</b> Five stuck downloads block an app for good</summary>

**What would happen:** \[Sentence about the library of the owner removed.\] before anything is searched at all. A week later, at least five of the first due titles are in that queue. Each step reads these five again, finds them "in the queue already" and gives up. Nothing is remembered, so 15 seconds later it takes the same five. Nothing else is ever searched. Each of these steps also reads the folders, which makes the app list all subfolders and keeps the disks awake.

**Suggestion:** Take everything that is in the queue out of the plan before choosing (queue/details is read in 3.6 anyway), and read the folders only after that. A title that fails the second look is skipped until the next complete check.

**Evidence:** Design §3.7 ("at most five per step"), the order in §4, §8 (queues of &lt;number&gt; and &lt;number&gt;). fakten.txt:302 (rootfolder lists all subfolders on every request, query it rarely).

</details>

<details>
<summary><b>8.</b> Right after a start of the app, its queue and health are empty and look fine</summary>

**What would happen:** Radarr is updated at night and restarts. For about half a minute or longer its queue and its health list are empty, only because nothing has been read yet. A step in this moment sees 0 downloads and no problem, finds the movie "not in the queue" and sends the search, although the app should pause. Radarr's own queue check uses the same empty list, so a movie that is already being downloaded can get a second download.

**Suggestion:** Also read startTime from system/status in 3.6 (the path is already allowed) and send nothing in the first 10 minutes after the app has started.

**Evidence:** fakten.txt:182 (list empty until the first refresh), 404 (wait a few minutes after startTime before trusting queue and health), 65 (second download for a queued movie). Radarr v7.1.2.11103 QueueSpecification.cs:39 uses the same queue list. \[Sentence about the library of the owner removed.\]

</details>

<details>
<summary><b>9.</b> A stop that could not be stored is lost at the next start</summary>

**What would happen:** The server's disk is full, which is why the user presses stop. The stop is set in memory, but writing to worker.db fails. A file locked for more than 3 seconds has the same effect. The page shows some error. He frees space and restarts the program. The table still says "not stopped", and searching goes on although he pressed stop.

**Suggestion:** Answer "stopped, but not stored yet" and repeat the write in every step until it works. The check before sending looks at both memory and table. "Fortsetzen" goes the other way round, table first and then memory. A stop entry that cannot be read counts as stopped.

**Evidence:** Design §2 ("in memory first, then on disk"). src/worker/store.ts:24 (busy\_timeout 3000). SICHERHEITSKONZEPT.md:97 (the stop stays after a restart).

</details>

<details>
<summary><b>10.</b> A step that began before a change can still send, to the wrong app</summary>

**What would happen:** The old Radarr hangs, and a step is still waiting for its answers (up to five titles, several seconds per request). Meanwhile the user enters the address and key of a new Radarr, its check finishes, and he switches it on. The old step continues: not stopped, switched on, budget free, so the transaction lets it pass. The search goes to the app he has just replaced. Or movie 123 is sent to the new one, where 123 is another film, perhaps an unmonitored one, which Radarr searches all the same.

**Suggestion:** The step remembers the sealed key it started with. The transaction also checks that the stored one is still the same, and takes address and key for the sending from that row. Changing, deleting and switching off abort the requests of that app, as the stop does.

**Evidence:** Design §2 (only the stop aborts) and §3.8 (checks only stop, mode and budget). src/worker/store.ts:53-59 (0.1 already compares the sealed key this way). src/worker/scanner.ts:61-64 and 78-82 (running checks are already dropped). fakten.txt:59 (API searches ignore monitored).

</details>

<details>
<summary><b>11.</b> A stolen session can switch searching on and lift every stop</summary>

**What would happen:** Until now a stolen session could not start anything in the apps. With 0.2 the thief switches both apps on, confirms the missing recycle bin himself, sets the limits to 20 and 200, and presses "Fortsetzen" after every stop. That is up to 400 searches a day, and replaced files are gone for good. Without HTTPS, reading a single click in the network is enough to use the page for up to seven days.

**Suggestion:** Ask for the current password when searching is switched on and when the stop is lifted. The check and its limit of five attempts per session already exist for changing the password. Stopping and switching off never ask. This does not help if the web process itself is taken over; there the fixed maximum in the worker has to hold.

**Evidence:** README.md:71. src/web/auth.ts:122-134 (existing check). SICHERHEITSKONZEPT.md:25 (switched on deliberately for each app). Design §8 (no recycle bin in either app).

</details>

<details>
<summary><b>12.</b> The stop button is missing when the overview fails</summary>

**What would happen:** The overview command fails or takes longer than 20 seconds. The page then shows only a heading, an error and a button to try again, while the searcher in the worker goes on. The stop button, which is shown only "while something is switched on", is not there, because the page does not know what is switched on.

**Suggestion:** Always show the stop in the frame of the page, next to the sign-out button, with its own small command that needs neither library nor settings.

**Evidence:** src/web/public/app.js:51-61 (the frame does not depend on data), 83-90 (only error and retry after a failure), 224-227. src/web/worker-client.ts:20-40 (20 second limit).

</details>

<details>
<summary><b>What could be simpler, and which tests it needs</b></summary>

- Changing a connection: one rule instead of two. Whenever a new key is entered, treat it as another app (dry run, waiting times forgotten, budget kept). The design only names a new address. 0.1 already starts over for every new key (handlers.ts:151-155), and an app that was set up again at the same address has other ids.
- One candidate per step instead of up to five. If queued titles are left out before choosing, and a failed candidate is skipped until the next check, one is enough: the next step comes 15 seconds later. Shorter steps also leave less time for something to change in between.
- One state "no clear answer" for time-out, crash, stop, 5xx and 2xx without an id, always handled by the existing 6-hour rule, instead of separate rules for each case.
- The state of taking turns need not be stored. Count the reasons of the last 20 or so searches in the table and take the reason that is furthest below its share. Then nothing can get out of step after a crash.
- Show the stop button always. The condition "while something is switched on" saves nothing and is one more thing that can be wrong.
- Write the check of stop, mode, budget and unchanged connection once, and call it at the start of a step and again inside the transaction, so that the two can never differ.
- Limits: a stand-in app counts every POST, with a fake clock. Random sequences of restart, kill, clock jumps in both directions, changed settings, delete and re-add, changed address, stop and resume. In no hour and no day of real elapsed time are there more POSTs than allowed, and never more POSTs than stored searches.
- Kill the worker between any two steps: second look, address look-up, transaction, sending, answer, storing the id. After the restart there is no second POST for the same title, and the search counts in the budget.
- Press stop while each single request of a step hangs, then the same with switching off, changing and deleting the connection. No POST follows, neither to the old nor to the new address. The stop is still there after a restart.
- Stop with a full disk and with a locked worker.db: the page says honestly that it is not stored yet, nothing is sent, and it is stored as soon as that is possible.
- Answers to the POST: 200 without a body, HTML, an id as text, negative or huge, always the same id, a redirect to another host (not followed, key not sent there), 400, 401, 500, 502, 503, connection closed after the request (exactly one POST arrives), no answer at all. Check waiting time, pause and budget for each.
- Dry run, stopped and paused: zero POSTs over a simulated week. A source test makes sure that POST and the three command names exist in one place only, and that no command of the web process accepts a title or an id.
- Season search: with one reason switched off and an episode of the season open for it, only single episodes are sent, never SeasonSearch.
- Start 0.2 with a worker.db from 0.1 that has saved settings, and with a settings row above the limits. All pages, saving settings and the stop work, and nothing is sent for the invalid row.
- Five due titles at the front are stuck in the queue: the sixth is searched, and the folders are not read every 15 seconds.
- The app has just restarted with an empty queue and empty health: nothing is sent in the first 10 minutes.
- Every search appears in the log with its result, without any key, and is still there after the connection was deleted.
- A hostile Sonarr with one season of 200,000 episodes and an end text with a 300-digit number: worker.db stays small, the history still loads, and the stop still answers quickly.

</details>

## Behavior

| No. | Problem | Weight |
|---|---|---|
| 1 | Downloads already in the queue block the front of the line, and searching stops for good | must |
| 2 | A file with several episodes is searched again every 12 minutes | must |
| 3 | With the default queue limit of 20 nothing is searched &lt;detail about the real library&gt; | must |
| 4 | A season search also does what the user has switched off | must |
| 5 | A missing disk can make the tool download the library again | must |
| 6 | One full or missing folder stops the whole app | should |
| 7 | One of two download clients is off: the design does not say what happens, and both readings end badly | should |
| 8 | Every new file sets the waiting time back to 7 days, so a wrong release is loaded again every week | should |
| 9 | A failed check is not repeated for 6 hours, and an old library starts no new check | should |
| 10 | A search without the right indexer counts as 'nothing found' | should |
| 11 | Step 2 only knows the tool's own last command: a lost answer costs 6 hours, and foreign searches are doubled | should |
| 12 | A season search sees only about 1000 results per indexer query | minor |

<details>
<summary><b>1.</b> Downloads already in the queue block the front of the line, and searching stops for good</summary>

**What would happen:** \[Sentence about the library of the owner removed.\] While a movie is in the queue it is never searched, so its last search stays the oldest and it moves to the front. A step tries five searches, all five are in the queue, the step ends, and 15 seconds later it tries the same five again. Nothing behind them is ever searched, and the page only says that a search is due. \[Sentence about the library of the owner removed.\] with 10 % of the open movies in the queue everything stops after about 45 searches, with 30 % after about 11. From then on queue, health, all folders and five items are read every 15 seconds, day and night. For Sonarr the design does not say what one queued episode means for its season. If it blocks the season, one stalled torrent makes the whole season forgotten.

**Suggestion:** Treat 'in the queue' like 'searched'. Read the queue before choosing, store for everything in it when it was last seen there, and use that date like a last search, without raising the count. Queued items then leave the front by themselves, the other episodes decide about a season, and the shares stay right. Show them as 'already being downloaded since ...'. If a step ends without sending anything, wait 10 minutes.

**Evidence:** Design lines 30, 36-38, 45, 49, 75. Facts, second block: \[1\] (stuck and finished downloads stay in the queue), \[23\] (reading the folders lists all subfolders). Class sizes: KONZEPT.md, table in section 3. The numbers come from an in-memory simulation of 'at most five per step' with the mixing rule of &lt;workspace&gt;/rtv/src/worker/plan.ts lines 108-121.

</details>

<details>
<summary><b>2.</b> A file with several episodes is searched again every 12 minutes</summary>

**What would happen:** A season has two open units, one of them a file with E01 and E02. The search is sent for E01 only, so Sonarr writes lastSearchTime for E01 only. E02 stays 'never searched'. The plan takes the oldest date of the unit, and 'never' beats everything. So the same file is due at once and first in its class again, every 12 minutes, up to 50 times a day, while the rest of the class waits. \[Sentence about the library of the owner removed.\]

**Suggestion:** Say it for every search, not only for season searches: all episodes it was meant for count as searched. Add one safety net to the transaction in step 8: the same movie, episode or season is never sent twice within 7 days, whatever the plan says. Keep the rows of `searches` for at least 8 days for this (1000 rows are only 5 days at 200 a day).

**Evidence:** Design lines 14, 47, 53. &lt;workspace&gt;/recherche/sonarr-src/v4.0.20.3014/src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs lines 489 and 539-540 (the 4.0.10 builds do the same). plan.ts lines 75 and 80-88 (null if one episode was never searched). KONZEPT.md section 3: \[Sentence about the library of the owner removed.\]

</details>

<details>
<summary><b>3.</b> With the default queue limit of 20 nothing is searched &lt;detail about the real library&gt;</summary>

**What would happen:** \[Sentence about the library of the owner removed.\] Both are above 20, so both apps pause as soon as searching is switched on. Unless the queue shrinks a lot, that is still so on 2027-01-01, the day section 8 names for the first search. Paused downloads do not go away by themselves. For other users it comes slowly: finished downloads that cannot be imported and stalled torrents stay in the queue for months, and once there are 20 of them, searching has stopped for good.

**Suggestion:** Count only downloads that still have something to load (queued, downloading, paused, delay), not completed, failed or warning. Paused ones must count, otherwise a paused client is filled without end. When searching is switched on, show today's number next to the limit and let the user set the limit right there, up to at least 1000. Correct section 8.

**Evidence:** Design lines 37, 75, 76. Facts, second block: \[1\], \[7\], and the surprise that a tool waiting for an empty queue can wait forever because of one forgotten entry.

</details>

<details>
<summary><b>4.</b> A season search also does what the user has switched off</summary>

**What would happen:** No recycle bin is set up, so the user sets the shares of A, C and D to 0 and lets the tool look for missing episodes only. A season has 4 missing episodes and 12 files with a low score. The plan sees the 4 and sends SeasonSearch. Sonarr judges all monitored episodes of the season and replaces some of the 12 files as well. The old files are gone, although the page says that 0 switches a reason off. The other way round, with 'missing' at 0, a season search for upgrades still loads the missing episodes.

**Suggestion:** No season search if the season has an open monitored episode whose reason has share 0. Search the wanted episodes one by one instead.

**Evidence:** KONZEPT.md line 34 ('Jede Klasse lässt sich einzeln abschalten'). SICHERHEITSKONZEPT.md section 7 (warning before upgrade searches without a recycle bin). rtv/src/web/public/words.js lines 291-294. plan.ts lines 36-42 (share 0 is filtered out before grouping). &lt;workspace&gt;/recherche/sonarr-src/v4.0.20.3014/src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs line 25 (missingOnly is false).

</details>

<details>
<summary><b>5.</b> A missing disk can make the tool download the library again</summary>

**What would happen:** After a reboot the disk behind /movies is not mounted, but the empty mount folder exists. Radarr reports the folder as accessible, with the free space of the system disk, so step 6 passes and searching goes on. The first import creates a folder there. The root folder is no longer empty, so Radarr's own protection ends, and at the next refresh it forgets the files of all other movies in it. The next check sees hundreds of missing movies. Those never searched before go first, up to 50 a day, onto the system disk. With several disks joined into one folder (Unraid, mergerfs), one lost disk is enough, without the first steps.

**Suggestion:** Store for each app how many items had a file at the last check. If a check finds clearly fewer (for example more than 20 and more than 5 percent), send nothing until the user confirms it on the page: '312 files have vanished. Is a disk missing?'

**Evidence:** &lt;workspace&gt;/recherche/endpunkte/r712/src/NzbDrone.Core/MediaFiles/DiskScanService.cs lines 81-123 (same lines in Sonarr under endpunkte/s4020). MovieFileMovingService.cs lines 178-195 (only checks that the root folder exists, then creates the movie folder). RootFolderService.cs lines 215-227. Facts, second block: \[24\]. Design lines 37, 49.

</details>

<details>
<summary><b>6.</b> One full or missing folder stops the whole app</summary>

**What would happen:** One of three root folders is full. The first due movie lies there, so the app pauses for 10 minutes, and then the same movie is first again. The other two folders have space, but nothing is searched for them any more. A disk that needs more than 5 seconds to wake up also counts as not accessible. The opposite mistake: 60 GB are free and 15 downloads of 20 GB are still on their way. The check passes, and the next search adds more until the disk is full and imports fail.

**Suggestion:** A full or missing folder holds back only its own items. Take them out before choosing, and show per folder how many searches wait and why. Pause only if nothing else is left. Read the folder list with the library check, and once more a minute later if a folder did not answer. Subtract the `sizeleft` of the queue, which is read anyway (in Sonarr once per downloadId).

**Evidence:** Design line 37. Facts, second block: \[8\], \[22\], \[23\], \[24\]. &lt;workspace&gt;/recherche/endpunkte/r712/src/NzbDrone.Core/RootFolders/RootFolderService.cs lines 215-227 (limit of 5 seconds). Every movie and series answer carries `rootFolderPath`. The user has &lt;number&gt; root folders in Radarr and &lt;number&gt; in Sonarr.

</details>

<details>
<summary><b>7.</b> One of two download clients is off: the design does not say what happens, and both readings end badly</summary>

**What would happen:** The usenet client is off, the torrent client works. Reading 1: health shows DownloadClientCheck as an error, so searching pauses. If that client stays off for months, it pauses for good although the other one works. Reading 2: searching goes on. But the downloads of the dead client vanish from the queue within about a minute, and their movies were searched longest ago, so they come first. Radarr does not object, because its own check uses the same list. The torrent client loads them a second time. The same gap exists for about a minute after every start of the app.

**Suggestion:** Name the entries. Pause only for DownloadClientStatusCheck with type error, DownloadClientCheck with type warning, and IndexerSearchCheck unless its reason is the interactive search. Ignore all other entries. The stored 'last seen in the queue' from the first problem closes the gap, because such a movie then waits at least 7 days.

**Evidence:** Design lines 37-38. Facts, second block: \[3\], \[12\], \[14\], \[40\]. &lt;workspace&gt;/recherche/decision/src\_Radarr\_v7.1.2.11103/src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs line 39.

</details>

<details>
<summary><b>8.</b> Every new file sets the waiting time back to 7 days, so a wrong release is loaded again every week</summary>

**What would happen:** A release says 'German DL' in its name, but the file has no German sound. It is imported anyway, because at import only a lower score is refused, not an equal one. The file id changes, the count starts at zero, and 7 days later the same release looks better by its name again. The same 20 GB come about four times a month, without end, until loop protection arrives in 0.3. A movie that gets a slightly better file each time never leaves the 7 days either.

**Suggestion:** Count every own search since the profile rules changed, whether it found something or not. Start again only if the rules change or the item has lost its file. The loop then slows down to once in 90 days without extra logic.

**Evidence:** Design lines 45-46. KONZEPT.md section 4 names only the profile: 'Ändert sich das Profil, beginnt die Zählung neu'. &lt;workspace&gt;/recherche/decision/src\_Radarr\_v7.1.2.11103/src/NzbDrone.Core/DecisionEngine/Specifications/AlreadyImportedSpecification.cs line 70 (same quality is accepted again). Import rule UpgradeSpecification.cs line 69 in Radarr and line 66 in Sonarr.

</details>

<details>
<summary><b>9.</b> A failed check is not repeated for 6 hours, and an old library starts no new check</summary>

**What would happen:** Server and containers start together. Retrievarr is ready first, Radarr still answers 503, and the first check fails. The library is only kept in memory, so there is none, and the next try comes after 6 hours. A server that runs from 17:00 to 22:00 never gets there and never searches unless someone starts a check by hand. On a server that sleeps at night, the 6-hour timer may count only the waking hours. The library then gets older than 24 hours, and step 4 blocks without anything starting a new check.

**Suggestion:** Repeat a failed check after 10 minutes. If step 4 finds no library or one that is too old, it starts a check itself.

**Evidence:** &lt;workspace&gt;/rtv/src/worker/scanner.ts lines 8, 31-34, 61-70. Design line 35. Facts: first block \[1\], second block \[40\].

</details>

<details>
<summary><b>10.</b> A search without the right indexer counts as 'nothing found'</summary>

**What would happen:** The one indexer with German releases is down for a day. The others work, so the tool goes on. Up to 50 searches per app have little chance but raise the count, and items at their fourth try now wait 90 days. The same happens if no indexer was asked at all, because only the text in the history changes. And if the user adds a new indexer, old items are searched there only after up to 90 days, with no way to speed it up.

**Suggestion:** If lastSearchTime did not move, or health lists IndexerStatusCheck or IndexerLongTermStatusCheck, the count stays as it was and the wait is at most 14 days. Add one button per app that sets all counts to zero ('Wartezeiten neu beginnen'). The minimum of 7 days stays, and the button names no title.

**Evidence:** Design lines 17, 45, 68. Facts: first block \[12\], \[19\], second block \[13\], \[37\].

</details>

<details>
<summary><b>11.</b> Step 2 only knows the tool's own last command: a lost answer costs 6 hours, and foreign searches are doubled</summary>

**What would happen:** Lost answer: the POST times out, but Sonarr has queued the search. Without a command id no end can be seen, and the app stands still for 6 hours. Foreign search: the user starts 'search all missing' in Sonarr, which runs for hours. Retrievarr goes on beside it and asks for seasons that this run has not reached yet, so the indexers get the same questions twice, and two of the three threads that imports also need are taken. A search that hangs gets a second one after 6 hours and a third after 12, and then imports stop.

**Suggestion:** In step 2 read the list `GET /api/v3/command`. As long as any command whose name ends with 'Search' is queued or started, wait, and say on the page since when. Use `command/<id>` only for the result.

**Evidence:** Design lines 33, 40. Facts: first block \[7\], \[8\], \[18\], second block \[32\], \[34\], \[35\].

</details>

<details>
<summary><b>12.</b> A season search sees only about 1000 results per indexer query</summary>

**What would happen:** A popular season has 24 episodes, 5 of them finished. Sonarr refuses every full season pack, because one finished file is enough for that, so only single episodes can help. A large indexer can have more than 1000 entries for such a season, and Sonarr stops there. If the good release of episode 7 is not among them, the same question is asked again after 7, 14, 30 and 90 days, and the page says 'nothing suitable' each time.

**Suggestion:** After two season searches in a row that brought nothing, search the open episodes one by one the next time. Or write it down as a known limit and leave it for 0.3.

**Evidence:** &lt;workspace&gt;/recherche/decision/src\_Sonarr\_v4.0.20.3014/src/NzbDrone.Core/Indexers/HttpIndexerBase.cs lines 24 and 187 (4.0.10 the same). UpgradeDiskSpecification.cs of the same version, lines 32-51. Not measured: how often an indexer really has more than 1000 entries for one season.

</details>

<details>
<summary><b>What could be simpler, and which tests it needs</b></summary>

- Use one date for everything: last search = the latest of own search, `lastSearchTime` of the app and 'last seen in the queue'. This replaces the separate rules for queued items and closes the gaps after a restart of the app or an outage of a download client.
- Step 7: drop 'the plan is built again and it must still be the first one'. It is enough that the item is still there, monitored, open and due, and that it is still the same kind of search. Being first is a matter of fairness, not of safety. Once queued items no longer stand at the front, one candidate per step is enough and the loop over five can go.
- Step 3: drop the count per hour. The distance of 60/perHour minutes between two searches already guarantees it. The count per day stays.
- Step 6: do not read the folders before every search. That lists all subfolders and wakes the disks up to five times an hour, and both apps refuse releases that do not fit unless that check is switched off. Once per library check is enough.
- Section 4: drop the file (id, score) from the fingerprint. The approved concept only names the profile, and without the file the weekly loop slows down by itself.
- Step 2: with the list of commands, the 6-hour rule and the special case of a missing command id are no longer needed.
- Half a year with a fake clock and a fake app (weekly new episodes, random finds, stuck downloads, profile changes, restarts): no movie, episode or season is sent twice within 7 days, every open item outside the queue is searched again within 90 days plus the backlog, and ten sent searches in a row hold the shares 4:3:2:1 while all four reasons have due items.
- More than five queued items at the front of every class: another item is searched. If nothing can be sent, the app gets no request for 10 minutes.
- A file with two episodes, and the fake Sonarr writes lastSearchTime only for the first one: the next search for this file comes after 7 days, not after 12 minutes.
- Shares of A, C and D at 0, and a season with missing and upgradable episodes: only EpisodeSearch for the missing ones, never SeasonSearch.
- A third of all files vanishes between two checks: nothing is sent until someone confirms it on the page.
- One root folder full, one not accessible, one fine: items in the third are searched, and the page names both reasons. Also a folder without the field `freeSpace`.
- The app answers 503 at the start and works later: the check is repeated by itself and a search follows.
- One of two download clients is down and its downloads are missing from the queue: searching goes on, but not for those items. All clients down: pause with a reason.
- The answer to the POST is lost: no second POST for the same item, and the app goes on as soon as no search is queued or running any more.
- The file is replaced after every search but never reaches the target: the gaps are 7, 14, 30 and 90 days.
- A completed command without a new lastSearchTime: the history says that no indexer was asked, the count is not raised, and the item does not come back at once.
- health contains only unrelated entries (RemovedSeriesCheck, AllowedHostsCheck, IndexerSearchCheck about the interactive search): searching goes on.
- A fake Radarr 5.10.4 that sends customFormatScore 0 in `movie/<id>`, and a 7.1.2 that leaves the field out: reason and fingerprint still use the real score from `moviefile` (facts, second block \[26\]).
- A queue with thousands of entries and long status messages (more than 2 MB): it is read completely and is not mistaken for an error of the app.

</details>

## Usefulness

| No. | Problem | Weight |
|---|---|---|
| 1 | The queue limit of 20 keeps both apps from ever starting | must |
| 2 | Titles that are already in the queue block the front of the line | must |
| 3 | A mislabelled release is downloaded again every week | must |
| 4 | Settings saved by 0.1 make 0.2 unusable | must |
| 5 | Searches are missing in the log | must |
| 6 | First day in Radarr: \[Sentence about the library of the owner removed.\] | should |
| 7 | 50 GB free mean little while &lt;number&gt; downloads are still to come | should |
| 8 | After a month: weeks of silence and no way to start over | should |
| 9 | A new address silently switches searching off | should |
| 10 | 'Pausiert' and 'Fortsetzen' mislead, and a repaired cause counts only after ten minutes | should |
| 11 | The page stands still while the searcher works | should |
| 12 | What it has achieved gets lost among 'nothing found' | should |

<details>
<summary><b>1.</b> The queue limit of 20 keeps both apps from ever starting</summary>

**What would happen:** The user switches on both apps. \[Sentence about the library of the owner removed.\] Both are above 20, so both pause at once. Paused downloads do not finish by themselves, and finished ones whose import was refused stay in the queue until somebody deals with them. Radarr stays paused for weeks. The user sees a successor of Huntarr that never searches.

**Suggestion:** Point 6: count only downloads that are really on their way, that is status `downloading` or `queued`, each downloadId once. Do not count paused, stalled (`warning`), completed or waiting for import, or only put aside (`delay`, `downloadClientUnavailable`). Default 100 instead of 20, because &lt;number&gt; and &lt;number&gt; are above 20 even without the paused ones. Put maxQueue and minFree on the settings page. Show the numbers in the dialog for switching on and on the card, with a link to the setting: 'Radarr lädt gerade &lt;number&gt; (Grenze 100), &lt;number&gt; pausierte zählen nicht mit'.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md section 3 point 6 and section 8. fakten2.txt result 2 \[1\], \[7\] and its surprise that a tool waiting for an empty queue can wait forever because of one forgotten entry; result 4 \[25\] and \[37\]: refused imports stay in the queue.

</details>

<details>
<summary><b>2.</b> Titles that are already in the queue block the front of the line</summary>

**What would happen:** Problem 1 is solved and the movies are due from 1 January. Many of them have a paused download. They are never searched, so they stay at the front of 'longest ago', while every searched movie moves to the back. \[Sentence about the library of the owner removed.\] Each step reads these five, gives up, and starts with the same five 15 seconds later. No search goes out any more, there are almost 29,000 needless reads a day, the folders are read every 15 seconds so the disks may never sleep, and 'Als Nächstes' shows the same titles for ever.

**Suggestion:** Take what is in the queue out of the plan before choosing; the queue was read in point 6 anyway. In Sonarr do this per episode: a season with an episode in the queue is searched episode by episode, because a season search could load the queued ones a second time. Show these titles separately as 'Lädt schon', with the number of paused ones. The limit of five then only counts titles that changed since the last check.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md section 3 points 6 and 7, sections 4 and 8; rtv/src/worker/plan.ts 94-121 (order and mix). \[Sentence about the library of the owner removed.\] fakten2.txt result 4 \[14\]: the three search commands do not leave out what is in the queue, and a better release is loaded on top.

</details>

<details>
<summary><b>3.</b> A mislabelled release is downloaded again every week</summary>

**What would happen:** A release is named German but has only English audio. Radarr loads it because its name promises a good score. After the import the real score is still too low, so the movie stays open. The search 'found something' and the file has a new id, so the count starts again. Seven days later the same release looks like an upgrade again, is loaded and imported again, and so on. That is about 53 downloads a year for one movie, and each time the old file is deleted without a recycle bin. Loop protection only comes with 0.3.

**Suggestion:** Count every own search since the last change of the profile rules for as long as the title is still open, no matter whether it started a download. Drop the file (id, score) from the fingerprint. The same movie is then searched on days 0, 7, 21, 51, 141 and so on, 7 times in the first year. This is simpler and closer to the approved concept, where only the profile restarts the count.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md section 4; rtv/KONZEPT.md section 4 (Wartezeit nach Misserfolg). fakten2.txt result 4 \[35\]: the same release can be grabbed again and again if its file scores lower after the import than the release did, and the app does not notice; \[30\]: a file with an equal score is imported again; \[34\]: the old file is deleted first. Read from the source of the apps, not tried.

</details>

<details>
<summary><b>4.</b> Settings saved by 0.1 make 0.2 unusable</summary>

**What would happen:** The user once pressed 'Speichern' in the settings of 0.1. 0.2 adds maxQueue and minFree. Stored settings are checked strictly, so reading them fails. Every card says that the app gave an unexpected answer and that the address may lead to another program. 'Als Nächstes', 'Offen' and 'Einstellungen' say that the part that talks to Radarr and Sonarr does not answer. Saving fails too, so it cannot be repaired on the page. The user looks for a mistake in the address or in the network.

**Suggestion:** Fill stored settings up with the defaults before the check (`{ ...DEFAULT_SETTINGS, ...stored }`) and say so in section 5.

**Evidence:** In &lt;workspace&gt;/rtv/src: worker/store.ts 65-68, shared/protocol.ts 79-94, worker/handlers.ts 57-88 and 174, worker/server.ts (Invalid becomes status 400), web/worker-client.ts 32-33 and web/server.ts 315 (becomes worker\_gone). Tried with the project's own schema and handlers and a stub store: overview returns 'unexpected\_answer'; plan, findings, settings.get and settings.set fail with 'invalid value: settings.maxQueue'.

</details>

<details>
<summary><b>5.</b> Searches are missing in the log</summary>

**What would happen:** Someone with a stolen login switches searching on, lets it run for days and then deletes the connection. That deletes its whole 'Verlauf'. The event list only says 'switched on', and nothing tells the owner any more what was searched. The same loss happens by accident when the user removes a connection and adds it again.

**Suggestion:** Write one log line when a search is sent and one with its result: connection, kind of search, title, id of the command. Say so in section 6.

**Evidence:** In &lt;workspace&gt;: rtv/SICHERHEITSKONZEPT.md section 5, Protokoll (line 75): triggered searches are recorded on the page and in the log, and nobody can remove anything from the log through the page. entwurf-02.md section 2 ('Deleting a connection deletes everything about it'), sections 5 and 6 name only the database and the page. rtv/src/shared/log.ts already makes titles safe.

</details>

<details>
<summary><b>6.</b> First day in Radarr: [Sentence about the library of the owner removed.]</summary>

**What would happen:** On 26 December the user switches on Radarr. \[Sentence about the library of the owner removed.\] Sonarr has &lt;number&gt; searches due at once, so Radarr looks broken. The page names the next date but not the reason. The user thinks the limits are too low and sets 20 and 200. From 1 January the indexers get 200 searches a day. If Huntarr or Newtarr still runs next to it, each of its searches moves the date of that title back by at least seven days, and Retrievarr may never get its turn.

**Suggestion:** Split the number on the card: '0 fällig. \[Sentence about the library of the owner removed.\] schon gesucht wurden, nicht von Retrievarr. Höhere Limits ändern daran nichts.' Call the second list 'Kürzlich gesucht, wieder ab ...' instead of 'Wartet noch', and show the same date in 'Offen', where one looks up a title. In the dialog for switching on, ask the user to switch off Huntarr or Newtarr first.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md sections 4, 6 and 8; rtv/src/web/public/words.js 130-133 and rtv/src/web/public/app.js 305-319 (the sentence uses all planned searches); rtv/src/shared/protocol.ts 144-166 (rows of 'Offen' only have the last search).

</details>

<details>
<summary><b>7.</b> 50 GB free mean little while &lt;number&gt; downloads are still to come</summary>

**What would happen:** 300 GB are free, but &lt;number&gt; downloads of 8 GB each are still loading (sizes are examples). 300 is more than 50, so new searches go out, and a single season search can start as many downloads as the season has episodes. During the night the disk fills up. Imports fail, and so does everything else that writes to this disk, although Retrievarr promised to watch the free space.

**Suggestion:** Subtract `sizeleft` of the downloads that are really loading (each downloadId once) from the free space before comparing it with minFree, both read at the same moment. If the app cannot name the free space, wait and say so together with the way out: minFree 0 switches this check off. Say on the settings page that only the library disk is watched, not the disk of the download client.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md section 3 point 6 and section 8; rtv/KONZEPT.md section 4 (Rücksicht). fakten2.txt result 4 \[20\]: the app's own check ignores running downloads and the disk of the download client, a tool must subtract the remaining size of the queue itself; \[26\]: one SeasonSearch can start as many downloads as the season has episodes; result 2 \[5\], \[8\], \[24\].

</details>

<details>
<summary><b>8.</b> After a month: weeks of silence and no way to start over</summary>

**What would happen:** All movies were searched on the same day, so they stay in step. \[Sentence about the library of the owner removed.\] In March the user adds a German indexer and expects the old gaps to be searched there. Nothing happens for up to 90 days, because only a changed profile restarts the count. The user concludes that Huntarr did more.

**Suggestion:** One more command without title or id: 'Wartezeiten zurücksetzen' for one app. It sets the count in `attempts` back to zero and keeps the time of the last search. The 7 days and the budget stay, so it cannot cause a flood. The card explains the silence: 'Alle &lt;number&gt; offenen Filme wurden seit 01.01. gesucht, weiter ab 21.02.'

**Evidence:** &lt;workspace&gt;/entwurf-02.md sections 1, 4 and 8. \[Sentence about the library of the owner removed.\]

</details>

<details>
<summary><b>9.</b> A new address silently switches searching off</summary>

**What would happen:** The router gives the server a new IP address, or the user changes http:// to https:// as the README recommends. They enter address and key, the check is green, and they think that is all. From then on nothing is searched. They notice it weeks later, if at all.

**Suggestion:** Keep the rule, but say it in three places: in the dialog as soon as the address differs ('Die Suche ist danach ausgeschaltet'), on the card together with the button to switch it on again, and in the event list as 'Suchen ausgeschaltet: neue Adresse'.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md section 2 and section 6 (the event list only knows switched on, switched off, stopped, resumed); rtv/src/web/public/words.js 268 (the text about a new address speaks only of the key); rtv/README.md 42 and 63 (HTTPS).

</details>

<details>
<summary><b>10.</b> 'Pausiert' and 'Fortsetzen' mislead, and a repaired cause counts only after ten minutes</summary>

**What would happen:** The card says 'pausiert' because the queue is full. The only button 'Fortsetzen' belongs to the emergency stop, so the user looks for it in vain. They raise the limit, but the card stays the same for up to ten minutes, so they believe the setting does not work. In the evening '50 Suchen pro Tag' are used up, and at midnight nothing starts again, because the day is a rolling one. If nobody changes the badge of 0.1, the page still says 'Nur lesend' while it searches.

**Suggestion:** Use 'Angehalten' only for the emergency stop. Everything automatic is 'Wartet, weil ...', with one sentence for each reason: the cause, the end, and what the user can do. Saving the settings, 'Jetzt prüfen', 'Fortsetzen' and switching on end the ten minutes at once. Write 'in 24 Stunden' instead of 'pro Tag'. The badge 'Nur lesend' and its text follow the mode.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md section 2, section 3 points 3 and 6, section 6; rtv/src/web/public/words.js 65-69 and 282; rtv/src/web/public/app.js 58.

</details>

<details>
<summary><b>11.</b> The page stands still while the searcher works</summary>

**What would happen:** The user leaves the overview open. It says that the next search comes at 14:12. At 14:30 it still says so, although searches have run since. They think it hangs, press the emergency stop, or switch it off and on again.

**Suggestion:** While an app is switched on and the tab is visible, renew the overview, 'Als Nächstes' and 'Verlauf' every 15 seconds, in the same way as 0.1 does during a check.

**Evidence:** &lt;workspace&gt;/rtv/src/web/public/app.js 74 and 228-229 (the page renews itself only while a check runs) and 131-134 (on the return to the tab only some pages are renewed). Section 6 of the design does not mention it.

</details>

<details>
<summary><b>12.</b> What it has achieved gets lost among 'nothing found'</summary>

**What would happen:** After a month the user wants to know whether it helps. 'Verlauf' is page after page of 'nichts Passendes gefunden'. At 50 searches a day 1000 entries last 20 days, at 200 only 5 days, so the few searches of the first days that started a download are already deleted. And 'nothing found' is not always true: the app also reports 0 downloads when its indexers failed during the search or when it put a release aside for later.

**Suggestion:** Keep 10,000 entries instead of 1000. Add a filter 'nur mit Download' and one line on the card, for example 'Letzte 30 Tage: 1100 Suchen, 35 Downloads gestartet'. Write 'Download gestartet' instead of 'geladen', and 'Kein Download gestartet' instead of 'nichts Passendes gefunden'.

**Evidence:** In &lt;workspace&gt;: entwurf-02.md sections 5 and 7; rtv/KONZEPT.md section 5 (Verlauf); rtv/src/web/store.ts 46-47 (the event list already keeps one kind from pushing out the others); fakten2.txt result 1 \[13\], result 4 \[46\] and \[49\]. Simulation with the numbers of section 8: &lt;number&gt; searches.

</details>

<details>
<summary><b>What could be simpler, and which tests it needs</b></summary>

- Waiting time: let 'failure' simply mean that the title is still open after the search. Then the number in the app's message is only for display, and file id and score are not needed in the fingerprint (problem 3).
- 'Fewer than perHour in the last 60 minutes' already follows from the distance of 60/perHour minutes, except right after the limit was lowered. One of the two rules is enough, and only one should be explained on the page.
- Do not read `rootfolder` before every search. It lists all subfolders, can take 5 seconds per folder and may wake the disks every 12 minutes, although most searches start no download (fakten2.txt result 2 \[23\]). A value that is at most one hour old is enough, if it is read again after a search that started a download, and always together with the queue, so that free space and `sizeleft` belong to the same moment.
- After a season search, reading one open episode again is enough to see whether an indexer was asked, because Sonarr writes lastSearchTime for the whole standard season (fakten2.txt result 3 \[16\]).
- Optional, not needed for safety: with 5 per hour and 50 per day the budget is used up in about 10 hours, followed by 14 hours of nothing. Using the larger of 60/perHour and 1440/perDay minutes as the distance would give a steady trickle, and the page would hardly ever have to explain a used-up day.
- The real numbers: \[Sentence about the library of the owner removed.\] After switching on, the first search goes out within a minute, every title that is not in the queue is searched exactly once per pass, and none that is in the queue.
- Paused, stalled, import-blocked and pending entries do not count for the queue limit. A season pack with 24 entries counts once. A failing queue request means 'do not search', never 'empty'.
- A season with one episode in the queue: no season search goes out, the other open episodes are searched singly.
- A title whose file is replaced after every search but stays open is searched on days 0, 7, 21, 51 and 141, and never more often.
- A worker.db with settings saved by 0.1: 0.2 starts, shows them and can save them, and the new limits have their defaults.
- 90 days with a fake clock and restarts at random moments: never more than perHour searches in any 60 minutes, never more than perDay in any 24 hours, no title twice within 7 days.
- The fake Radarr answers movie/{id} like the real one: customFormatScore 0 (5.10.4) or missing (7.1.2). Reason and score of a movie with a file must not change through the reading right before the search. The real score is only in moviefile (fakten2.txt result 2 \[26\]; 0.1 already knows this in library.ts).
- All indexers fail during a search, and the command still says completed with 0 reports: the history must not claim that nothing suitable exists.
- For every state (dry run, stopped, first check, nothing due, hour or day used up, queue, disk, indexer, download client, app not reachable, library too old) the card shows one sentence with the reason and with an end or an action. With an app switched on, no page says 'Nur lesend' or that it triggers no searches.
- After raising maxQueue in the settings, the next step searches. It does not wait ten minutes.
- A new address leads to the dry run, a notice on the card and an entry in the event list.
- 'Wartezeiten zurücksetzen': nothing is due earlier than 7 days after its last search, the budget is unchanged, and the command refuses every field that names a title or an id.
- After 1500 searches without result, an earlier one that started a download is still in 'Verlauf'.
- Every search is in the log with connection and title, also after the connection was deleted. A crafted title cannot fake a line.

</details>
