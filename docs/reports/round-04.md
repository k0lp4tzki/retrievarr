# Round 4: attacks on the improved version

[← All review rounds](../review-rounds.md)

Like round 3, plus the documents. The reviewer for the login was ended early.

|  |  |
|---|---|
| Start | Dec 26, 00:38 (CET) |
| Duration | 48 min |
| Findings | 32, of which 32 were justified |
| Agents | 7, 2:13 h in total |
| Reasoning | level max, 0:57 h of pure thinking time |
| Tool calls | 452 |
| Prompts | [prompts/round-04](../../prompts/round-04/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Keys

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The answer "key\_misplaced" lets a stolen login complete a stored API key piece by piece | medium | confirmed |
| 2 | A second start on the same port is not refused: the page of the demo is then the real program | medium | confirmed |
| 3 | Since the change to journal\_mode DELETE, any short reader makes changes to connections fail at once | low | confirmed |
| 4 | On Linux, nohup does not keep the program running, and closing the terminal skips the orderly end | low | confirmed |
| 5 | On Linux, worker and web keep running when start.ts is killed hard | low | confirmed |
| 6 | The demo takes a demo that has been running for more than a day for a leftover | low | confirmed |
| 7 | The secret can silently end up somewhere else than written: "\~/..." becomes a folder in the project | low | confirmed |
| 8 | HTTPS with an own certificate is impossible, although the README recommends HTTPS at the app | low | confirmed |
| 9 | A secret file that consists only of zero bytes is accepted | low | confirmed |

<details>
<summary><b>1.</b> The answer "key_misplaced" lets a stolen login complete a stored API key piece by piece</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/worker/connections.ts:81

**What happens:** Someone has a stolen session (the attacker of the test group "a stolen login") and knows a few adjacent characters of the key, for example from a screenshot that is only partly blanked. They send connections.update without a key and put guesses into the address. Since this round, 12 matching characters of the STORED key are enough for the answer key\_misplaced; anything else gives key\_required. Fourteen guesses fit into one address, and after the first hit every further character costs at most 16 guesses. There is no limit on attempts, no log line and no event. Before this round a guess had to contain the whole key. The answer should not confirm parts of a stored key. Limit of the attack: with no known character it needs about 6e10 requests, which is not feasible within the 7 days of a session. With 4 known characters it is at most about a day (calculated from the measured speed).

**Evidence:** confirmed\_by\_experiment

scratch/oracle.ts against the running program over HTTP; the full key is never typed: "knew 12 characters, got 32, equal to the stored key: true, requests 146, seconds 0.1" and "knew 8 characters, got 32, equal to the stored key: true, requests 362, seconds 0.2". "log lines about it: 0 \| events: connection\_created 1, login\_ok 1, setup\_done 1". Speed of wrong guesses: 2284 to 3381 per second. Line 81 compares with this.vault.unseal(before.sealedKey, ...) when no key was typed, and does so before the check for key\_required.

**Suggestion:** If no key was typed, compare with a longer part of the stored key: 24 characters instead of 12, for example refuseMisplaced(..., input.key ? PART : 24). A long key that was cut off in the 40-character name is still recognised. Tried in my copy: the attack then gets nothing from 12 or 8 known characters, and test/secrets.test.ts still passes (15 of 15). A limit that only counts key\_misplaced would not be enough, because wrong guesses get a different answer.

**Second opinion (confirmed):** Confirmed, and new in this round: before it, a guess had to contain the whole key (see changes.diff). It breaks rule 3 in section 2 of the security concept ("Keys gehen hinein, aber nie wieder heraus"). There is no limit, no log line and no event. It is not high, because the attacker needs a stolen session plus several adjacent characters of the key. One correction: without any known character the attack is unlikely, but not ruled out. The address need not be valid, so 200 raw characters plus the name test 209 places per request. At the measured speed that is about a 3 % chance for a full week under constant load (calculated).

**How it was checked:** Own script &lt;workspace&gt;/runde4-keys/scratch/verify/v1b-oracle.ts, over HTTP against the real program. From 12 known characters at five different positions it got the whole 32-character key each time, in 98 to 104 requests and about 0.1 s. Log lines about it: 0. Events: only connection\_created, login\_ok, setup\_done. Wrong guesses: 3292 per second (v1-oracle.ts).

**Suggestion of the second opinion:** Compare 32 characters of the stored key instead of 24, for example refuseMisplaced(..., input.key ? PART : 32). With 24, someone who knows the first 20 characters still got the whole key in 1581 requests (scratch/verify/v1d-known20.ts). With 32, a usual key must be typed completely, as before this round, so nothing can be found out piece by piece. Keys of 16 to 128 characters pasted into the name are still recognised (v1c-long.ts), because the 40 characters of that field contain 32. test/secrets.test.ts passes with it, 15 of 15.

</details>

<details>
<summary><b>2.</b> A second start on the same port is not refused: the page of the demo is then the real program</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/web/server.ts:351

**What happens:** Retrievarr is running and the user also starts "bun run demo". Both use port 7387 by default. The demo starts without an error, names its address and says that everything there is invented and deleted at the end. On Windows, however, the browser at this address reaches the program that was started first, so with a valid session the user deletes or changes real connections in the belief that this is the demo. Two starts with the same folders also run side by side: two workers read the apps and share one database, and the setup code shown by the first start silently stops working. On Linux the same option sets SO\_REUSEPORT, so connections would be spread over both programs (by reading only). Expected: the second start ends with "port in use".

**Evidence:** confirmed\_by\_experiment

scratch/demo-real.ts: "exit codes: real null demo null", the demo prints "Demo: http://127.0.0.1:33971", "the browser at the address of the demo sees: \[\"My real Radarr\"\]", setup with the code of the demo: login\_required. scratch/twice.ts with the same folders: both print "web started ... port=34733", setup with the code of the first start: wrong\_credentials, with the code of the second: ok. Cause: scratch/ports.ts gives EADDRINUSE by default but "second listens" with development:false. In the source of Bun 1.4.5, ServerConfig.rs has: args.reuse\_port = args.development == DevelopmentOption::Production.

**Suggestion:** Add reusePort: false to Bun.serve in startWeb. Tried in my copy: the second start then ends with exit code 1 and "Failed to start server. Is port 38562 in use?", and the first one keeps running.

**Second opinion (confirmed):** Confirmed. In Bun 1.4.5, development: false switches port sharing on, so the second start is not refused. The line is older than this round, but it works against the new demo text ("Everything here is invented and deleted at the end"). Medium fits: no key leaks by itself, but the user acts on the wrong program without any warning. It also happens the other way round: with the demo started first, a key entered at this address landed in the demo. And a second start with a changed setting (RETRIEVARR\_PUBLIC\_URL) has no effect while the old program still runs. The statement about Linux rests on the source only.

**How it was checked:** scratch/verify/v2-ports.ts: only development: false or reusePort: true lets a second process listen, otherwise EADDRINUSE. v2-real.ts with the real program: both keep running, the address of the demo shows "My real Radarr", deleting there removes the real connection, and the setup code of the first start stops working after a second start with the same folders. v2-reverse.ts for the other order and the changed setting. Public source of Bun 1.4.5: ServerConfig.rs and bsd.c. With reusePort: false in a copy, the second start ends with code 1 and "Is port ... in use?", the first keeps running with its setup code, 12 of 12 quick restarts got the port (v2-restart.ts), and the start, secrets, robust and races tests pass.

</details>

<details>
<summary><b>3.</b> Since the change to journal_mode DELETE, any short reader makes changes to connections fail at once</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/worker/store.ts:24

**What happens:** A backup tool or a database viewer reads worker.db for a moment while the user deletes a connection or replaces a key. With the write-ahead log, readers did not block writers. Now the change fails immediately, the page reports that the worker does not answer, and the connection or the old key is still stored. WebStore has a waiting time of 3 seconds, WorkerStore has none. Expected: wait briefly, then delete.

**Evidence:** confirmed\_by\_experiment

scratch/busy.ts, with another process reading for 400 ms: "delete while someone reads: 503 {\"error\":\"worker\_gone\"} 4 ms", log "command\_crashed error=SQLiteError: database is locked", "still there: 1", second attempt 200. scratch/wal.ts: WAL -&gt; deleted after 1 ms; DELETE -&gt; database is locked after 1 ms; DELETE with busy\_timeout 3000 -&gt; deleted after 432 ms.

**Suggestion:** Add this.#db.run('PRAGMA busy\_timeout = 3000') to the constructor of WorkerStore, before the journal\_mode line, as WebStore already sets one.

**Second opinion (confirmed):** Confirmed, and brought in by this round: with WAL the same change works, with DELETE it fails at once with "database is locked", and the connection or the old key stays stored. Low is right, because a second attempt works and the moment is short. "Any short reader" is too broad: only programs that read the file through SQLite get in the way. An ordinary program that holds the file open, as a file copy does, does not block anything. A real SQLite backup or viewer needed only about 11 ms or 1 ms for this small file.

**How it was checked:** scratch/verify/v3-busy.ts with the real program and another process reading for 100, 400 and 2000 ms: delete -&gt; 503 worker\_gone after 3 to 4 ms each time, still stored. Replacing the key and saving the settings fail in the same way. The same script with WAL: 200 after 4 to 10 ms. With busy\_timeout = 3000 before the journal\_mode line: 200 after 119, 452 and 2107 ms. v3b-copy.ts: with a plain open file handle, delete -&gt; 200. The start, secrets, robust and races tests pass with the fix.

</details>

<details>
<summary><b>4.</b> On Linux, nohup does not keep the program running, and closing the terminal skips the orderly end</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/start.ts:69

**What happens:** SIGHUP is deliberately not handled outside of Windows because "nohup has to keep working". But Bun resets every signal to its default in each child process. If someone runs "nohup bun src/start.ts &amp;" over SSH and the connection drops, the shell sends SIGHUP to the whole process group. start.ts ignores it, worker and web die from it, and onExit then ends the program with code 1. With "nohup bun run start", start.ts itself is such a child as well. Without nohup, closing the terminal ends all three at once without the clean-up, so a folder retrievarr-XXXXXX with the socket stays in /tmp each time (no secrets in it). So the exception gains nothing and costs the orderly end.

**Evidence:** plausible\_from\_reading

Bun 1.4.5, src/jsc/bindings/bun-spawn.cpp, startChild: "// Reset signals ... sa.sa\_handler = SIG\_DFL; for (int i = 0; i &lt; NSIG; i++) { ... sigaction(i, &amp;sa, 0); }" (only SIGSYS is left out). c-bindings.cpp: Bun\_\_registerSignalsForForwarding, used by "bun run", includes SIGHUP and passes it on to the child. src/shared/boot.ts handles only SIGINT and SIGTERM. Not run on Linux.

**Suggestion:** Handle SIGHUP on every platform like SIGTERM, drop the sentence about nohup, and name a service (systemd) in the README for running it permanently.

**Second opinion (confirmed):** According to the source, the assumption in the comment of start.ts is wrong: on Linux, Bun sets every signal back to its default in each child. nohup therefore protects start.ts, but not worker and web, and their end makes start.ts end too. One restriction: this happens when the window is closed or the connection drops. After an ordinary "exit", bash does not send this signal by default, and then the program keeps running, so the title says more than is true. Low, because the program only stops and leaves a folder without secrets, and Linux is documented as not tried out yet.

**How it was checked:** By reading only: no Linux is available here (no WSL distribution installed). Read src/start.ts lines 57 to 69 and src/shared/boot.ts, which handles only SIGINT and SIGTERM. In the public source of Bun 1.4.5, posix\_spawn.rs uses posix\_spawn\_bun on Linux, and startChild in bun-spawn.cpp sets SIG\_DFL for every signal except SIGSYS. c-bindings.cpp shows no special handling of SIGHUP for a directly started script. The behaviour of bash comes from search results on its manual.

</details>

<details>
<summary><b>5.</b> On Linux, worker and web keep running when start.ts is killed hard</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/start.ts:57

**What happens:** The memory guard of Linux or "kill -9" ends start.ts. On Windows both children end with it. On Linux nothing tells them, so the page stays reachable and the worker keeps reading the apps although the program seems to be stopped. Because of the shared port (see the finding on src/web/server.ts), the next start is not refused either, and two programs then answer on one port with one database. Under systemd this does not happen, because it ends the whole group.

**Evidence:** plausible\_from\_reading

Windows, measured with scratch/kill.ts: "parent: ... children alive 0/2, page: no answer". For Linux, Bun 1.4.5 has "linux\_pdeathsig: None" as the default in src/spawn\_sys/spawn\_process.rs, and docs/runtime/bunfig.mdx describes noOrphans as an option that has to be switched on ("exits as soon as that parent goes away, even if the parent was force-killed"). start.ts does not set it. Not run on Linux.

**Suggestion:** Pass BUN\_FEATURE\_FLAG\_NO\_ORPHANS: '1' in the environment of the two children in launch(). Not for start.ts itself, because its own parent is the shell. I have not tried this.

**Second opinion (confirmed):** Correct according to the source: on Linux, Bun gives children a signal for the death of their parent only in the no-orphans mode, and that is off by default. It is low at most. It needs a hard end of exactly start.ts, the page still demands the login, and version 0.1 only reads. Once the port is no longer shared (second finding), the next start is refused, so the leftover gets noticed. It does not come from this round, and Linux is documented as not tried out yet.

**How it was checked:** Windows, scratch/verify/v5-kill.ts: after the hard end of start.ts, 0 of 2 children are alive and the page does not answer. Linux only from the public source of Bun 1.4.5: spawn\_process.rs (linux\_pdeathsig None becomes 0 unless the no-orphans mode is on), lib.rs, and ParentDeathWatchdog.rs, where BUN\_FEATURE\_FLAG\_NO\_ORPHANS switches on PR\_SET\_PDEATHSIG. With the proposed switch for the two children in a copy, the program works as before on Windows (connection made, check done). Its effect on Linux is untested.

</details>

<details>
<summary><b>6.</b> The demo takes a demo that has been running for more than a day for a leftover</summary>

**Place:** &lt;workspace&gt;/runde4-keys/dev/demo.ts:20

**What happens:** A demo has been open since yesterday and someone starts another one. The age is judged by the time stamp of the outer folder, which never changes after the start, so the new demo tries to delete the folder of the running one. On Linux this works although the files are open: the running demo loses account and connections and can no longer save anything. On Windows the open database prevents it, but the start waits about 4 seconds without a word. The same wait applies on a shared /tmp for every old demo folder of another user, at every start, because it can never be deleted.

**Evidence:** plausible\_from\_reading

Windows, scratch/demo-old.ts with the folder of a running demo set back by 25 hours: "second demo ... after 4365 ms", folder still complete. scratch/rm.ts: with one locked file removeFolder returns false after 4043 ms and had already deleted the secret folder next to it. So the deletion is really attempted, and only the file lock of Windows stops it. The loss on Linux follows from deleting open files being allowed there.

**Suggestion:** Let a running demo renew the time stamp of its folder, for example setInterval(() =&gt; utimesSync(folder, new Date(), new Date()), 3\_600\_000).unref(). Skip folders of other users (compare uid) and try leftovers only once instead of 40 times.

**Second opinion (confirmed):** The check is wrong as described and new in this round, but the harm is close to nothing. On Windows nothing is lost, the second demo only waits about 4 seconds without a word. The loss described for Linux is overstated as far as I can judge without a test: a running program keeps its open files, so account and connections stay usable until it ends, and only new changes to connections or settings could not be saved any more. All of it is invented data that is deleted at the end anyway.

**How it was checked:** scratch/verify/v6-demo.ts, in a private temporary folder, with the folder of a running demo set back by 25 hours: the first output of the second demo came after 4169 ms, the folder of the first was still complete, its session still worked and the third app could still be connected. The time stamp of the folder did not change while the demo was used. Linux not tested.

**Suggestion of the second opinion:** Smaller: try leftovers only once (rmSync in try/catch instead of removeFolder) and let a running demo renew the time stamp of its folder every hour. Comparing the user is then unnecessary, because a folder that cannot be deleted costs no waiting time. Tried in a copy: the second demo then gives its first output after 140 ms instead of 4169 ms. That a renewed time stamp counts for the check is tested as well (v6-stamp.ts), but not over real hours.

</details>

<details>
<summary><b>7.</b> The secret can silently end up somewhere else than written: "~/..." becomes a folder in the project</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/shared/config.ts:104

**What happens:** Someone sets RETRIEVARR\_SECRET\_FILE=\~/.keys/master.key in a place where no shell replaces the tilde: a systemd unit, a compose file, cmd or PowerShell. resolve() turns that into &lt;project&gt;/\~/.keys/master.key. Because a place was "chosen", the new check for the project folder does not apply, and the secret lies next to the default data folder without any message. That is what the check is meant to prevent, and the security concept says it only happens if someone explicitly wants it. Similar on Windows: names of variables have no upper or lower case there, but retrievarr\_secret\_file=... is ignored without a word and the default place is used.

**Evidence:** confirmed\_by\_experiment

scratch/startcases.ts with src/start.ts: "secret with a tilde: exit code none, it runs ... in the project: .keys .keys\\master.key". "names in lower case: The secret would lie in the project folder, &lt;d&gt;\\profile\\.retrievarr\\master.key": the path given in lower case was not used, and only my redirected test profile inside the project triggered the message. "a typo in lower case" (retrievarr\_hots) starts normally.

**Suggestion:** Refuse a RETRIEVARR\_SECRET\_FILE that is not an absolute path (isAbsolute), best for RETRIEVARR\_DATA as well. In refuseUnknown, check name.toUpperCase().startsWith('RETRIEVARR\_') so that other spellings stop the start.

**Second opinion (confirmed):** Confirmed, also from PowerShell. "\~/.keys/master.key" became &lt;project&gt;/\~/.keys/master.key, and with the default data folder it lies in the same project folder as data/worker/worker.db, without any message. This gets around the check added in this round and contradicts section 6 of the security concept ("Im Projektordner liegt es nur, wenn jemand das ausdrücklich einstellt"). The same happens with %USERPROFILE%\... and with a bare file name. Setting names in lower case are ignored without a word, which is less serious, because the strict defaults then apply. Low, because it needs a path that nobody expanded, and it does harm only if the project folder is copied.

**How it was checked:** scratch/verify/v7-paths.ts with v7.ps1 starts the program from PowerShell with a private user profile, seven cases: tilde with own and with default data folder, %USERPROFILE%, bare file name, and three names in lower or mixed case. All seven started without a message about it. With isAbsolute for RETRIEVARR\_SECRET\_FILE and the comparison in upper case in a copy, all seven stop with a clear message, and test/start.test.ts and test/secrets.test.ts pass.

</details>

<details>
<summary><b>8.</b> HTTPS with an own certificate is impossible, although the README recommends HTTPS at the app</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/start.ts:11

**What happens:** A user follows the README ("Abhilfe schafft HTTPS an der App selbst") and gives Radarr a certificate of their own, the usual case in a home network. Retrievarr now always demands a valid certificate, which is right, but there is no way to trust an own authority: start.ts does not pass on NODE\_EXTRA\_CA\_CERTS, the usual variable for that, and says nothing about it. The page only reports "No connection". The user goes back to http://, and the key travels readably through the network at every check.

**Evidence:** confirmed\_by\_experiment

scratch/ownca.ts with a self-signed certificate and NODE\_EXTRA\_CA\_CERTS set: src/worker/main.ts started directly -&gt; "requests that got through: 2"; src/start.ts -&gt; "requests that got through: 0 ... scan\_failed error=unreachable". SYSTEM in line 11 does not contain the variable.

**Suggestion:** Add NODE\_EXTRA\_CA\_CERTS to the variables for the worker only, and add one sentence to the README on how to use an own certificate. The check itself stays strict.

**Second opinion (confirmed):** Confirmed with an own authority and a server certificate signed by it, the realistic case at home. With "bun run start", none of the usual variables reaches the worker, so such an app can only be connected over http://, and the key then travels readably. When a connection is created, the page gives no hint about the certificate. Only the error text of a stored connection mentions it. It is a gap and not a security hole: the strict check itself is right, and the missing variable is older than this round.

**How it was checked:** scratch/verify/v8-ca.ts with the real program and a fake Radarr behind HTTPS. Nothing set, NODE\_EXTRA\_CA\_CERTS, SSL\_CERT\_FILE and NODE\_USE\_SYSTEM\_CA: each time 409 no\_contact and 0 requests that got through. With NODE\_EXTRA\_CA\_CERTS passed on to the worker only, in a copy: 200, 5 requests, check done. test/start.test.ts passes with it. Texts checked in src/web/public/shared.js and words.js.

</details>

<details>
<summary><b>9.</b> A secret file that consists only of zero bytes is accepted</summary>

**Place:** &lt;workspace&gt;/runde4-keys/src/worker/vault.ts:16

**What happens:** The power fails shortly after the very first start. The new secret file was never forced onto the disk, and some file systems then show a file of the right size that is full of zero bytes. trim() does not remove those, so the length check passes. The next start takes 65 zero bytes as the secret. The stored keys no longer open, the user enters them again as told, and from then on they are encrypted with a value that anyone can guess. A copied data folder alone is then enough to read them. Expected: refuse the start as with an empty file. This is rare, but nobody would notice it.

**Evidence:** confirmed\_by\_experiment

scratch/zeros.ts: file from Vault.open overwritten with zero bytes of the same length, then opened again: "accepted 65 zero bytes as secret; someone with the database alone opens the key with the known value: 0123456789abcdef-invented". An empty file and one with 31 characters are refused. I did not reproduce the power failure itself.

**Suggestion:** Create the file with writeFileSync(..., { flag: 'wx', mode: 0o600, flush: true }) and refuse a secret that contains control characters (/\p{Cc}/u) in the constructor of Vault.

**Second opinion (confirmed):** Confirmed with the real program: it starts with 65 zero bytes as the secret and reports the stored key as unreadable. Once the key is entered again, the database alone is enough to open it. This breaks the promise that a copy of the data folder is worthless without the secret. It is rare, because it takes a power failure within moments of the very first start. I did not reproduce the power failure either, only its result.

**How it was checked:** scratch/verify/v9-zeros.ts: account and connection made, file overwritten with zero bytes of the same length, program started again, state key\_unreadable, key entered again, then the sealed key opened with nothing but worker.db and the known value: equal to the real key. v9-flush.ts: Bun honours flush: true (about 2 ms per file instead of 0.6 ms, the same as fsync by hand).

**Suggestion of the second opinion:** Refuse only zero bytes, for example secret.includes('\0') in the constructor of Vault, and keep flush: true. The proposed check for all control characters also refuses a secret with two lines, as "openssl rand -base64 64" makes it, and such a file is accepted today (scratch/verify/v9-lines.ts). With the narrower check, the program ends with code 1 on the zero-byte file, the two-line secret still works, and test/secrets.test.ts passes, 15 of 15.

</details>

## Access to the apps

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A hostile Sonarr can fill several gigabytes of worker memory: raw episodes with all their languages stay in memory until each list ends, and the 200,000 cap is not counted across parallel lists | medium | confirmed |
| 2 | Sorting 'open items' still blocks the worker for 5 to 9 seconds and takes about 780 MB more per request, because NFKD makes a title up to 18 times longer | low | confirmed |
| 3 | 'Als Nächstes' mixes two different plans without a notice if the settings change between two parts of the list | low | confirmed |
| 4 | The count of audio tracks counts words instead of tracks, so a track tagged with two languages hides one without a language and German is reported as missing | low | confirmed |
| 5 | An audio code that the list does not know counts as proof that the stored language is missing | low | confirmed |
| 6 | The hint states as a fact that a stored language has no track and advises changing it, although the track may only be labelled wrongly | low | confirmed |

<details>
<summary><b>1.</b> A hostile Sonarr can fill several gigabytes of worker memory: raw episodes with all their languages stay in memory until each list ends, and the 200,000 cap is not counted across parallel lists</summary>

**Place:** src/worker/library.ts:259

**What happens:** A taken-over Sonarr (or whoever impersonates it on a plain http:// address) answers /episode with 200,000 monitored episodes, each with 100 entries {"name":""} in `languages`. For Radarr, every file goes through toFile() as soon as it is read. For Sonarr, monitored() first collects the complete raw items, including `languages` and `audioLanguages`, and toFile() runs only after the whole list has arrived. So 'decides while reading' does not hold there. Four lists are read at once and `total` is only added after a list is finished, so each list may reach 200,000 raw episodes by itself. LONG.bytes was raised from 100 to 400 MB in this round, which now lets a full list of this kind (283 MB) through. Before, about 70,000 such episodes fitted into one list (calculated, not measured). On a small home server the worker may run out of memory, and after a restart scanner.start() checks the same app again at once. The accepted limit in SICHERHEITSKONZEPT.md line 147 ('etwa ein halbes Gigabyte ... Mehr verhindert die Obergrenze von 200.000 Einträgen je App') and the comment on LONG in arr.ts ('this needs no memory') are therefore wrong. Expected: the raw parts are dropped item by item and the cap covers all lists together.

**Evidence:** confirmed\_by\_experiment

scratch/raw-server.ts and raw-measure.ts, with the server in its own process and the real loadLibrary.
- 1 list x 200,000 episodes: '283 MB in total', 'live heap while all lists are open (after a full GC): 1521 MB, rss 2018 MB', peakRssMB 2309, finished in 11.3 s.
- It grows evenly: 25,000 episodes = 192 MB live, 4 x 12,500 = 382 MB live.
- 4 x 100,000 episodes (3 languages each): 'all 4 lists sent', so 400,000 raw entries were in memory together before 'ArrError: too\_large'.
- Four full lists of the first kind would be about 6 GB. That is extrapolated; I did not run it, to spare the computer.
- Other hostile data (200,000 episodes with texts of full length, scratch/hostile.ts): peak 2230 MB, 719 MB afterwards.

**Suggestion:** In episodes(), call readList directly and build the finished entry (with toFile) inside the callback, as movies() does for its files. Count there with `if (++total > MAX_ITEMS) throw new ArrError('too_large')`. Tried in scratch/fixed: the same 283 MB list peaks at 155 MB with 43 MB live, 4 x 100,000 stops with a peak of 147 MB, and the library, plan and robust tests still pass. The memory test in robust.test.ts only covers Radarr and only looks after the check, so add a Sonarr case that measures while the list is open.

**Second opinion (confirmed):** Holds. In episodes(), monitored() keeps the complete raw items, including all languages and audio texts, until the list has ended. Only then does toFile() run. Radarr's files go through toFile() one by one, so the repair of this round is half done for Sonarr. The total is added only after each list, so four parallel lists may each hold up to 200,000 entries.

This contradicts three written statements: SICHERHEITSKONZEPT.md line 134 (such lists do not fill the memory), line 147 (about half a gigabyte) and the comment in arr.ts line 50 ('this needs no memory'). Raising the limit from 100 to 400 MB made it worse.

Only a taken-over or impersonated Sonarr can do this, and no key is exposed, so it is not higher than medium.

**How it was checked:** I ran my own hostile Sonarr against the real worker process (src/worker/main.ts) and read its memory from Windows.
- One list of 200,000 episodes with 100 empty languages each (285 MB) is accepted. Peak 2,489 MB, with the patched copy 228 MB.
- Four lists of 190,000 episodes with 20 languages each: all 760,000 raw entries arrived before 'too\_large'. Peak 2,184 MB, against 869 MB for one full list of this kind.
- With a memory limit of 2 GB, the worker process crashes after 13 s with 'MemoryExhaustion', and again 12 s after a restart. The patched copy finishes both times. According to start.ts line 62, the whole program ends with the worker.
- Additional effect: one list of 110,000 episodes with the longest texts held up an overview request for 8.3 s (patched: 0.1 s).
I did not run four full lists with 100 languages. Several times 2.5 GB is a projection.

**Suggestion of the second opinion:** The proposed code change is right; the library, plan and robust tests pass with it. Line 147 of SICHERHEITSKONZEPT.md also needs a correction. Even with the fix, 200,000 entries with the longest texts briefly need 1.2 to 1.3 GB and keep about 0.7 to 1 GB afterwards (measured: Sonarr patched 1,243 MB, Radarr with today's code 1,311 MB), not half a gigabyte.

</details>

<details>
<summary><b>2.</b> Sorting 'open items' still blocks the worker for 5 to 9 seconds and takes about 780 MB more per request, because NFKD makes a title up to 18 times longer</summary>

**Place:** src/worker/handlers.ts:184

**What happens:** A hostile Radarr or Sonarr sends 200,000 titles made of the character U+FDFA. nameToSort cuts to 60 characters first and normalizes afterwards, and NFKD turns each of these characters into 18. Every name then has 1,080 characters, and all 200,000 are kept at once for the sort. This happens again each time the page 'Offen' is opened, a filter is changed or more rows are loaded. Meanwhile the worker answers nothing, also not for other connections. On a home server several times slower than this computer, one request could pass the 20 seconds after which the web process gives up (not measured there). nameToSort was added in this round to prevent exactly such slow sorting. The existing test uses 10,000 titles with accents only and does not notice this.

**Evidence:** confirmed\_by\_experiment

scratch/names.ts with 200,000 titles: 'ligature ms per request \[5673, 5806, 5249\] rss before 281 MB, peak 1059 MB, library heap 153 MB; one name has 1080 characters'. The control with long plain titles of the same length: 1267 to 1422 ms, peak 246 MB. While other checks were running (scratch/slow.ts), the same command took 6931 and 8644 ms.

**Suggestion:** Use normalize('NFD') instead of 'NFKD'. Accents are still separated and removed, but ligatures no longer grow. Measured in scratch/fixed: 1578 to 1645 ms and a peak of 355 MB. Add U+FDFA to the test with slow titles.

**Second opinion (confirmed):** Holds. NFKD runs after the cut to 60 characters, so U+FDFA grows each name to 1,080 characters, and all 200,000 names are kept for the sort. The whole worker waits meanwhile, and the extra memory goes beyond the documented half gigabyte. On a slow server it also breaks the promise in SICHERHEITSKONZEPT.md line 134 that no page becomes unusable. It needs a hostile app and someone who opens the page 'Offen', so low is right.

**How it was checked:** Real worker process with a hostile Radarr and 200,000 titles.
- Today's code: 4.5 to 6.1 s per request. Another command (settings.get) waits just as long. Memory rises from 218 to 1,132 MB.
- Plain letters of the same length: 0.9 s and 518 MB.
- Patched copy: 1.2 to 1.7 s and 528 MB.
- With the worker limited to a quarter of one core, the real client of the web process gave up after 20 s ('the worker does not answer'). The patched copy answered after 5.8 s.

**Suggestion of the second opinion:** NFD is fine: checked over all of Unicode, the longest possible name is then 180 characters. Only the suggested test would not notice the error. 10,000 titles of U+FDFA take 191 ms with today's code, and the limit there is 1,000 ms. Use 200,000 titles (3.6 s now, 0.7 s with NFD) or check the length of the name.

</details>

<details>
<summary><b>3.</b> 'Als Nächstes' mixes two different plans without a notice if the settings change between two parts of the list</summary>

**Place:** src/web/public/app.js:212

**What happens:** The plan is open on the PC. On the phone or in a second tab the user changes the shares or the searches per day. Back on the PC, 'Weitere anzeigen' loads page 2 of the new plan and puts it behind page 1 of the old one. The new check for matching pages only compares `checkedAt`, but the plan also depends on the settings (planOf in handlers.ts, returned at line 131). Searches are then missing or appear twice, the day headings jump, and the summary above still shows the old numbers. Expected: the list starts again, as it does after a new check.

**Evidence:** confirmed\_by\_experiment

scratch/plan-pages.test.ts runs the real page against the real program with the demo library and changes shares and perDay between the two parts: 'same checkedAt true total 132 106 days 3 6', 'shown 100 twice 2 notice false', 'headings Tag 1 \| Tag 3 \| Tag 4 \| Tag 5 \| lead: 132 Suchen wären geplant. Bei höchstens 50 am Tag dauert ein Durchgang 3 Tage.' Of the first 100 searches of the new plan, 22 are not in the shown list.

**Suggestion:** Let the mark of an answer also change with the settings, for example by remembering the time of settings.set and returning the later of the two times for `plan`. The notice should then say that the list has changed, not that there was a new check.

**Second opinion (confirmed):** Holds. pager() compares only checkedAt, but planOf() also builds the plan from the settings. A test in page.test.ts is even named 'the next part of a list always fits behind the ones before', and that is not true here. Only the display of a dry run is affected, and opening the page again repairs it, so low is right.

**How it was checked:** I ran the real page against the real program with the demo library and changed one setting past the page between the two parts.
- Only the share of missing items from 3 to 1: 9 searches appear twice, 9 of the first 100 searches of the new plan are not shown, no notice.
- Only the searches per day from 50 to 20: the headings read 'Tag 1 \| Tag 3 \| Tag 4 \| Tag 5' below a line that still says 50 a day.
- Control without a change: 100 rows, nothing twice, nothing missing.

</details>

<details>
<summary><b>4.</b> The count of audio tracks counts words instead of tracks, so a track tagged with two languages hides one without a language and German is reported as missing</summary>

**Place:** src/worker/languages.ts:73

**What happens:** A recording in a .ts file has one track tagged with two languages and a second track without any tag, which is the German one. ffprobe writes several languages of one MPEG-TS track with commas, for example 'eng,fre'. The app reports audioLanguages 'eng,fre' and audioStreamCount 2. audioCodes splits at every character that is not a letter, finds two words for two tracks and does not add 'und'. The hint then claims that the stored language German has no audio track, although one track is unknown. Expected: 'cannot be judged', as for 'eng' with 2 tracks. This needs a rare file, but it produces the wrong statement that the new counting is meant to prevent.

**Evidence:** confirmed\_by\_experiment

scratch/tag.ts, from the answer of the fake Radarr to findHints: 'control: eng + track without tag (2 tracks)  null no hint', but 'ts: "eng,fre" + track without tag (2 tracks)  \["German"\] HINT {... "unheard":\["German"\],"audio":"eng, fre"}'. The form 'eng,fre/' gives the same wrong hint. The comma form is in the public ffmpeg source, libavformat/mpegts.c, case ISO\_639\_LANGUAGE\_DESCRIPTOR (language\[i + 3\] = ','). Both apps join the tracks with '/' (MediaInfoResource.cs). I had no real file of this kind.

**Suggestion:** Count the parts between '/' that contain a letter and compare that number with `tracks`, for example `text.split('/').filter((tag) => /[a-z]/i.test(tag)).length < tracks`. Keep splitting into codes as it is.

**Second opinion (confirmed):** Holds, but it is the least important of the six. audioCodes() compares the number of codes with the number of tracks, so 'eng,fre' counts as two tracks. The comment on storedButNotHeard() promises that nothing is claimed when a track has no language.

It needs a track tagged with two languages next to an untagged one. It also needs Sonarr 4 or an older Radarr: the current Radarr reports an untagged track as 'und' itself, and then no hint appears. I know of no real file like this.

**How it was checked:** Whole program with fake Radarr and Sonarr, text read from the hints page.
- 'eng' with 2 tracks: no hint.
- 'eng,fre' with 2 tracks: hint that German is stored without a track.
- 'eng,fre/und' with 2 tracks: no hint.
Public sources read: ffmpeg mpegts.c joins several languages of one track with commas. VideoFileInfoReader.cs in Sonarr main leaves out untagged tracks but counts them in AudioStreamCount. The same file in Radarr master writes 'und'. I tried the proposed counting in a copy: all 16 of my cases came out right, and the library and plan tests pass.

</details>

<details>
<summary><b>5.</b> An audio code that the list does not know counts as proof that the stored language is missing</summary>

**Place:** src/worker/languages.ts:82

**What happens:** Every three-letter code outside the list is treated as some other, known language.
(1) Croatian and Serbian had the official codes 'scr' and 'scc' until 2008. For an old file with such a track, Retrievarr says that Croatian or Serbian has no audio track, although it does.
(2) The codes qaa to qtz are reserved for private use and say nothing about the language, but only 'qaa' is treated as unclear. A file with 'eng/qad' and the stored language German is reported as having no German track.
(3) Azerbaijani and Uzbek, which the current development version of Sonarr 5 has, are missing from the list. A wrong entry of these two is never noticed.
Expected: no claim where the code is unknown or has no fixed meaning.

**Evidence:** confirmed\_by\_experiment

scratch/tag.ts: 'old code scr ... \["Croatian"\] HINT', 'old code scc ... \["Serbian"\] HINT', 'private code qad next to eng \["German"\] HINT', but 'private code qaa next to eng null no hint'. scratch/langs.ts: 'NOT NOTICED Azerbaijani without track \[\]', 'NOT NOTICED Uzbek without track \[\]'. The Library of Congress lists 'hrv \[-scr\]' as deprecated since 2008-06-28 and reserves qaa to qtz for local use. I had no real file with these codes.

**Suggestion:** Add 'scr' to Croatian and 'scc' to Serbian, add Azerbaijani \['aze'\] and Uzbek \['uzb'\], and treat every code that matches /^q\[a-t\]\[a-z\]$/ as unclear instead of only 'qaa'.

**Second opinion (confirmed):** Holds, and part 1 is more common than described. According to its source, HandBrake 1.9.2 still writes the old code 'scc' for a Serbian track in an .mkv, and Sonarr's own table does not translate that code. For such a file, Retrievarr says that Serbian has no track, although it does. 'scr' for Croatian is limited to older files.

The other two parts weigh little. A private code such as 'qad' as the only track in the stored language is a theoretical case. Azerbaijani and Uzbek exist only in the development version of Sonarr, and there a mismatch is merely overlooked, nothing false is claimed.

**How it was checked:** Whole program with fake Radarr and Sonarr, text read from the hints page.
- Stored Serbian with 'scc', stored Croatian with 'scr', stored German with 'eng/qad': false hint each time.
- Croatian with 'hrv', German with 'eng/qaa': no hint.
Public sources read: lang.c and muxavformat.c of HandBrake 1.9.2, the code table in Sonarr main, the language lists of Sonarr main and develop and of Radarr master, and the change list of the Library of Congress (scc and scr replaced on 2008-06-28). I had no real file.

**Suggestion of the second opinion:** Adding single codes leaves the cause in place. Smaller and complete: claim something only if every audio code is in the list. Build KNOWN from all codes in CODES and return null if audio.some((code) =&gt; !KNOWN.has(code)). This replaces UNCLEAR and the check for three letters. Also add 'scr' to Croatian and 'scc' to Serbian. Tried in a copy: the library and plan tests pass. The price is that a file with a track in a language missing from the list, for example Armenian, then counts as 'cannot be judged'.

</details>

<details>
<summary><b>6.</b> The hint states as a fact that a stored language has no track and advises changing it, although the track may only be labelled wrongly</summary>

**Place:** src/web/public/words.js:214

**What happens:** In a Matroska file, a missing language entry means English by definition, and ffprobe reports it as 'eng'. A German .mkv whose audio track has no language entry therefore arrives as 'eng' with one track, not as 'und'. Retrievarr says that German is stored but has no audio track, and advises: 'den Titel öffnen und die Sprache der Datei berichtigen'. Someone who follows this sets a German file to English. With a profile that demands German, the file then counts as violating the profile, and a later version would search for a replacement. The program cannot detect this, but the text could say so. This wording is older than the current changes; I report it because a wrong statement about German audio was named as the worst case.

**Evidence:** plausible\_from\_reading

scratch/tag.ts: 'mkv track without language element -&gt; eng \["German"\] HINT {... "unheard":\["German"\],"audio":"eng"}'. Public ffmpeg source, libavformat/matroskadec.c line 673: MATROSKA\_ID\_TRACKLANGUAGE has the default { .s = "eng" }. The apps pass on the language that ffprobe reports (VideoFileInfoReader.cs). I did not test a real file and cannot say how common this is.

**Suggestion:** Only change the text, for example: 'Höre kurz hinein, denn Tonspuren können falsch beschriftet sein. Stimmt die Tonspur, dann in Radarr den Titel öffnen und die Sprache der Datei berichtigen.' And the same in English.

**Second opinion (confirmed):** Holds. The program only knows the labels of the tracks, but the text says as a fact that there is no such track and that the app rates the file wrongly. If a German film is labelled 'eng', following the advice turns a correct entry into a wrong one. The file then violates a profile that demands German, and the app may replace it. German audio is the main purpose for this user.

The way through a missing Matroska entry is rarer than the finding suggests, because mkvmerge and ffmpeg write 'und' when they know no language. Wrongly labelled tracks are a known problem, though. The wording is older than this round and only text has to change, so low is right.

**How it was checked:** Hints page of the whole program with German stored and one track 'eng': 'Bei 1 Datei ist eine Sprache eingetragen, zu der es keine Tonspur gibt. Radarr bewertet sie dadurch falsch. In Radarr: den Titel öffnen und die Sprache der Datei berichtigen.'
Public sources read: matroskadec.c of ffmpeg reads a missing language element as 'eng' and passes 'und' on as no language. matroskaenc.c and the mkvmerge manual use 'und' if no language is known. Forum threads about Plex describe wrongly labelled tracks. No real file was tested, and I found no ffprobe on this computer.

**Suggestion of the second opinion:** The proposal changes only the second sentence, so the first one would still claim the same. Change both.
Text: 'Bei … ist eine Sprache eingetragen, mit der keine Tonspur beschriftet ist. Stimmt die Beschriftung, bewertet Radarr sie falsch.'
Advice: 'Höre zuerst hinein, denn Tonspuren können falsch beschriftet sein. Fehlt die Sprache wirklich, in Radarr den Titel öffnen und die Sprache der Datei berichtigen.'
The same in English.

</details>

## Documents

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | README recommends HTTPS at the app as the remedy, but not that self-signed and own-CA certificates are refused | medium | confirmed |
| 2 | Without HTTPS the whole login can be stolen with any click, not only the password while typing | medium | confirmed as **low** |
| 3 | "Wovor wir nicht schützen können" names only root on the Docker host, but in 0.1 any program of the same user can read the keys | medium | confirmed as **low** |
| 4 | Memory limit is stated far too low: "etwa ein halbes Gigabyte" was 1.8 GB at the peak, and 3.7 GB during the second check | medium | confirmed as **low** |
| 5 | Event list says older entries are in the log, but there is no log file and after a restart they are nowhere to be seen | low | confirmed |
| 6 | README does not say that Retrievarr contacts the apps on its own at every start and every six hours | low | confirmed |
| 7 | Limits in the README leave out that Linux was never tried, and read as if only Windows were the weak case | low | confirmed |
| 8 | "Alles, was überwacht ist und noch nicht dem Profil entspricht" is no longer true since "Kein Upgrade möglich" exists | low | confirmed |
| 9 | Page still promises that nobody can redirect a stored key, while the README was limited to "über die Seite" | low | confirmed |
| 10 | After reset-login the setup page points to the wrong place for the code | low | confirmed |
| 11 | reset-login reports success in a folder without a login, although the README says it aborts | low | confirmed |
| 12 | Table row 1 proves the locked addresses only after an account exists; commands left open before setup go unnoticed | low | confirmed |
| 13 | "werden für andere geschlossen, sonst startet nichts" is not true for a secret file that belongs to another user | low | confirmed |
| 14 | Bold sentence "Was Retrievarr speichert, ist verschlüsselt" is true only for the keys | low | confirmed |
| 15 | "Gelöscht heißt gelöscht": the name of a removed connection stays in the event list | low | confirmed |
| 16 | Hint about files that cannot be judged gives the wrong reason for files the app never analysed | low | confirmed |
| 17 | Singular and plural do not match: "3 offene Dateien sind ein PROPER oder REPACK" | low | confirmed |

<details>
<summary><b>1.</b> README recommends HTTPS at the app as the remedy, but not that self-signed and own-CA certificates are refused</summary>

**Place:** &lt;workspace&gt;/runde4-docs/README.md:36

**What happens:** An owner reads that over http:// the key can be read in the network and that "Abhilfe schafft HTTPS an der App selbst". He switches on SSL in Radarr with a self-made certificate or one from his own CA, which is usual at home. The form then only answers "Keine Verbindung. Bitte prüfe App, Adresse, Port und API-Key" (shared.js:146). Certificates are not mentioned there. An own CA cannot be added either, because start.ts removes NODE\_EXTRA\_CA\_CERTS. He will probably go back to http://, the state the README warns about. The page does know the reason (words.js:96, "Mit https:// braucht sie ein gültiges Zertifikat"), but shows it only for connections that are already saved.

**Evidence:** confirmed\_by\_experiment

Real start via src/start.ts, fake Radarr with a self-signed certificate valid for 127.0.0.1. connections.create gave: plain start: 409 {"error":"no\_contact"}, requests that reached the app: 0. With NODE\_EXTRA\_CA\_CERTS set: the same. With NODE\_USE\_SYSTEM\_CA=1 as well: the same. Control, the same fetch outside start.ts: without the variable "refused: DEPTH\_ZERO\_SELF\_SIGNED\_CERT", with it "answered 200". splitEnvironment hands the worker only {"PATH":"x","RETRIEVARR\_PORT":"1"}. A search for "Zertifikat" finds nothing in README.md.

**Suggestion:** README:36, continue the sentence: "… mit einem Zertifikat, dem Browser ohne Warnung vertrauen und das zur eingetragenen Adresse passt. Selbst ausgestellte lehnt Retrievarr ab." Add to no\_contact in shared.js (both languages): "Mit https:// braucht die App ein gültiges Zertifikat." The sentence is the same for every failure, so it gives nothing away.

**Second opinion (confirmed):** README:36 is new this round and names HTTPS at the app as the only remedy. Someone who follows it with a self-made certificate gets a message that names app, address, port and key, although all four are right. Nothing the owner can look at names the certificate: not the form, not the log (only contact\_failed), not the event list, not the README. The hint in words.js:96 cannot help, because it only appears for stored connections, and changing a stored connection from http to https is refused with the same message. The program fails on the safe side, so this is the lower end of medium.

**How it was checked:** Started src/start.ts for real against my own https server with a self-signed certificate: 409 no\_contact, 0 requests got through, also with NODE\_EXTRA\_CA\_CERTS, NODE\_USE\_SYSTEM\_CA and SSL\_CERT\_FILE set. The same app over http: 200. In the test setup, changing a stored http connection to https: 409 no\_contact, old address kept. On the page the text is the same as for a wrong key and a closed port. The worker's trust list holds only the 118 authorities bundled with Bun, not those of the system. In a sub-copy where start.ts passes NODE\_EXTRA\_CA\_CERTS on, the same certificate was accepted (200).

**Suggestion of the second opinion:** The addition to no\_contact is right. The README wording is not quite: a browser also trusts an own CA that is installed in the system, but the worker's list does not contain it. Better: "… mit einem Zertifikat einer öffentlichen Zertifizierungsstelle, das zur eingetragenen Adresse passt. Selbst ausgestellte und solche einer eigenen Zertifizierungsstelle lehnt Retrievarr ab, auch wenn der Browser ihnen vertraut."

</details>

<details>
<summary><b>2.</b> Without HTTPS the whole login can be stolen with any click, not only the password while typing</summary>

**Place:** &lt;workspace&gt;/runde4-docs/README.md:64

**What happens:** README:64 says "Passwort und API-Key sind beim Eingeben im eigenen Netzwerk mitlesbar". An owner concludes that he is safe if he types both once at a safe moment and then only looks at the page. In fact both halves of the session travel with every request. Whoever reads along during one ordinary click has the login until it expires (at most 7 days, auth.ts:9) and can see the library, change settings and delete connections. Stored keys stay unreadable for him. This is written nowhere: the notices on the page (login.js:24, words.js:265) also name only password and API key.

**Evidence:** confirmed\_by\_experiment

Owner's browser connected through a small relay that records. Recording began only after the login. Owner opens the overview: 200. "caught in this one request: cookie true, token true, password false, account name false". Another client with only these two values: session 200 {"name":"morgen",...}, overview 200, settings.get 200, events 200.

**Suggestion:** README:64: "Passwort und API-Key sind beim Eingeben im eigenen Netzwerk mitlesbar, und mit jedem Klick auch deine Anmeldung. Wer sie mitliest, kann die Seite bis zu 7 Tage lang wie du benutzen, die gespeicherten Keys aber nicht lesen." Name the login in the notice in login.js:24 as well.

**Second opinion (confirmed as low):** "beim Eingeben" is too narrow: every request carries cookie and token, and these two are enough for a second device. No document and no notice on the page says so. Low instead of medium, because the README already discloses for the same mode and the same listener that the password itself can be read, which is worth more than a session. With the copy he can look around and change settings, but not change the password, and signing out ends it.

**How it was checked:** Real start. Took cookie and token from an ordinary request (no password in it) and used them from another client: session, overview, settings.get, settings.set and events all 200. Changing the password: 403, because the present one is required. After the owner signed out: 401. Searched README, SICHERHEITSKONZEPT, KONZEPT and the page texts for a statement about this: none.

</details>

<details>
<summary><b>3.</b> "Wovor wir nicht schützen können" names only root on the Docker host, but in 0.1 any program of the same user can read the keys</summary>

**Place:** &lt;workspace&gt;/runde4-docs/SICHERHEITSKONZEPT.md:16

**What happens:** A careful owner looks up who can get at the API keys in spite of everything and finds only "Wer Root-Rechte auf dem Docker-Host hat". Version 0.1 has no container. There, every program running under the same user account can open the database and the secret and decrypt the keys, without root and without a login. README:32 ("Wer beides hat …") and README:78 (the page's own process) only hint at it. A reader who is no programmer will not conclude that any program he starts already "has both".

**Evidence:** confirmed\_by\_experiment

Started src/start.ts and saved a connection with an invented key. A separate process of the same user opened data/worker/worker.db and secret/master.key while the program was running and called Vault.unseal: "read by another program of the same user, equal to the key: true".

**Suggestion:** SICHERHEITSKONZEPT:16: "In Version 0.1 kann jedes Programm, das unter deinem Benutzerkonto läuft, Datenbank und Geheimnis lesen und damit die Keys. Mit getrennten Containern kann das nur noch, wer Root-Rechte auf dem Docker-Host hat." Add the first sentence to README:78 too.

**Second opinion (confirmed as low):** True for the only way version 0.1 can run, and this heading answers exactly the question who can still get at the keys. Low instead of medium: it is a gap in the text, not a new weakness. The limit is written down in general form (README:32 "Wer beides hat, kann die Keys lesen", SICHERHEITSKONZEPT 35 and 88), and the sentence is older than this round. What is missing is the plain conclusion that every program the user starts already has both files.

**How it was checked:** Wrote a short separate script that knows only the two file paths and uses none of the project's code. While Retrievarr was running, it read worker.db and master.key as the same user and printed the invented key correctly.

</details>

<details>
<summary><b>4.</b> Memory limit is stated far too low: "etwa ein halbes Gigabyte" was 1.8 GB at the peak, and 3.7 GB during the second check</summary>

**Place:** &lt;workspace&gt;/runde4-docs/SICHERHEITSKONZEPT.md:147

**What happens:** The owner accepts the risk of a taken-over app because it could occupy "etwa ein halbes Gigabyte" and "Mehr verhindert die Obergrenze". With the 200,000 entries that the limit allows, the peak is several times higher. From the second check on, the old and the new result are in memory together, because the scanner keeps the old one until the new one is complete. On a home server with 2 to 4 GB that can fill the memory. The table row for 16, 17 (line 134, "füllen den Speicher nicht") promises the same.

**Evidence:** confirmed\_by\_experiment

Real Scanner and loadLibrary in a process of their own, against a fake Sonarr with 200,000 invented episodes (300-character titles, 250 audio codes, 59 languages each). Before: 28 MB. "check 1: highest 1798 MB, afterwards 684 MB", "check 2: highest 3755 MB, afterwards 731 MB" (process memory, afterwards = after a forced clean-up). With 80,000 entries: 859 and 1349 MB at the peak. Caveat: the peaks depend on when the engine cleans up and were measured on a computer with 17 GB. About 700 MB per kept result, and two results at once from the second check on, do not depend on that.

**Suggestion:** Correct the number: "… dauerhaft etwa 700 Megabyte und während einer Prüfung mehrere Gigabyte Speicher zu belegen, je App." Or lower MAX\_ITEMS or the text lengths until the present sentence is true, and qualify line 134.

**Second opinion (confirmed as low):** The sentence is new this round and its number is wrong, at the peak by a factor of about 3 to 6. Even the kept result alone is above it. So "Mehr verhindert die Obergrenze" is not true, and "füllen den Speicher nicht" in line 134 does not hold on a device with 2 GB. Low instead of medium: it takes a taken-over app, costs only memory and does not touch the keys. Correcting the text is enough. A lower MAX\_ITEMS could turn away honest, very large Sonarr libraries.

**How it was checked:** Own hostile Sonarr with 200,000 episodes (3.2 KB each) against the real scanner, process memory: first check 2100 MB at the peak, second check 3142 MB, 711 and 743 MB left after a forced clean-up. Repeated with the engine told that the computer has 2 GB: 1425 and 1940 MB at the peak, 699 and 750 MB left. With 20,000 entries the peak was 405 MB.

</details>

<details>
<summary><b>5.</b> Event list says older entries are in the log, but there is no log file and after a restart they are nowhere to be seen</summary>

**Place:** &lt;workspace&gt;/runde4-docs/src/web/public/words.js:306

**What happens:** After many failed sign-ins the owner wants to see older entries. The page says "ältere stehen im Log". The log is only the output in the window. Once that window is closed or the program is started again, the entries are gone from it. README never says what the log is, so he looks for a file that does not exist. web.db still holds the older entries, but nothing shows them.

**Evidence:** confirmed\_by\_experiment

60 changes of settings, then stop and start: "after the next start: on the page 50, in the log 0", "in web.db n: 60". Files written by the program: master.key, web.db (with -shm and -wal) and worker.db, no log file.

**Suggestion:** "… höchstens 50, ältere stehen nur in der Ausgabe des Programms seit dem letzten Start." English accordingly. One sentence in the README: "Das Log ist die Ausgabe in dem Fenster, in dem Retrievarr läuft. Eine Datei schreibt es nicht."

**Second opinion (confirmed):** The page sends the reader to a place that is empty again after the next start, and no document says that the log is only the output in the window. The hint for the setup code ("zum Beispiel in dem Fenster") suggests it at best. The entries are not lost, web.db keeps up to 500 of each kind, but nothing shows them.

**How it was checked:** Real start with 57 changes of settings: 57 lines in the output, 50 on the page. After a restart: 0 in the output, 50 on the page, 57 in web.db. Files written: master.key, web.db with -shm and -wal, worker.db, no log file.

</details>

<details>
<summary><b>6.</b> README does not say that Retrievarr contacts the apps on its own at every start and every six hours</summary>

**Place:** &lt;workspace&gt;/runde4-docs/README.md:36

**What happens:** README warns that over http:// the key is readable "bei jeder Prüfung". The page has a button "Jetzt prüfen", so an owner can believe that a check happens only when he presses it. In fact the key is sent at every start and then every six hours, even if nobody opens the page. Neither the three documents nor the page say so.

**Evidence:** confirmed\_by\_experiment

Program with one saved connection started again, nobody opened the page: "after a start without any visit: requests 8, with the key 8". The interval is from the code, I did not wait for it: scanner.ts:8 "const EVERY = 6 \* 60 \* 60 \* 1000". A search for sechs, six, automatisch and "von selbst" finds no statement about it in the documents or the page texts.

**Suggestion:** Add to README:36: "Geprüft wird bei jedem Start, danach alle sechs Stunden und wenn du auf ‚Jetzt prüfen‘ drückst."

**Second opinion (confirmed):** README:36 is new this round and says that the key is readable "bei jeder Prüfung", but nowhere does it say when checks happen. Together with the button "Jetzt prüfen" this understates how often the key crosses the network for anyone who stays with http.

**How it was checked:** Real start with one stored connection, nobody opened the page: 8 requests at the fake Radarr, all 8 with the key. The six hours are from scanner.ts:8 and start(), I did not wait for them. Searched all three documents and the page texts for Stunden, automatisch, regelmäßig, von selbst and similar words: no statement about it.

</details>

<details>
<summary><b>7.</b> Limits in the README leave out that Linux was never tried, and read as if only Windows were the weak case</summary>

**Place:** &lt;workspace&gt;/runde4-docs/README.md:79

**What happens:** Someone with a Linux home server reads "Grenzen von Version 0.1". The only system named is Windows ("Unter Windows prüft das Programm keine Dateirechte"), so he concludes that Linux is the tried and safer case. The opposite is written only in SICHERHEITSKONZEPT.md: running under Linux was never tried, and the check of file rights was tested only with simulated rights.

**Evidence:** plausible\_from\_reading

README.md:79 is the only line there that names Windows, and "Linux" does not occur in README.md. SICHERHEITSKONZEPT.md:142: "Der Betrieb unter Linux wurde bisher nicht ausprobiert." Line 129: "Bisher nur mit nachgestellten Rechten geprüft, nicht unter Linux".

**Suggestion:** Add to README:79: "Unter Linux wurde Version 0.1 noch nicht ausprobiert."

**Second opinion (confirmed):** The fact is documented, but only in SICHERHEITSKONZEPT 129 and 142. The README has its own list "Grenzen von Version 0.1", explains the use on a server and does not say that more limits are listed elsewhere. This round added "nicht unter Linux" to the table there, but the README was not brought along. Small effect, one sentence settles it.

**How it was checked:** By reading and searching only: "Linux" does not occur in the README, and its closing line refers to the SICHERHEITSKONZEPT only for the rules. Compared with lines 129 and 142 there and with changes.diff.

</details>

<details>
<summary><b>8.</b> "Alles, was überwacht ist und noch nicht dem Profil entspricht" is no longer true since "Kein Upgrade möglich" exists</summary>

**Place:** &lt;workspace&gt;/runde4-docs/src/web/public/words.js:169

**What happens:** Files without a possible upgrade are now counted separately, but the text above the page "Offen" was not changed. An owner with such a file sees "Kein Upgrade möglich 1" in the overview, opens "Offen", which promises everything that does not match the profile, and reads "Dazu gibt es keine Treffer".

**Evidence:** confirmed\_by\_experiment

One film with upgrades switched off and one with a quality that is not allowed: "totals.locked 2, on "Offen" 0". With one such film, the page "Offen" shows "Alles, was überwacht ist und noch nicht dem Profil entspricht. … Dazu gibt es keine Treffer." In changes.diff, line 274 adds "locked", while openWhy (line 348) is unchanged.

**Suggestion:** "Alles, was überwacht ist, noch nicht dem Profil entspricht und noch gesucht werden kann. Dateien ohne mögliches Upgrade stehen unter „Hinweise“." English accordingly.

**Second opinion (confirmed):** Half done this round: files without a possible upgrade got their own group and are not in the list, but the sentence above the list still says "Alles". Someone who sees "Kein Upgrade möglich 1" and opens "Offen" is told that everything is there and finds nothing. The overview does link to the right place, so it only confuses.

**How it was checked:** On the program's page (test browser), with a film whose quality the profile does not allow, and separately with one where upgrades are switched off: the overview shows "Kein Upgrade möglich 1", and "Offen" shows the sentence followed by "Dazu gibt es keine Treffer". The same in English.

**Suggestion of the second opinion:** The first sentence as proposed. The second would promise too much again, because "Hinweise" shows only the number of files and the profile, not the files. Better: "Warum für manche Dateien kein Upgrade möglich ist, steht unter „Hinweise“." English accordingly.

</details>

<details>
<summary><b>9.</b> Page still promises that nobody can redirect a stored key, while the README was limited to "über die Seite"</summary>

**Place:** &lt;workspace&gt;/runde4-docs/src/web/public/shared.js:150

**What happens:** This round corrected the sentence in the README, because someone who controls the name service or poses as the app over http:// can still receive the key (SICHERHEITSKONZEPT.md:145-146). The same sentence on the page was left as it was, so there the owner still reads the absolute promise.

**Evidence:** plausible\_from\_reading

changes.diff:32-33: old "So kann niemand einen gespeicherten Key …", new "So kann niemand über die Seite einen gespeicherten Key …". shared.js:151 still says "So kann niemand einen gespeicherten Key an eine fremde Adresse umleiten." The English line 152 says the same.

**Suggestion:** "So kann niemand über diese Seite einen gespeicherten Key an eine fremde Adresse umleiten." / "This way nobody can use this page to redirect a stored key to a foreign address."

**Second opinion (confirmed):** Half done: the README sentence was limited this round, and SICHERHEITSKONZEPT 145 and 146 describe how someone who controls the name service or poses as the app can still get the key. The same sentence on the page kept its absolute "niemand". It appears inside the page's own form, so hardly anyone will draw a wrong conclusion from it. This is only about consistent wording.

**How it was checked:** Changed the address of a stored connection on the program's page (test browser) without entering the key. The message ends with "So kann niemand einen gespeicherten Key an eine fremde Adresse umleiten.", in English "This way nobody can redirect a stored key to a foreign address." Lines 32 and 33 of changes.diff show the README sentence before and after.

</details>

<details>
<summary><b>10.</b> After reset-login the setup page points to the wrong place for the code</summary>

**Place:** &lt;workspace&gt;/runde4-docs/src/web/public/login.js:15

**What happens:** Retrievarr is running and the owner calls reset-login. The page now asks for the code and says it is "im Log des Programms, zum Beispiel in dem Fenster, in dem du es gestartet hast". The new code is only in the output of the command. If the window still shows the code from the first start, that one is refused. If he stops Retrievarr first, resets and then starts it, it is the other way round: the code named by the command is refused and the one in the window works.

**Evidence:** confirmed\_by\_experiment

While running: "new lines in the log of the program: \"\"", page shown now: setup, setup with the code of the window: 403, with that of the command: 200. Order stop, reset, start: code named by the command 403 wrong\_credentials, code of the start 200.

**Suggestion:** Extend codeHint: "… oder, wenn du bei laufendem Programm zurückgesetzt hast, in der Ausgabe von reset-login." English accordingly.

**Second opinion (confirmed):** After a reset while the program is running, the window named by the page shows only the old code, and that one is refused. The harm is small: the command itself prints the new code under the same name as the field, and a lost code can be replaced by calling the command again. The proposed addition names the condition (program was running), so it is right for both orders.

**How it was checked:** Real start, account created, reset-login while running: nothing new in the window, the page shows the hint with "Log des Programms", the code from the window gives 403, the one from the command 200. In the order stop, reset, start: the code from the command gives 403, the one in the window 200.

</details>

<details>
<summary><b>11.</b> reset-login reports success in a folder without a login, although the README says it aborts</summary>

**Place:** &lt;workspace&gt;/runde4-docs/README.md:74

**What happens:** README: the command "bricht ab, wenn es dort keine Anmeldung gibt". The owner once tried Retrievarr without RETRIEVARR\_DATA and never created an account, and now runs it with that variable. If he forgets the variable for the reset, the command works on the old trial folder, reports "Zurückgesetzt" and names a code. His real login is unchanged and the code does not work. Only the folder name in the output gives it away.

**Evidence:** confirmed\_by\_experiment

Started once without creating an account, then reset-login: "exit 0, Zurückgesetzt / reset: …\\data\\web, Einrichtungscode / setup code: ZJFV-…". In a folder without web.db: "exit 1, Nothing was reset." src/reset-login.ts:17 only checks whether web.db exists.

**Suggestion:** In src/reset-login.ts, also abort if the database holds no account. Then the sentence in the README is true.

**Second opinion (confirmed):** The README sentence is new this round and is not true for a folder in which the program once ran without an account being created. The check in reset-login.ts exists for exactly this mix-up of folders (see its comment), and here it lets the wrong folder pass as a success. Only the folder name in the output gives it away.

**How it was checked:** Started once without an account, stopped, reset-login: exit 0, "Zurückgesetzt" and a code. Folder without web.db: exit 1, "Nothing was reset". Then applied the proposed fix in a sub-copy and ran the tests for the forgotten password: "a code that got lost can be replaced" fails, because after the first reset there is no account any more.

**Suggestion of the second opinion:** The proposed check breaks calling the command a second time when the code got lost, which is intended and tested. Abort only if there has never been an account: if (!store.account() &amp;&amp; !store.events(1).some(({ event }) =&gt; event === 'setup\_done')) throw new StartError(...). Tried in a sub-copy: the three tests for the forgotten password pass, and the never used folder gives exit 1. Or leave the code alone and write in the README that the command aborts if Retrievarr has never run in that folder.

</details>

<details>
<summary><b>12.</b> Table row 1 proves the locked addresses only after an account exists; commands left open before setup go unnoticed</summary>

**Place:** &lt;workspace&gt;/runde4-docs/SICHERHEITSKONZEPT.md:124

**What happens:** The row says `routes` shows that every address except the few public ones answers 401 without a login. The test creates the account first. If a later change opens commands until setup is done, for example for a setup assistant (the area of Huntarr findings 5 and 7), a stranger could store connections and no test would report it. The present program is correct here, only the proof is missing.

**Evidence:** confirmed\_by\_experiment

In a sub-copy I opened /api/connections.\* while no account exists (server.ts:278). A stranger then got connections.list 200 and connections.create 200. All 16 test files still passed. With all commands opened, only one test in `sessions` noticed it, none in `routes` or `login`. Unchanged program before setup: "commands that do not answer 401 before setup: none".

**Suggestion:** Add one test to test/routes.test.ts that sends the same loop over all `api` routes to a fresh App before the account is created and expects 401.

**Second opinion (confirmed):** The program is right today, so only the proof has a gap. But the table claims it for every address without a login, and before the account exists an opened command would be open to everybody. server.ts:278 treats this state separately, so a mistake there is conceivable.

**How it was checked:** Sub-copy with /api/connections.\* opened while no account exists: a stranger got connections.list 200 and connections.create 200, yet all 16 test files passed (205 tests, 0 failed, 1 skipped). Unchanged program before setup: all 16 api routes answer 401. The proposed test, the same loop on a fresh App, passes there and fails in the sub-copy (200 and 400 besides 401).

</details>

<details>
<summary><b>13.</b> "werden für andere geschlossen, sonst startet nichts" is not true for a secret file that belongs to another user</summary>

**Place:** &lt;workspace&gt;/runde4-docs/SICHERHEITSKONZEPT.md:129

**What happens:** Someone restores master.key with sudo or creates it as root, so it belongs to root and everybody on the server may read it (0644). Retrievarr starts without a word, although the table says that it then does not start. For a secret file that already exists, its folder is not checked either. Others still need the closed database to get the keys, so this is a wrong promise rather than an open door. The code does it on purpose (guard.ts:46, Docker secrets), only the text does not say so.

**Evidence:** confirmed\_by\_experiment

Simulated rights as in test/start.test.ts, because Windows has none: "secret\\master.key owner root, mode 644 -&gt; STARTS; closed: 0; anything said about it: false". For comparison: "worker owner root, mode 755 -&gt; refused: The folder … belongs to another user."

**Suggestion:** Add to the row: "Ein Geheimnis, das einem anderen Benutzer gehört, bleibt unverändert und wird nicht geprüft." Or refuse to start in Vault.open if such a file is readable by everybody.

**Second opinion (confirmed):** The row was reworded this round and is too absolute: a secret that belongs to someone else stays open, and the program starts without a word. The code does this on purpose (comment above privateFile in guard.ts), but none of the three documents says so. It takes Linux and a file created by another user, and reading the keys would also need the database, so only the text is wrong.

**How it was checked:** Simulated rights, as test/start.test.ts does it. master.key of uid 0 with mode 0644: starts, nothing closed, nothing in the log. The same mode for the own user: gets closed. Folder worker of uid 0: refused. Not tried on a real Linux system.

**Suggestion of the second opinion:** Only the additional sentence in the table row. Refusing to start would hit the very case the exception exists for: by default Docker hands secrets over as root with mode 0444, so readable by everybody.

</details>

<details>
<summary><b>14.</b> Bold sentence "Was Retrievarr speichert, ist verschlüsselt" is true only for the keys</summary>

**Place:** &lt;workspace&gt;/runde4-docs/SICHERHEITSKONZEPT.md:80

**What happens:** Whoever skims the bold text takes away that all stored data is encrypted. Only the API keys are. Account name, settings and the event list with network addresses are readable in web.db, which is mentioned nowhere. Three lines further down, the same section says that names and addresses of connections are readable.

**Evidence:** confirmed\_by\_experiment

Opened web.db without any secret: account name "morgen", event address "127.0.0.1", event detail "Radarr von Tante Erna", all in plain text.

**Suggestion:** "**Jeder gespeicherte Key ist verschlüsselt** (AES-256-GCM) und an seine Verbindung und Adresse gebunden: …" In line 83 add: "Auch Kontoname, Einstellungen und das Protokoll mit Netzwerkadressen sind lesbar gespeichert."

**Second opinion (confirmed):** Taken literally the bold sentence is wrong, and bold text is what people skim. The heading "Speicherung der Keys", the next sentence and line 83 show what is meant, but that account name, settings and network addresses are readable in web.db is said nowhere. The wording is older than this round, so this is only a small correction of the text.

**How it was checked:** Created an account and events with the real program and read web.db without any secret: account name, network address and details of the events are there in plain text. Searched the documents: only name and address of connections are called readable (line 83). README:29 has it right and speaks of the key alone.

</details>

<details>
<summary><b>15.</b> "Gelöscht heißt gelöscht": the name of a removed connection stays in the event list</summary>

**Place:** &lt;workspace&gt;/runde4-docs/SICHERHEITSKONZEPT.md:86

**What happens:** The text promises that a removed connection disappears from the program's files at once. Key and connection do disappear from worker.db, but the name stays in web.db in the entries about creating and deleting it.

**Evidence:** confirmed\_by\_experiment

Connection "Radarr von Tante Erna" created and deleted, program stopped: "name of the deleted connection in data/web: true, in data/worker: false". Entries: connection\_created and connection\_deleted, both with the name.

**Suggestion:** Add: "Nur ihr Name bleibt im Protokoll stehen."

**Second opinion (confirmed):** The sentence is new this round and promises without exception that a removed connection disappears from the program's files. Address and key do disappear, but the name stays in the entries about creating and deleting it. It makes sense that the event list keeps it, so only the sentence needs the exception.

**How it was checked:** Created and deleted a connection with the real program and searched its files: the name is still in data/web (connection\_created and connection\_deleted) and gone from data/worker. Address and sealed key are gone from both.

</details>

<details>
<summary><b>16.</b> Hint about files that cannot be judged gives the wrong reason for files the app never analysed</summary>

**Place:** &lt;workspace&gt;/runde4-docs/src/web/public/words.js:215

**What happens:** Some files were imported while file analysis was switched off, so Radarr knows nothing about their audio tracks. The page says they cannot be judged "weil Tonspuren ohne Sprachangabe dabei sind". The owner checks the language tags in files that are fine, instead of having Radarr analyse them.

**Evidence:** confirmed\_by\_experiment

One film with a wrong language and four films without any media info: language\_mismatch with count 1 and "unchecked":4. words.js:216 turns that into "4 weitere Dateien lassen sich nicht beurteilen, weil Tonspuren ohne Sprachangabe dabei sind."

**Suggestion:** "… lassen sich nicht beurteilen, weil Angaben zu ihren Tonspuren fehlen." / "… cannot be judged because information about their audio tracks is missing."

**Second opinion (confirmed):** storedButNotHeard returns null both for tracks without a language and for files without any track information, but the text names only the first reason. Whoever follows it looks for missing language tags in files that are fine. The text is older than this round, and while the analysis is still switched off a separate hint names the real cause, so the effect is small. The proposed wording fits both cases.

**How it was checked:** On the program's page (test browser) with one film with a wrong language and four without media info: "4 weitere Dateien lassen sich nicht beurteilen, weil Tonspuren ohne Sprachangabe dabei sind." The English text says the same. Both cases meet in languages.ts:82.

</details>

<details>
<summary><b>17.</b> Singular and plural do not match: "3 offene Dateien sind ein PROPER oder REPACK"</summary>

**Place:** &lt;workspace&gt;/runde4-docs/src/web/public/words.js:201

**What happens:** With more than one such file, the hint reads "3 offene Dateien sind ein PROPER oder REPACK, also eine nachgebesserte Ausgabe". The English text has the same mistake: "3 open files are a PROPER or REPACK, that is a corrected edition".

**Evidence:** confirmed\_by\_experiment

Page "Hinweise" with three such films, shown text: "3 offene Dateien sind ein PROPER oder REPACK, also eine nachgebesserte Ausgabe. Radarr ersetzt sie nur durch einen weiteren PROPER oder REPACK …"

**Suggestion:** For more than one: "3 offene Dateien sind PROPER oder REPACK, also nachgebesserte Ausgaben." / "3 open files are PROPERs or REPACKs, that is corrected editions."

**Second opinion (confirmed):** New text of this round, visible to anyone with two or more such files, in both languages. It is purely a matter of grammar, the hint can still be understood.

**How it was checked:** Page "Hinweise" (test browser) with three such films: "3 offene Dateien sind ein PROPER oder REPACK, also eine nachgebesserte Ausgabe." English: "3 open files are a PROPER or REPACK, that is a corrected edition."

</details>

## What was checked, even without a finding

<details>
<summary>Login</summary>

- INCOMPLETE REVIEW: the empty findings list is not a clean result. A safety classifier stopped my adversarial analysis after I had read the files, and I did not resume it. This topic still needs a reviewer.
- Read, but without a completed judgement: scratch/changes.diff, src/web/auth.ts, src/shared/throttle.ts, src/web/store.ts, src/web/server.ts, src/web/net.ts, src/reset-login.ts, shared.js, app.js, login.js, the six test files, SICHERHEITSKONZEPT.md and README.md
- Ran only the project's existing tests, no experiments of my own: lockout 8, guessing 8, sessions 12, races 8, login 8, page 14. All 58 passed, 0 failed.
- Existing lockout tests pass: the shared limit for strangers does not lock out a known address, refused attempts do not count, the right setup code is never held up, a full queue does not use up the owner's attempts, and login works right after a reset
- Existing guessing tests pass: five attempts per address even with forged headers, at most five checked attempts out of 60 sent at once, and five wrong old passwords per session
- Existing sessions and races tests pass: a password change ends all other sessions including a copy of the own one, a late request does not outlive sign out everywhere, and a login or password change under way does not outlive a reset
- Existing login and page tests pass: same answer for a wrong name and a wrong password, the page keeps the new token after a password change, and a late 401 does not drop a newer token
- NOT attacked: extra guesses through aborted requests, successes in between, clock changes or a restart; password checks that cost the attacker nothing; undocumented ways to lock out the owner
- NOT attacked: what the cookie alone gives access to, two tabs or devices signing each other out or looping between login and page, wrong or missing event entries, and answers that reveal a name or a known address

</details>

<details>
<summary>Keys</summary>

- Old keys in files: 8,700 random steps of adding, replacing and deleting with up to 20 connections, page splits and reopening; after every step no old sealed key was left in worker.db or its side files (in 2,700 of the steps also checked for fragments of 16 characters)
- Crash in the middle of a write: 25 hard kills while keys were being replaced; a journal stayed behind 20 times, but after the next start there were always exactly the 12 valid keys, no old ones and no lost rows. A journal that is still there after that start holds only current sealed keys
- Ending on Windows by Ctrl+C and by closing the window, for start.ts, the demo, "bun run start" and "bun run demo": no bun process kept running and no folder of the program was left (the demo was closed by window only through "bun run demo")
- Ending during a running check by Ctrl+C and by closing the window: everything ends, temporary folder empty, data intact
- Ctrl+C 0 to 250 ms after the start of start.ts: nothing left. The demo left a folder with invented data once (60 ms) and an empty retrievarr- folder once (180 ms), no real secrets
- Killing worker or web hard on Windows: the rest ends, exit code 1, temporary folder empty. Killing start.ts itself: both children end, only its folder with the socket stays, without secrets
- Refused start (secret in the data folder): clear message, exit code 1, web process ended, temporary folder empty
- Secret file empty, too short, a folder, behind a link into the data folder, in upper case, in long path form or as a stream of the database: refused. Read-only works. Only a network path to the own disk (\\\\localhost\\C$) is not recognised as the data folder, which nobody would type by accident
- Two first starts at the same moment with the same folders: one ends with "database is locked" and exit code 1, the other works
- Request printing (BUN\_CONFIG\_VERBOSE\_FETCH=curl) and proxy variables with web and worker each started on their own: the key appears in no output in any disguise, the proxy is never asked
- refuseMisplaced: 13 spellings for the own key and 13 for the key of another app (percent form, wide letters, soft hyphens, port, path, query, user part). Only contrived ones got through: a blank after every 8 characters, and another app's key as a part of a longer server name
- Refused by mistake: 0 of 1,440 combinations of ordinary names and addresses with usual keys. Only a self-chosen key that shares 12 characters with the server name is refused, as documented
- removeFolder: junctions are removed without touching their target, and a locked file is reported as false
- Tests secrets (15), start (19, 1 skipped on Windows) and arr (15) pass in the unchanged copy. I read races, robust and source but did not run them
- Not possible here: running anything on Linux. The statements about Linux come from the program's code and the source of Bun 1.4.5

</details>

<details>
<summary>Access to the apps</summary>

- Language names: all 58 languages of Radarr (develop) and all of Sonarr 4 (main) are in the list. Every code that the apps translate themselves (IsoLanguages and Iso639BTMap, including gsw, khk, mvf, mol, yue) leads to no false claim
- Odd audio texts: empty, null, '/', 'ger/', '/ger', 'eng/', und, mul, mis, zxx, qaa, two-letter codes, 'de-DE', 'eng-US', written-out names, Cyrillic, 5,000 characters. Each gives 'cannot be judged' or the right answer
- Stored Original, Any, Unknown, an empty list, no list, 100 times the same language: no claim. More than 100 languages per file would fail the whole check, but the apps have fewer than 60
- No case found in which the hint wrongly suggests that German audio is present
- A file shared by several episodes is reported once. With file analysis off, files without media data are not claimed to be wrong
- Order: every comparison goes field by field and is a valid order. In 12 random libraries (Radarr and Sonarr) no item was lost or doubled between pages, no series was split, and the sums of the overview matched
- Two checks of the same library: results are stored by position, so parallel reading does not change the order
- Texts cut inside an emoji, lone halves of a character pair, a byte order mark at the start and null characters: all pass both output checks. At worst one replacement character appears at the end
- Protocol limits through the real commands: 300 profiles with long names, season 100,000 and 9,999, 4,000 episodes in one season, smallest and largest 32-bit scores, years 0 to 9999, dates from year 1 to 275760, unreadable dates, dates with seven decimals. No page broke
- A Radarr list of 398 MB with about 3 million entries: read in 11.7 s with a peak of 71 MB and a longest pause of 245 ms, so the raised limit itself is fine for Radarr
- clip makes real copies: cut titles, qualities and tracks no longer keep the long original in memory
- Pauses of the worker while hostile lists arrive: usually 0.2 to 2 s, once 5.4 s with 200,000 episodes at full text length. That is below the 20 s limit of the web process. With the fix of the first finding, the pause for 60,000 episodes fell from 1.7 to 0.9 s
- All commands with 200,000 ordinary titles: overview 641 ms, plan 602 ms, open items 357 ms, hints 8 ms
- No leftovers of the old hint fields (stored, languages) in the page, the texts, dev or the tests
- The existing tests library, plan and robust pass. Everything I started has been stopped, and all scripts are in &lt;workspace&gt;/runde4-reader/scratch

</details>

<details>
<summary>Documents</summary>

- Test files: all 16 pass; routes, websites, login, lockout, guessing, sessions, races, source, start and secrets were run on the original, the other six only in my sub-copy with one changed line in server.ts. One test in `start` is skipped on Windows.
- bun run demo: started in its own hidden console and ended with Ctrl+C; its folder, database and secret were gone afterwards. Closing the window with the X was not tried.
- bun run start: tried via src/start.ts with my own paths and port. The default paths were only read, because they lie in the home folder.
- reset-login: keeps the event list and records the reset there, names the folder, aborts in a folder without web.db.
- Lost secret: the page says that the key can no longer be opened, a new secret is created, and entering the key again works (200, check done), as the README says.
- Real program before an account exists: every command answers 401.
- Six wrong attempts to change the password: 403 five times, then 429, the session stays valid. "Danach enden alle Sitzungen" (SICHERHEITSKONZEPT:72) is ambiguous on its own, but the next sentence makes it clear.
- Old app version: Radarr 5.2.6 can be connected although README:9 sounds as if it could not, but the page then says clearly that it is too old and names the minimum versions. Harmless.
- Limits and numbers by reading and through the tests: password 12 to 200 characters, 7 days and 24 hours, 5 and 30 attempts in 15 minutes, 30 days known, 10 failed contacts in 10 minutes, Argon2id with 64 MiB and three passes.
- Variables and defaults, stop at unknown RETRIEVARR\_ names, secret refused inside the data folder: agree with the code.
- Proxy instructions: nginx lines, Host, X-Forwarded-For, PUBLIC\_URL and http://nas:7387 agree with the code.
- Key in the log, event list, answers and files, also disguised: `secrets` and `start` pass and search what the README claims.
- Statement about backups in the README: true and understandable, including the warning about the whole user folder.
- KONZEPT.md: weights 4:3:2:1, limits 5/50 and 20/200, 14 days, seasons from 4 episodes, six hints agree with the code. The figures from the real library cannot be checked here.
- Page texts in German and English side by side: same meaning and consistent "du", apart from the reported places.
- Not done: bun install, bun audit and bun run check (as instructed); dev/prove-tests.ts only read; no real browser, no Linux, no real Radarr or Sonarr; the six-hour interval only read in the code.
- Tidied up: all processes I started have ended, and my sub-copy and trial data are deleted. Only my scripts remain in scratch.

</details>

## Ended early

After about six minutes, a safety filter of the AI provider ended the agent for the login. Its last report says: "This topic still needs a reviewer." It was told to attack the login, and the filter sometimes stops such prompts even when they serve the defense. The prompt was neither reworded nor repeated. The login had been reviewed in rounds 1 to 3. The corrections made after that are covered only by the project's own tests: `login`, `guessing`, `lockout`, `sessions`, `races` and `websites`.
