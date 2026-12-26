# Round 7: corrections from round 6

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions.

|  |  |
|---|---|
| Start | Dec 26, 13:07 (CET) |
| Duration | 19 min |
| Findings | 18, of which 18 were justified |
| Agents | 6, 0:48 h in total |
| Reasoning | level xhigh, 0:19 h of pure thinking time |
| Tool calls | 169 |
| Prompts | [prompts/round-07](../../prompts/round-07/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Searches

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Vanished files are searched for up to six hours, because the re-read before each search ignores them | high | confirmed |
| 2 | Movies whose files vanish while a check is reading are forgotten and never counted as lost | low | confirmed |
| 3 | A second click on 'really gone' during a step makes an unexamined loss count as examined, and one search goes out | low | confirmed |
| 4 | 'Everything is open' ignores unmonitored episodes, so a season search starts from two episodes where no pack can be accepted | low | confirmed |

<details>
<summary><b>1.</b> Vanished files are searched for up to six hours, because the re-read before each search ignores them</summary>

**Place:** src/worker/searcher.ts:388 (#choose), with 275-291 (#examine) and 414 (isExamined)

**What happens:** Many files vanish from the app after a library check, for example because one disk of a pool is missing. Vanished files are only counted when a whole check has ended, at most every six hours. Until then the searcher goes on. It reads the item again right before the search and sees that the file is gone. It then changes the item's reason to 'missing' and sends the search. For Sonarr, one open episode is enough: the re-read shows the finished episodes of that season as missing too, so the whole season is searched. The user finds whole finished seasons being downloaded again, and the warning comes hours later. SICHERHEITSKONZEPT.md section 3 says that right before sending it is checked whether many files have vanished meanwhile. Only a finished check is looked at. Limit of the finding: Radarr and Sonarr do not forget files if the whole root folder is missing or empty, so this concerns pools, mounts below the root folder and similar cases.

**Evidence:** Run with test/stage.ts and default settings.
(a) 40 series with 24 episodes each, one open episode per season. All files vanish after the check. In the next 5 hours 24 SeasonSearch orders covering 576 vanished episodes went out, with lost = 0. In total 29 went out before the next check reported lost = 960.
(b) 40 movies: 29 searches, all three that I looked at with reason 'missing', then files\_lost with 40.
(c) One season of 25 episodes, all vanished after the check: the very next step sent the SeasonSearch.

**Suggestion:** Count in #choose as well, against the library that now contains the re-read items: if more than MAX\_LOST entries are 'missing' and in store.files(id), call store.setLost, log it and return pauseFor('files\_lost'). I tried this by moving the counting out of #examine into a helper and calling it in each round of #choose before #send. Case (a) then sent 0 searches with lost = 24 at once, (b) sent 0 with lost = 21, and (c) sent 0. The 19 matching tests in searcher.test.ts still passed.

**Second opinion (confirmed):** Reproduced with my own tests on the unchanged code. 40 seasons of 24 episodes, one open each, all files gone after the check: 28 SeasonSearch orders covering 672 episodes in 5.5 hours with lost = 0. 30 had gone out by the time the next check reported 920. With only 3 of 40 seasons open: 3 SeasonSearch orders. 40 movies below target: 27 searches, all with reason 'missing'. One season of 25: the plan was a single episode, and the next step sent the SeasonSearch. This breaks the rule at SICHERHEITSKONZEPT.md:38, because #send only compares checkedAt with lane.examined. Sonarr's DiskScanService confirms the limit: files are kept only if the series folder is gone and the root folder is missing or empty. For movies the harm is smaller, since only movies that were due anyway are searched. The number is bounded by the hourly and daily limits, the queue limit and the free space check.

**Suggestion of the second opinion:** The reviewer's fix works but only counts what has been re-read, so up to 20 vanished files can still be searched. In my movie case it let 2 searches out. Tighter, and tried: in #choose, after scanner.replace succeeds, if any entry of fresh is 'missing' and still in store.files(id), call void scanner.scan(id) and return 'nothing due' (add 'scan' to the Pick of scanner). A whole check then decides. Result: 0 searches in all cases, with lost = 920, 957 and 40. Five single vanished movies were still searched normally. All 89 tests in searcher.test.ts passed.

</details>

<details>
<summary><b>2.</b> Movies whose files vanish while a check is reading are forgotten and never counted as lost</summary>

**Place:** src/worker/library.ts:297 and src/worker/searcher.ts:289

**What happens:** The check first reads the movie list (hasFile = true) and then the files. If Radarr forgets files in between, these movies are left out of the library. They are not 'missing', so they are not counted, but saveFiles then stores the list of known files without them. At the next check they are 'missing' but no longer known as having had a file. The protection never triggers for them and they are all searched. This is rare: the loss has to fall into the seconds of the check, and at most 20 others may be counted at the next one. It is most likely after a restart of the server, when both programs start at the same time.

**Evidence:** Run: 40 movies with files. All files vanish at the first request to /moviefile of a check. After that check the library has 0 entries and lost = 0. After the following checks lost was still 0 and 40 searches had gone out within about a day, without any pause.

**Suggestion:** In #examine, keep the known numbers that the new library does not name: saveFiles(id, \[...withFile(library), ...\[...before\].filter((item) =&gt; !named.has(item))\]), where named holds the ids of all entries. Tried: the next check then reports lost = 40 and nothing is sent.

**Second opinion (confirmed):** Reproduced: 40 movies with files, all gone at the first /moviefile request of a check. The library then had 0 entries, the known files dropped from 40 to 0, lost stayed 0, and 40 searches went out within 2 days without a pause. Cause: toMovies drops movies with hasFile but no file, and saveFiles overwrites the known list without them. It is very rare: Radarr removes files movie by movie during a refresh, so more than 20 must vanish in the seconds between the two lists while at most 20 others are counted at the next check. That it is most likely after a server restart is not shown.

**Suggestion of the second opinion:** The reviewer's fix works in my test too, but it also keeps every item that was deleted or is no longer monitored, for ever. The stored list then grows without limit, and such items can cause a false alarm when they are monitored again later. Better, and tried: toMovies collects the ids with hasFile but no file, loadLibrary returns them as library.unread, and #examine saves withFile(library) plus those of unread that were in before. Result: 0 searches, and the next check reports lost = 40. The library and searcher tests passed.

</details>

<details>
<summary><b>3.</b> A second click on 'really gone' during a step makes an unexamined loss count as examined, and one search goes out</summary>

**Place:** src/worker/searcher.ts:414 (permit in #send) and 298 (acceptLoss)

**What happens:** The permit only asks whether the last check was examined, not what came of it. acceptLoss examines too. Sequence: a step is under way, a check ends with many vanished files, and an outdated page or second tab sends files.accept with an old number. The answer is correctly 'more\_lost' and the loss is stored. But the check now counts as examined, so the running step still sends its search, although searching is blocked. Only this one search gets through, because the next step sees the loss. The timing is very tight.

**Evidence:** Run: 60 movies. During the step's request to /health, 50 files vanish, a scan ends and acceptLoss(id, 25) is called. Result: 'more\_lost', store.lost = 50, and 1 search sent. The same run without acceptLoss sent 0.

**Suggestion:** Also ask for store.lost(id) === 0 in the permit, or better in store.begin next to isStopped and isActive, so that it also holds for two programs with the same data. Tried in the permit: 0 sent.

**Second opinion (confirmed):** Reproduced: 60 movies. During /health 50 files vanish, a check ends and acceptLoss(id, 25) is called. Answer 'more\_lost', store.lost = 50, and still 1 search went out. Without acceptLoss: 0 searches and 'search\_held'. Cause: acceptLoss calls #examine, which sets lane.examined, and the permit does not ask for store.lost. It needs an outdated page or second tab, the password, and a check that ends inside a step that is under way. A step only gets that far if no loss was stored when it began. So it is hard to meet, and exactly one search gets through, but the rule at SICHERHEITSKONZEPT.md:38 is broken.

**Suggestion of the second opinion:** Add store.lost(id) === 0 to the permit in #send, tried: 0 sent. Better placed in store.begin next to isStopped and isActive, so that it also holds for two programs with the same data (that place not tried).

</details>

<details>
<summary><b>4.</b> 'Everything is open' ignores unmonitored episodes, so a season search starts from two episodes where no pack can be accepted</summary>

**Place:** src/worker/plan.ts:176 (inSeasons), cause in src/worker/library.ts:339

**What happens:** library.entries holds monitored episodes only. If 8 of 10 episodes are finished but unmonitored and 2 are monitored and missing, the season counts as completely open and is searched as a whole, although seasonFrom is 4 and the page says that two are enough only if all of a season is open. The reason for the rule does not apply here: Sonarr turns down a full pack because some of its episodes are not monitored. If an indexer in Sonarr has a maximum age for single episodes, Sonarr also turns down the single episodes of older seasons in a season search. Then these two or three episodes are never found through that indexer. Before this correction they were searched one by one and could be found. Without that indexer setting, the harm is only a less thorough search.

**Evidence:** Run: season with episodes 1-8 unmonitored with files, 9-10 monitored and missing, seasonFrom 4: the program sent {"name":"SeasonSearch",...}. The refusals are read from the Sonarr 4.0.20 source, not tried in a real app: SeasonSearchService passes monitoredOnly = true, MonitoredEpisodeSpecification rejects a release if not all of its episodes are monitored, and SeasonPackOnlySpecification rejects single episodes when the search covers more than one episode, counting all episodes of the season.

**Suggestion:** In toEpisodes, count all episodes of each season before the unmonitored ones are dropped, keep that number with the entries, and use 2 in inSeasons only if it equals open.length. Otherwise use seasonFrom. Add a plan test with unmonitored episodes.

**Second opinion (confirmed):** Reproduced: episodes 1-8 finished but unmonitored, 9-10 monitored and missing, seasonFrom 4: a SeasonSearch goes out. With 1-8 monitored, single EpisodeSearch orders go out. This contradicts KONZEPT.md:51 and the hint on the settings page, which allow two only if everything in the season is open. Read in the Sonarr 4.0.20 source: SeasonSearchService passes monitoredOnly = true. MonitoredEpisodeSpecification rejects a release unless all of its episodes are monitored, so a full pack can never be accepted here. SeasonPackOnlySpecification rejects single episodes of old seasons only if the indexer has a maximum age set, and its default is 0. So by default there is little harm. With that setting, these episodes are never found through that indexer.

**Suggestion of the second opinion:** Tried, about 4 lines: in toEpisodes remember the seasons that have an unmonitored episode and mark their entries as partial. In inSeasons use 2 only if everything is open and no entry is partial, otherwise seasonFrom. Result: single EpisodeSearch orders. The 64 tests in library.test.ts and plan.test.ts passed. Add a plan test for it.

</details>

## Operation

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Text marked in the Windows console still stops the worker once 64 KB of log have piled up, and then the emergency stop does not get through | medium | confirmed |
| 2 | On Linux, the socket is reopened in a folder that another user has created in the meantime, and the web process connects to whatever is there | medium | confirmed as **low** |
| 3 | With a full disk, signing out fails without a word, and the web process does not name the reason for its own changes | medium | confirmed as **low** |
| 4 | A new password can be stored while all old sessions stay valid | low | confirmed |
| 5 | If web.db is locked, every request holds up the whole web process for about 7 seconds, and the emergency stop can run into its time limit | low | confirmed |

<details>
<summary><b>1.</b> Text marked in the Windows console still stops the worker once 64 KB of log have piled up, and then the emergency stop does not get through</summary>

**Place:** src/start.ts:47

**What happens:** While text is marked, the start program hangs in its write to the console, so it no longer reads the pipes of the two processes. Each pipe takes about 64 KB. After that the next log line blocks the whole worker. The page then says that the part for Radarr and Sonarr does not answer, and the emergency stop fails. No new search starts during that time, because the worker stands still. A normal search writes about 270 bytes of log. By my estimate the pipe is full after about two days with two apps at the default limits, and after about half a day at the highest limits. README.md:30 ('Retrievarr selbst läuft dabei weiter') and the comment above passOn are therefore only true for a while. An output that is piped into a program that does not read has the same effect.

**Evidence:** I started the real src/start.ts in its own hidden console window, put that window into marking mode and renamed a connection again and again. Marked: request 675 got no answer (675 lines of about 97 bytes are 64 KB), /health still gave 200, and /api/search.stop had no answer after 6 s. After Esc everything went on, and the stop had arrived late. Control without marking: all 1222 requests that fitted into 20 s were answered, and the stop gave 200. With a pipe that nobody reads, the worker blocked at request 1030. With a pipe whose reader had gone, all 2500 requests were answered. The test in start.test.ts only looks for the word 'pipe' in the source.

**Suggestion:** Always keep reading the two pipes, and let something else do the writing that may block, for example a small third process or a Bun Worker. Give it a limited buffer (such as 1 MB) and drop and count further lines. At the very least, state the limit in README.md.

**Second opinion (confirmed):** Reproduced with the real src/start.ts in its own hidden console. Without marking, 1420 of 1420 rename requests were answered in 20 s and search.stop gave 200. With text marked, request 676 got no answer. /health still gave 200, and search.stop had no answer after 6 s. After Esc the stop had arrived late (stopped: true). The estimate of about two days fits: search\_started plus search\_ended are roughly 300 bytes, and two apps make about 100 searches a day. On Windows one accidental click into the window is enough to mark. README.md:30 ('Retrievarr selbst laeuft dabei weiter') is then false. Not high, because the blocked worker starts no searches and the page does say that the stop did not arrive.

**Suggestion of the second opinion:** Tried, and it works: in passOn, keep reading the pipe and write with the asynchronous fs.write(1 or 2, chunk, ...) from node:fs, which blocks only a pool thread. Chain the writes, loop on partial writes, and drop chunks once about 1 MB is waiting. No third process is needed. With text marked, 1359 of 1359 requests were then answered and the stop gave 200 in 13 ms. When one child was killed while text was marked, the start program still ended after 3 s. start.test.ts passes. I did not look at how umlauts appear in the console this way. The first reviewer's idea of counting dropped lines is worth adding.

</details>

<details>
<summary><b>2.</b> On Linux, the socket is reopened in a folder that another user has created in the meantime, and the web process connects to whatever is there</summary>

**Place:** src/worker/server.ts:48

**What happens:** The socket folder lies in the shared folder for temporary files (src/start.ts:56), and everyone can see its name there. If someone tidies it away, another local user can create a folder with the same name. The worker calls privateDir only if the folder is missing. If it exists, the worker listens in it without looking at owner or rights. The owner of that folder can then replace the socket with their own. If their socket is there first, existsSync(socket) is true and the worker never notices anything. The web process does not check either, so it would send commands to the stranger, including a newly typed API key in plain text, and would believe a false 'the stop got through'. This needs a second local user and a deleted folder, so it is rare.

**Evidence:** Test with serveCommands and the replaceable 'system' from guard.ts (me = 1000, folder belongs to 1001, mode 777): after the folder was deleted and created again by the 'other user', the log said socket\_renewed, the socket was there, and the rights had not been asked for once. privateDir on the same folder throws 'belongs to another user'. That the web process checks nothing follows from src/web/worker-client.ts, which goes straight to fetch with unix: this.socket. Not tried on a real Linux.

**Suggestion:** Put the socket folder where only this user can create anything, for example $XDG\_RUNTIME\_DIR or a folder next to the secret in \~/.retrievarr. This also protects it from being tidied up. Otherwise check owner and rights of the folder before every new listen, and in the web process before connecting.

**Second opinion (confirmed as low):** Reproduced with serveCommands and a replaced guard.system (me 1000, folder uid 1001, mode 777). After the folder was deleted and created again, the log said socket\_renewed and the rights were asked for 0 times. With a foreign file already at the socket path, the worker logged nothing at all. The web side follows from the code: worker-client.ts fetches with unix: this.socket and checks nothing. I rate it low because it needs a second, hostile local user on Linux and also someone who deletes the folder. In a normal /tmp with the sticky bit only the owner or root can do that, so the attacker cannot cause it. Not tried on a real Linux.

**Suggestion of the second opinion:** In the timer in src/worker/server.ts, call privateDir(dirname(socket)) first, before the existsSync(socket) check. I tried this: both cases then log socket\_lost, and the existing test for the tidied-up folder still passes. This covers the worker only. The web process needs the same check before it connects. Alternatively, start.ts creates the folder below the user's own folder instead of tmpdir(), which covers both sides.

</details>

<details>
<summary><b>3.</b> With a full disk, signing out fails without a word, and the web process does not name the reason for its own changes</summary>

**Place:** src/web/server.ts:332

**What happens:** Only the worker turns a database error into 'not\_stored'. In the web process, sign out, sign out everywhere and a new password end with 500 'internal'. For a normal sign out, the page ignores the error (app.js:111), drops its token and shows the login page. The user believes to be signed out, but the session stays valid on the server, also for someone who holds a copy of it. For 'sign out everywhere' and the password, the page only says that something went wrong. SICHERHEITSKONZEPT.md:163 says that the page refuses such changes and names the reason.

**Evidence:** Test with triggers that refuse every write into web.db, as in unwritable.test.ts: /api/logout, /api/logout-all and /api/password each gave 500 {"error":"internal"} without Set-Cookie. A copy of the session still got 200 from /api/overview afterwards. The log only had request\_crashed error="SQLiteError: database or disk is full".

**Suggestion:** In explain(): if the error is an SQLiteError, log it and answer problem(409, 'not\_stored'). In signOut() of app.js, show this error instead of ignoring it, and only go to the login page if the server has ended the session.

**Second opinion (confirmed as low):** Reproduced with triggers that refuse writes in web.db. /api/logout, /api/logout-all and /api/password each gave 500 {"error":"internal"} without Set-Cookie, and a copy of the session still got 200 from /api/overview. app.js:111 swallows the logout error, drops the token and opens the login page. This breaks SICHERHEITSKONZEPT.md:163 (the page refuses and names the reason). I rate it low because it needs a full or locked disk. This browser really is signed out, since its token is gone, so only a stolen copy of both halves profits. For the other two the page does show an error, only without the reason.

**Suggestion of the second opinion:** In explain() in src/web/server.ts, after the log line: return error instanceof SQLiteError ? problem(409, 'not\_stored') : problem(500, 'internal'). Tried: all three then answer 409 not\_stored. In signOut() in app.js, show the error instead of swallowing it, and keep the token so that the user can try again (this part not tried).

</details>

<details>
<summary><b>4.</b> A new password can be stored while all old sessions stay valid</summary>

**Place:** src/web/auth.ts:153

**What happens:** changePassword stores the password first and deletes the sessions in a second, separate step. If the second one fails, because the disk has just become full or is locked, the page reports an error although the new password already counts. The old password no longer works, and every old session goes on, including a stolen one. The security concept promises that all sessions end. The reset of the login was made all or nothing, this was not.

**Evidence:** Test in which only the tables sessions and events refuse writes: /api/password gave 500 'internal'. Afterwards the copied session still got 200, the old password 403 and the new one 200. That a really full disk fails exactly between the two steps is derived, not shown.

**Suggestion:** One method in WebStore that changes the password and deletes the sessions in one transaction, as in resetAccount.

**Second opinion (confirmed):** Reproduced with only the table sessions refusing writes. /api/password gave 500, the copied session still got 200, and the stored hash matched the new password and no longer the old one. auth.ts:153 and 155 are two separate writes. SICHERHEITSKONZEPT.md:74 promises that all sessions end. It is rare: the disk must fill up, a lock must begin or the program must die exactly between the two steps.

**Suggestion of the second opinion:** Tried: in WebStore.setPassword, do the UPDATE and removeSessions() in one transaction, and remove the separate removeSessions() call in changePassword. After a failure the old password then still counts. sessions, races and unwritable tests pass. Better still, add the new session in the same transaction, or a failure there reports an error although the password has changed.

</details>

<details>
<summary><b>5.</b> If web.db is locked, every request holds up the whole web process for about 7 seconds, and the emergency stop can run into its time limit</summary>

**Place:** src/web/auth.ts:174

**What happens:** If 'last seen' cannot be stored, nothing remembers the attempt. So each request tries again, twice (before and after reading the body), and waits 3 s each time for the lock. During that time the web process answers nobody. A single emergency stop takes about 14 s. With several requests at once, such as other open tabs, it exceeds the 30 s of the page, which then says that the stop did not arrive. With a full disk there is no wait, but 'last seen' stays old there as well, so an open session ends after 24 hours, and signing in again is not possible then. A program that holds the lock for so long is rare.

**Evidence:** Real program, 'last seen' set back by 5 minutes, a second program holding BEGIN IMMEDIATE on both databases: search.stop gave 200 after 13.6 s (15.0 s with BEGIN EXCLUSIVE). With four overview requests at the same time, all five ended after 30 s without an answer, and the log had no search\_stopped. The end after 24 hours follows from sessionFor, which only knows the stored seenAt.

**Suggestion:** In the catch, keep the time of this look for the session in memory, count it as seenAt, and try to store it again only after a minute.

**Second opinion (confirmed):** Reproduced in the test app with BEGIN IMMEDIATE on web.db only and the last look 5 minutes ago. search.stop gave 200 after 10.1 s, and one overview took 6.8 s. Two overviews and a stop together took 20.6 s each, so with about four or more parallel requests the 30 s of the page are exceeded. A single open tab stays below that, and hidden tabs do not ask. It needs another program that holds a write lock on web.db for a long time, which is rare. The end of the session after 24 hours on a full disk follows from sessionFor. SICHERHEITSKONZEPT.md:100 already says that nobody can sign in again then, but line 162 (an open overview keeps the session for 7 days) is not true in that case.

**Suggestion of the second opinion:** Tried: keep a Map from cookieHash to time in Auth, set it in the catch of sessionFor, and use the later of it and session.seenAt for both the idle check and the one-minute check. Delete the entry once storing works. The first stop then took 7.1 s, and further requests 3 to 8 ms. sessions, races and unwritable tests pass.

</details>

## Page and texts

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Any answer with status 200 counts as success, so the page can claim that the emergency stop got through when it did not | medium | confirmed |
| 2 | The automatic look at the overview wipes away the message that switching off has failed | medium | confirmed as **low** |
| 3 | The overview without any connection never looks again by itself | low | confirmed |
| 4 | The message about a failed stop can stand beside 'Notstopp aktiv' or 'Probelauf' | low | confirmed |
| 5 | With an expired login, the stop fails without a word | low | confirmed |
| 6 | 'Weitere anzeigen' during a running refresh throws the reader back to the first 50 entries, and the page then stops refreshing | low | confirmed |
| 7 | Deleting a connection also uses up the budget of another app of the same kind, and the page does not say so | low | confirmed |
| 8 | The two-episode rule does not hold while one episode is still too new | low | confirmed |
| 9 | KONZEPT.md section 5 describes other pages than the program has | low | confirmed |

<details>
<summary><b>1.</b> Any answer with status 200 counts as success, so the page can claim that the emergency stop got through when it did not</summary>

**Place:** src/web/public/shared.js:113-114, src/web/public/app.js:68-80 and 53-55

**What happens:** call() turns an unreadable body into { error: 'internal' }, but then returns it as a normal answer because response.ok is true. So a page with status 200 that does not come from Retrievarr (for example a maintenance page of a proxy, or another program on that port) counts as a successful stop. If the state was 'Stand unbekannt', the page then says 'Der Notstopp ist angekommen. Es startet keine neue Suche mehr.' If the state was 'Suche ist an', nothing is said at all. In both cases the searches go on, and the failure message of correction 1 never appears. The same kind of answer to 'overview' makes showState crash (now.connections is undefined), so the old state stays beside the menu instead of 'Stand unbekannt'. It needs such a foreign 200 answer, so it is rare.

**Evidence:** Shown with the real app.js and a stand-in server in test/zz-audit.test.ts, test C. The stand-in answers search.stop with status 200 and '&lt;html&gt;maintenance&lt;/html&gt;'. From 'unknown', the page shows 'Stand unbekannt / Notstopp / Der Notstopp ist angekommen. Es startet keine neue Suche mehr.' From 'on', it still shows 'Suche ist an / Notstopp' without any message, and the console has TypeError at app.js:54.

**Suggestion:** In call(), an unreadable body is never a success: on a JSON error with response.ok, throw new Problem('offline'). In addition, stopEverything() should only believe an answer in which `changed` is a boolean.

**Second opinion (confirmed):** Read shared.js:113-114 and ran my own test with a stand-in that answers 200 plus HTML. After pressing the stop from 'Suche ist an', no failure message appears beside the menu. From 'Stand unbekannt', the first reviewer's test (rerun) shows 'Der Notstopp ist angekommen' although nothing arrived. One correction: 'nothing is said at all' holds on pages with fields such as Einstellungen. On the overview, the main area does show 'Da ist etwas schiefgegangen', but nothing about the stop. It needs a foreign 200 answer, for example a sign-in or maintenance page of a proxy on the same address, so it is rare. It is still a false all-clear for the emergency stop and breaks README.md:47.

**Suggestion of the second opinion:** Tried, works. shared.js: in the catch use `response.ok || response.status >= 502 ? 'offline' : 'internal'`, and return only `if (response.ok && answer.error === undefined)`. No command has a top-level `error` in its output. app.js stopEverything: `const { changed } = await run('search.stop'); if (typeof changed !== 'boolean') throw new Problem('offline');`. The stand-in in test/states.test.ts:54 answers the stop with {} and must then answer { changed: true }, otherwise that test fails.

</details>

<details>
<summary><b>2.</b> The automatic look at the overview wipes away the message that switching off has failed</summary>

**Place:** src/web/public/app.js:253-264 (attempt) together with 332 and 172 (renew)

**What happens:** If 'Suche ausschalten' or 'Jetzt prüfen' fails, attempt() puts the reason next to the button inside &lt;main&gt;. The next automatic look (at most 10 seconds after the last one, so sometimes at once) finds a difference and replaces the whole content, and the message is gone. With a full disk, the user clicks 'Suche ausschalten', reads for a moment at most 'Retrievarr kann gerade nichts speichern ... Der Notstopp wirkt trotzdem', and then sees the normal card again. Whoever looked away does not learn that the app is still being searched, nor that the emergency stop would help. If the look comes while the request is still running, the message is attached to the removed button and never appears. SICHERHEITSKONZEPT.md:163 promises that the page names the reason. The state beside the menu stays correct ('Suche ist an').

**Evidence:** Shown in test/zz-audit.test.ts, test B: search.off answers 409 not\_stored. Right after the click the text is on the page, one refresh later it is not, and the card says 'Die nächste Suche startet gleich.' The case with the removed button is derived from button.after() on a detached node.

**Suggestion:** Keep such messages outside of what renew() replaces, as stopFailure does. Or let the slow refresh skip while main contains a '.status.bad', and clear that with the next click.

**Second opinion (confirmed as low):** Own test: search.off answers 409 not\_stored. The text is there right after the click and gone after the next look. If the look comes while the request is running, the text never appears, because whileBusy disables the button, so renew() always sees a difference and replaces it. Low instead of medium: it practically only concerns not\_stored (disk full or database locked) when switching off. If the worker is gone, the next look shows its own error page. State and button stay correct ('Suche ist an', 'Suche ausschalten'), and the text stands for up to 10 seconds.

**Suggestion of the second opinion:** Tried, works, also for the detached button and with two apps. Remember the last failure as { place: placeOf(button), text }, let renew() put it behind the matching button in `fresh` before comparing, and clear it on the next click and when another page is opened. If the button is already detached when the error comes, put it at its counterpart in main. Do not simply skip the refresh while '.status.bad' is there: the timer is only set again by a refresh, so the overview would stop looking by itself.

</details>

<details>
<summary><b>3.</b> The overview without any connection never looks again by itself</summary>

**Place:** src/web/public/app.js:327 (returns before again() in line 332)

**What happens:** Correction 4 says 'in every state', but with no connected app the function returns before it plans the next look. If someone connects an app on another device and switches searching on there, the tab that is already open keeps showing 'Verbinde Radarr oder Sonarr' and 'Probelauf', without the emergency stop, until it is hidden and shown again or something is clicked.

**Evidence:** Shown in test/zz-audit.test.ts, test A, with an interval of 30 ms: after 500 ms 'overview' had been asked once only, and the page still showed 'Probelauf' although the server already reported an active app. The existing test 'looks again by itself, whatever it shows' does not contain this state.

**Suggestion:** Call again(true) before the early return in line 327, and add the empty list to that test.

**Second opinion (confirmed):** app.js:327 returns before again() in line 332. Run alone with an interval of 30 ms: overview was asked once in 200 ms, and the page still showed 'Probelauf' and 'Verbinde Radarr oder Sonarr' after the server reported an active app. This contradicts the comment in line 331. It needs a second device or tab during the first setup, and showing the tab again repairs it.

**Suggestion of the second opinion:** Tried, works: call again(true) before the early return in line 327. The focus on 'Verbindung hinzufügen' stays, because renew() changes nothing if the content is equal. Add the empty list to the test in states.test.ts:237.

</details>

<details>
<summary><b>4.</b> The message about a failed stop can stand beside 'Notstopp aktiv' or 'Probelauf'</summary>

**Place:** src/web/public/app.js:55 and 68-76

**What happens:** Case 1: the first press hangs, the state changes to 'Stand unbekannt' and brings a new button, and the second press gets through. When the first one then fails, the page says 'Notstopp aktiv' and below it 'Der Notstopp ist nicht angekommen ... beende Retrievarr ganz'. On the overview this lasts until the next look, on pages like Einstellungen until the tab is changed or another page is opened. Case 2: after a failed stop, the user switches off every app instead. The state is 'Probelauf', there is no stop button any more, and the message stays until the page is reloaded, although nothing is searched.

**Evidence:** Shown in test/zz-audit.test.ts. Test E: 'Notstopp aktivFortsetzen ## Der Notstopp ist nicht angekommen. ...'. Test F, after many automatic looks: 'Probelauf ## Der Notstopp ist nicht angekommen. ...'.

**Suggestion:** In the catch of stopEverything(), set the message only if this is the latest press and the state is not 'stopped'. In showState(), also clear it when the state is 'off'.

**Second opinion (confirmed):** Both cases reproduced with my own test. Case 1: 'Notstopp aktiv' together with 'nicht angekommen'. On the overview the next look clears it, so at most about 10 seconds, on other pages it stays longer. It needs a first press that hangs while a second one gets through, so it is very rare. Case 2: 'Probelauf' with the message stays after further looks. It errs on the safe side, but tells the user to end the program although nothing is searched any more.

**Suggestion of the second opinion:** Tried, works, and states, controls and page tests still pass: in showState `if (name === 'stopped' || name === 'off') stopFailure.textContent = '';`, and in the catch of stopEverything return without a message if `state` already has the class 'stopped' or 'off'.

</details>

<details>
<summary><b>5.</b> With an expired login, the stop fails without a word</summary>

**Place:** src/web/public/shared.js:115-119, src/web/public/app.js:73-75, src/web/public/login.js:104-122

**What happens:** If the login has ended (password changed or 'Überall abmelden' on another device, or 24 hours without use on a page that does not ask by itself), pressing 'Notstopp' leads straight to the login page. The failure message goes with the old page, and the login page does not mention the stop. Someone in a hurry can take that for done. README.md:47 says 'Kommt der Notstopp nicht an, sagt die Seite das.' After signing in, the page does show 'Suche ist an' correctly.

**Evidence:** Shown in test/zz-audit.test.ts, test G: search.stop answers 401, the page goes to '/login', and nothing is kept for the login page. login.js contains no text about it.

**Suggestion:** Before leaving, note in sessionStorage that a stop failed, and show the text of stop\_failed above the login form.

**Second opinion (confirmed):** Own test: search.stop answers 401, the page goes to /login, and the login page built afterwards says nothing about the stop. README.md:47 ('sagt die Seite das') and SICHERHEITSKONZEPT.md:151 ('bleibt die Meldung darüber stehen') are broken in this case. It is rare: a hidden tab asks the server as soon as it is shown again and then goes to the login before anyone can press. What remains is a visible page such as Einstellungen after 24 hours without a request, or a password change or 'Überall abmelden' elsewhere. After signing in, the state is shown correctly.

**Suggestion of the second opinion:** Tried, works: in the catch of stopEverything, on code 'login\_required', set a mark in sessionStorage. login.js reads and removes it and shows problemText(new Problem('stop\_failed')) above the form.

</details>

<details>
<summary><b>6.</b> 'Weitere anzeigen' during a running refresh throws the reader back to the first 50 entries, and the page then stops refreshing</summary>

**Place:** src/web/public/app.js:141-172 and 309-311

**What happens:** 'Als Nächstes' and 'Verlauf' reload every 10 seconds while searches are on. `grown` is only checked before such a reload starts. If someone clicks 'Weitere anzeigen' while its answer is on the way, the longer list is replaced by the first page a moment later. `grown` stays true, so this page no longer refreshes by itself or on return to the tab, until something in the menu is clicked.

**Evidence:** Shown in test/zz-audit.test.ts, test D: 100 rows after the click, 50 after the held-back refresh arrived, and 0 new requests for the plan after the tab became visible again.

**Suggestion:** In show(), after the content has been loaded: if (stay &amp;&amp; grown) remove aria-busy and return without renew().

**Second opinion (confirmed):** Own test, run alone: 100 rows after the click, 50 after the refresh that was under way has arrived, and 0 new plan requests when the tab is shown again, because `grown` stays true. show() sets grown to false only at its start and does not look at it again after loading. The window is only as long as one refresh, every 10 seconds, so it is rare, and another click repairs it.

**Suggestion of the second opinion:** Tried, works: in show(), after main.removeAttribute('aria-busy'), add `if (stay && grown) return;`. At that point grown can only be true if someone clicked during this refresh.

</details>

<details>
<summary><b>7.</b> Deleting a connection also uses up the budget of another app of the same kind, and the page does not say so</summary>

**Place:** src/web/public/words.js:449-452 (removeText), src/worker/store.ts:325

**What happens:** The text says that the number of recent searches stays 'damit die Limits auch für eine neue Verbindung gelten'. In fact it counts at once for every existing connection of the same kind. With two Sonarr that have each used 50 searches, the remaining one shows '100 von 50' in the last 24 hours after the other is deleted, and it may pause for up to a day longer. That errs on the safe side, but contradicts 'je App' on the settings page and nobody can explain it from the texts.

**Evidence:** Shown with WorkerStore and two Sonarr connections: the budget of the second was 50 in 24 hours before, and 100 after store.remove() of the first.

**Suggestion:** Add to removeText: 'Sie zählen so lange auch für andere verbundene Apps derselben Art.' Or count `spent` only for connections that were created after the deletion.

**Second opinion (confirmed):** Own test with WorkerStore and two Sonarr connections with 25 searches each: after deleting the first, the second goes from 25 to 50 used searches and has to wait 1032 minutes, although it could search at once before. store.ts:325 counts `spent` by kind for every connection. The text in words.js:450 and 'Je App' on the settings page do not explain that. It errs on the safe side and needs two apps of the same kind.

**Suggestion of the second opinion:** Change only the text, for example: 'Bis zu 24 Stunden lang zählen sie auch für andere verbundene Apps derselben Art.' and the same in English. Not the alternative of counting only for connections created later (derived from the code, not run): whoever then moves the remaining connection to the address of the deleted one would get a second budget for the same app.

</details>

<details>
<summary><b>8.</b> The two-episode rule does not hold while one episode is still too new</summary>

**Place:** src/web/public/words.js:501-504 (seasonFromHint), KONZEPT.md:51, src/worker/plan.ts:176

**What happens:** Texts: if all of a season is open, two episodes are enough for one season search. The code compares the episodes that may be searched with all monitored ones, and those younger than 14 days are not among the first. So a short season that is missing completely, whose last episode aired 5 days ago, is searched one by one, although the page 'Offen' lists all of its episodes as open.

**Evidence:** Shown with buildPlan and default settings, season of 3 missing episodes. Last one 5 days old: 'episode 2', 'episode 1'. Last one 15 days old: 'season 1,2,3'.

**Suggestion:** Add to both texts: 'Ist an einer Staffel alles offen und nichts mehr zu neu, ...', and the same in English.

**Second opinion (confirmed):** Own test with buildPlan and default settings: 3 missing episodes, the last one 5 days old, gives single episodes, at 15 days one season search. The same happens to the first sentence of the rule: 4 missing episodes, one of them 5 days old, are also searched one by one although 4 are open. The page 'Offen' lists these new ones, marked 'noch zu neu'. The behaviour itself makes sense and follows from KONZEPT.md:36. Only the wording is imprecise, it concerns short seasons only and ends after 14 days at the latest.

**Suggestion of the second opinion:** Text only, and for both sentences: in KONZEPT.md:51 and seasonFromHint add 'Was noch zu neu ist, zählt dabei nicht als offen.' and the same in English. Leave the code as it is.

</details>

<details>
<summary><b>9.</b> KONZEPT.md section 5 describes other pages than the program has</summary>

**Place:** KONZEPT.md:64-76

**What happens:** The section 'Was der Nutzer sieht' lists five pages and puts the connections under 'Einstellungen'. The program has eight: 'Offen', 'Verbindungen' and 'Konto' are missing in the list, and 'Einstellungen' contains only limits and shares. Whoever looks for the connections there does not find them.

**Evidence:** PAGES in src/web/public/app.js:15 has overview, plan, history, open, hints, connections, settings, account. settings() in the same file only builds the cards 'Grenzen' and 'Anteile'.

**Suggestion:** Add 'Offen', 'Verbindungen' and 'Konto' to the list, and take 'Verbindungen' out of the line about 'Einstellungen'.

**Second opinion (confirmed):** Compared by reading: KONZEPT.md section 5 lists five pages and puts the connections under 'Einstellungen'. PAGES in app.js:15 has eight, and settings() (app.js:927-1001) contains only 'Grenzen' and 'Anteile'. It is purely a mistake in the document. A user of the program hardly notices, because 'Verbindungen' stands in the menu.

**Suggestion of the second opinion:** In KONZEPT.md section 5 add 'Offen', 'Verbindungen' and 'Konto', and write 'Grenzen und Anteile, ab 0.3 auch Ruhezeiten' for 'Einstellungen'.

</details>

## What was checked, even without a finding

<details>
<summary>Searches</summary>

All nine corrections were read in the code together with what they touch.
1 (timers): errors in both timers and inside a step are caught, and a failure after sending ends as 'unknown' and is not repeated. Read only, not tried with a really locked file.
2 (isExamined): works for a check that ends during a step. Gaps are findings 1 and 3.
3 (acceptLoss): the page sends the number it showed, and a larger loss is refused.
4 (free space), 5 (three digits, compared with the messages in the Radarr and Sonarr source), 6 (200,000 entries) and 8 (profile hash): no problem found by reading.
7 (VACUUM): ran without error after several hours of simulated use, so no open statement blocks it. If it fails because of a lock or a full disk, nothing is logged and it is not tried again. I did not count that as a finding.
9 (seasons): right for fully monitored seasons, including new, coming, loading and switched-off episodes. Gap is finding 4.
Also read without a finding: emergency stop, resume, switching off, a new key or address and deletion during a step, limits after restarts and clock jumps, and two programs with the same data for stop and limits.
The complete searcher.test.ts passed once on the unchanged code (89 tests). The fixes for findings 1 to 3 were tried together in the copy, with the 19 matching tests passing, and then taken out again. The fix for finding 4 was not tried.
Not checked: real Radarr or Sonarr, Linux, the whole test suite, and the web part except for the number sent by the page and its texts. src/worker/searcher.ts is back in its original state. The copy still holds searcher.orig.txt and searcher.fixed.txt, the second one with the tried fixes. Both lay for a short time one folder above the copy, in pruef2, and were moved back.

</details>

<details>
<summary>Operation</summary>

Right as far as I could see: an open session goes on when nothing can be written, and one that is over does not count (code, existing tests read). The emergency stop arrives with locked databases, stays in memory, is stored later and is logged as not stored. The reset of the login is one transaction, and the code is only printed after it. Database errors in worker commands become not\_stored; I found no command that reports this after a completed change, except in a practically impossible moment. The socket comes back after the file or folder was deleted, also after several failed attempts, with garbage collection and with an old open connection; only a request that is running at that very moment is cut off. worker\_gone and worker\_back appear once each. An app that never answers gives no\_contact after 10 s and is not mistaken for a missing worker. The start program copes with an output whose reader has gone, passes on the last error lines and does not grow in memory, because it stops reading (see finding 1). more\_lost and not\_stored have texts on the page, and the overview keeps loading the new number. I found no way for a key into log or answers through the new paths: they carry only error texts of database, socket and fetch, field names and paths. Not checked: anything on a real Linux (rights, signals, closed terminal), a disk that is really full (only refused writes and locks), the sign-in itself, the searcher beyond stop and files.accept, and the whole test suite. My experiments ran on copies and stand-ins on 127.0.0.1, and all my processes have ended. Stopped runs may have left a few small retrievarr-\* folders in the Windows folder for temporary files, which I did not delete because they lie outside my copy.

</details>

<details>
<summary>Page and texts</summary>

Corrections 2, 3, 5, 6 and 7 do what they should. A slow older answer never replaces a newer state. call() is the only way to the server and ends after 30 seconds (the web process gives up on the worker after 20). An app that was never read says 'Wartet auf die erste Prüfung'. The settings page refuses to overwrite foreign changes. The page sends the shown number of vanished files, and 'more\_lost' has its own text. Corrections 1 and 4 work in the normal cases, with the gaps in findings 1 to 6. An open window with typed input is not touched by the automatic look, because it lies outside of &lt;main&gt;.

I read words.js in both languages, shared.js, login.js and the three documents completely and compared them with the code: limits 5/50 and 20/200, 12 minutes between searches, waiting times 7/14/30/90, queue limit with own and foreign downloads, 50 GB, 14 days, 4 and 2 episodes, more than 20 vanished files, what is stored, what the stop does, oldest versions, environment variables and button names. The German names of menus and settings in Radarr and Sonarr match their translation files, apart from small spelling differences between versions. Apart from the findings, I found no wrong statement.

I ran test/states.test.ts and test/controls.test.ts (16 pass) and my own test/zz-audit.test.ts, which is still in the copy and only prints what happens.

Not checked: the look of the page in a real browser (layout, scrolling, screen readers), the numbers from the real library in KONZEPT.md, statements about Linux, nohup and proxies in practice, and the sign-in itself. style.css was only read for the frame, the messages and small screens.

</details>
