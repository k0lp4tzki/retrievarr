# Round 5: all corrections checked again

[← All review rounds](../review-rounds.md)

Are the errors from round 4 really fixed, and did the fixes bring new ones?

|  |  |
|---|---|
| Start | Dec 26, 01:53 (CET) |
| Duration | 45 min |
| Findings | 13, of which 12 were justified |
| Agents | 6, 1:31 h in total |
| Reasoning | level max, 0:36 h of pure thinking time |
| Tool calls | 300 |
| Prompts | [prompts/round-05](../../prompts/round-05/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Keys

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Closing the window can still cut the worker off: the 1.5 seconds only work for Ctrl+C | low | **rejected** |

<details>
<summary><b>1.</b> Closing the window can still cut the worker off: the 1.5 seconds only work for Ctrl+C</summary>

**Place:** src/start.ts:68

**What happens:** Someone closes the console window on Windows while the worker is busy for a moment, for example calculating a large library. Windows tells the processes one after the other, newest first: web, then worker, then start.ts. The web process ends within about 10 ms. start.ts notices that through onExit and calls end(0) with a patience of 0, usually before it has received SIGHUP itself. It then kills the worker at once, and its own later end(0, 1500) is ignored because `ending` is already set. The worker should get up to 1.5 seconds to close its files, as it does after Ctrl+C. I found no loss of data: only a side file with an encrypted key can stay until the next start. So this correction is half done rather than harmful.

**Evidence:** confirmed\_by\_experiment

I used a copy with the original src/start.ts (checked with cmp). Only boot.ts recorded the end of each process, and the worker needed 50 ms longer. `bun scratch/console.ts "run start" close` gave the same result in 3 of 3 runs: 'web stop begins SIGHUP / web files closed / worker stop begins SIGHUP', and never 'worker files closed'. With ctrlc the same worker did reach 'files closed'. With start.ts recorded as well: 'web/main.ts exited 0', 'end(0, 0) begins', 'kill: still running worker', 'SIGHUP', 'end(0, 1500) ignored'. Without the extra delay the worker closed its files in 2 to 3 ms and was done just before start.ts noticed the end of web. Effect on the data: I killed a process 25 times in the middle of writing worker.db. The side file worker.db-journal stayed 21 times, and the database was whole after the next start every time.

**Suggestion:** Give the same patience when a child has ended in an orderly way: `onExit: (_, code) => void (code === 0 ? end(0, 1500) : end(1)),`. Tried in the copy with a worker that needed 60 ms and 900 ms: it reached 'files closed' both times when the window was closed, and Ctrl+C behaved as before. A child that ends with an error still ends everything at once.

**Second opinion (rejected):** The mechanism exists, but it is narrower than described, and its effect neither matters to the user nor breaks a written promise.

1. The title is wrong for the normal case. With nothing busy, start.ts got SIGHUP before it noticed the end of any child, so end(0, 1500) counted and end(0, 0) was ignored (5 of 5 traced closings). onExit only wins if the worker is blocked for longer than about 15 ms.

2. The finding's own example does not lead there. While the worker checked a library of 19,500 episodes, it ended itself in 10 of 10 closings, because a check blocks it for only about 10 ms at a time. In 70 window closings of the unmodified program, the worker was cut off 15 times. All 15 were under artificial load from parallel requests without a pause. It was never cut off when idle (0 of 12).

3. Being cut off costs nothing. worker.db uses journal\_mode DELETE, so outside of a write, close() has nothing left to finish. The database was intact in all 17 runs where I checked it. start.ts ended with code 0 and TEMP was empty in all 62 closings where I recorded that.

4. The side file is possible, but only appeared in 2 of 70 closings, both with 24 parallel writers, which no person produces. It also reveals nothing new: side files forced by hard kills held only sealed keys that are still valid in worker.db right next to them, never one deleted earlier (0 of 25). At the next start the side file was gone and the connection worked. After deleting the connection, no sealed key was left in any file. So 'Gelöscht heißt gelöscht' holds. README and SICHERHEITSKONZEPT promise nothing about closing the window; only a code comment says that the two 'usually' get the signal and 'may' close their files first.

The correction does its job. Before it, Windows cut off both processes and web.db-wal and web.db-shm stayed behind (3 of 3). Now web, the only process with something to finish, ended itself in 62 of 62 recorded closings.

The proposed line is harmless and works (6 of 6 under the same load), so it can be added for tidiness, but nothing requires it.

**How it was checked:** I ran the unmodified src/start.ts, and also 'bun run start', in its own hidden console and closed the window with WM\_CLOSE. I read the end of each process from outside through handles opened beforehand: code 0 = ended itself, 1 = terminated by kill() of start.ts. Load came from separate processes. Closings: 12 idle, 10 during a check of 19,500 episodes, 5 with constant overview requests, 12 with constant writes, 17 with both mixed, 14 with 24 parallel writers. For comparison, 4 runs ended with Ctrl+C under overview load; the worker ended itself in all 4.

Further checks: heartbeat measurement of how long the worker blocks; a copy that only notes signal times, without added delays (5 closings); 25 side files forced by hard kills, compared with the exact known keys; 2 full restarts on data with a side file, followed by deleting the connection and searching all files for sealed keys; a copy with the state before the correction (3 closings); a copy with the proposed line (6 closings).

</details>

## Access to the apps

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The plan's mark misses an episode that joins a planned season search: one entry is shown twice, another is lost, and nothing says so | low | confirmed |
| 2 | The new notice claims the list has changed, although often only a new check has run and the list is identical | low | confirmed |
| 3 | The table below the language hint still claims that there is no track for the stored language | low | confirmed |
| 4 | English text for exactly one file that cannot be judged is grammatically wrong since the change | low | confirmed |

<details>
<summary><b>1.</b> The plan's mark misses an episode that joins a planned season search: one entry is shown twice, another is lost, and nothing says so</summary>

**Place:** src/worker/handlers.ts:133

**What happens:** The user has page 1 of 'Als Nächstes' open for a Sonarr. In a running season, five open episodes are already planned as one season search. While the page is open, the newest, never searched episode turns 14 days old and stops being 'too new'. It joins the existing season search, so the number of rows stays the same, but the season jumps to the front because it now contains something never searched. The mark is made of check time, settings and number of ROWS, so it does not change. 'Weitere anzeigen' then appends page 2 of a different list. Expected: the list starts again and says so. This is the case the comment above the line wants to cover ('something can stop being too new at any moment'), but it only works when a row is added or removed.

**Evidence:** confirmed\_by\_experiment

scratch/mark.test.ts (real page, real program, fake Sonarr, 130 single searches plus one season) printed: marks \["3qwvnvy6k04b5", "3qwvnvy6k04b5"\], totals \[131, 131\], positionOfTheSeason \[102, 1\]; then on the page: rowsOnThePage 131, twice \["Serie 049S01E01"\] (positions 50 and 51), lost \["Laufende Staffel"\], saysThatItChanged false. scratch/content-mark.ts, a simulation of 30 running series over two weeks: 60 changes of the plan by ageing alone, 35 of them with the same number of rows, so more than half go unnoticed. The control case, an episode that adds a row of its own, restarts correctly.

**Suggestion:** Count the items instead of the rows: const items = searches.reduce((sum, { counts }) =&gt; sum + Object.values(counts).reduce((a, b) =&gt; a + b), 0); const mark = markOf(connection, store.settings(), items); Between two checks items can only stop being too new, never the reverse, so the same number means the same plan. Tried in a separate copy: the list restarts, nothing is doubled or lost, and the flow and robust tests pass. dev/prove-tests.ts line 224 contains the old text and has to follow.

**Second opinion (confirmed):** I could not refute it. The mark is a hash of check time, settings and number of rows. An episode that stops being too new and joins an existing season search leaves the number of rows unchanged. It can still move the season, because the season now contains something never searched, has a newer release date, or gets a more important reason. The pager in app.js compares only the mark, so nothing else catches this. It is not listed as a known limit. The comment on this very line wants to cover the case, and protocol.ts says the mark 'changes together with a list'.

It is an incomplete correction, not a regression: the old state compared only the check time and missed ageing completely.

Low is right. This is a read-only preview, and one row is doubled and one is missing until the list is loaded again. It is also rare. In a simulated Sonarr plan of more than 130 searches with 30 running series, 3% of visits were affected with 30 minutes between the pages and 17% with four hours. With 5 running series there were none in 600 visits.

The proposed fix is correct and small. dev/prove-tests.ts line 224 must follow, otherwise that script reports it as OUTDATED. No test covers ageing so far: with rows.length removed from the mark, the flow, page, robust and plan tests all still pass. A test for this case should come with the fix.

**How it was checked:** Re-ran scratch/mark.test.ts: same mark twice, 131 rows both times, season moves from position 101 to 1, 'Serie 049S01E01' shown twice, 'Laufende Staffel' lost, no notice. Then wrote my own test against the real command handlers with a movable clock (scratch/refute/ageing.test.ts). It also shows the doubled and lost row when no episode of the season was ever searched. For movies the mark changes correctly.

In 400 random libraries the plan changed 357 times. The number of rows missed 126 of these changes, the number of items missed none and gave no false alarm. With the proposed fix in a private copy, the flow, page, robust and plan tests pass and the list restarts correctly. The extra cost for 200,000 items is about 45 ms.

</details>

<details>
<summary><b>2.</b> The new notice claims the list has changed, although often only a new check has run and the list is identical</summary>

**Place:** src/web/public/words.js:166

**What happens:** The user has loaded 100 entries of 'Offen' or 'Als Nächstes'. Meanwhile a check ends (the six-hourly one, or one started by 'Jetzt prüfen') and finds exactly the same. On 'Weitere anzeigen' the page goes back to the first 50 entries and says 'Die Liste hat sich inzwischen geändert.' That is not true. The old text ('Inzwischen wurde neu geprüft.') was right in this case. The restart itself is not new, because the mark contains the time of the check, but the reason now given is wrong.

**Evidence:** confirmed\_by\_experiment

scratch/mark2.test.ts, third case, printed for both 'Als Nächstes' and 'Offen': listOnTheServerIsTheSame true, rowsBefore 100, rowsAfterTheClick 50, firstFiftyAreTheSame true, notice \["Die Liste hat sich inzwischen geändert. Sie beginnt deshalb von vorn."\].

**Suggestion:** Smallest: say only what is known, for example 'Inzwischen wurde neu geprüft oder etwas geändert. Die Liste beginnt deshalb von vorn.' / 'There was a new check or a change in the meantime. The list therefore starts again.' Alternative that also solves the first finding: make the mark from the rows themselves instead of check time, settings and number. Tried in a separate copy: no restart after an identical check, a correct restart in the season case, about 125 ms for 200,000 rows. test/flow.test.ts line 115 expects a new mark after every check and would then have to change.

**Second opinion (confirmed):** Confirmed, and it comes from this change. The mark contains the time of the check, so every finished check restarts the list, even when it found exactly the same. The old text ('Inzwischen wurde neu geprüft') was true in that case. The new one ('Die Liste hat sich inzwischen geändert') is not. A check without any difference is an ordinary case, because checks run every six hours and on request.

The effect is only a wrong reason next to a restart that existed before, so it is a wording mistake and low at most.

**How it was checked:** Own test on the real page and the real program (scratch/refute/notice.test.ts), run against the new and the old state, for both lists, in German and English. After a check with identical data, the first page of the list on the server is the same before and after, yet the new page says 'Die Liste hat sich inzwischen geändert' / 'The list has changed in the meantime'. The old state says 'Inzwischen wurde neu geprüft' in the same case. The new text is right after a real change and after changed settings.

Tried the first proposed text in a private copy: it is true in all these cases, and the page tests pass once their two expected texts are adapted.

**Suggestion of the second opinion:** Take the first variant, the changed text only. test/page.test.ts lines 180 and 195 wait for the old text and must follow. Do not take the alternative (a mark made from all rows). For 200,000 rows with long titles I measured about 0.6 seconds and about 350 MB of extra memory for each requested page, compared with about 45 ms for counting the items.

</details>

<details>
<summary><b>3.</b> The table below the language hint still claims that there is no track for the stored language</summary>

**Place:** src/web/public/words.js:244

**What happens:** A German audio track is wrongly labelled 'eng'. The corrected text now says carefully that no track is labelled with the stored language and that labels can be wrong. Whoever opens the details directly below reads the column heading 'Eingetragen ohne Tonspur' / 'Stored without a track' with 'German' under it. That is the claim the correction was meant to remove, because the program only knows the label. The rewording was left half done here.

**Evidence:** confirmed\_by\_experiment

scratch/hintpage.test.ts prints the real hint page. German: 'Bei 1 Datei ist eine Sprache eingetragen, mit der keine Tonspur beschriftet ist ...' and right below '\| Titel \| Eingetragen ohne Tonspur \| Tonspuren' and '\| Falsch beschriftet (2020) \| German \| eng'. English: '\| Title \| Stored without a track \| Audio tracks'.

**Suggestion:** unheard: \['Eingetragen, aber keine Tonspur so beschriftet', 'Stored, but no track labelled with it'\]

**Second opinion (confirmed):** The facts are right. This change reworded the text, the advice and the code comment from 'there is no track' to 'no track is labelled with it'. The column heading of the same hint still makes the old claim. For a German track wrongly labelled 'eng', 'Eingetragen ohne Tonspur: German' is false. On small screens this heading is repeated as a label in every row, up to 200 times, far away from the explanation above.

It is a small leftover, not more. Directly above the table, the page says that labels can be wrong and that one should listen first, so nobody is led to a wrong action.

**How it was checked:** Own test of the real hint page (scratch/refute/hint.test.ts) in German and English, new and old state. The text and the advice changed, while the heading 'Eingetragen ohne Tonspur' / 'Stored without a track' is identical in both states. Read hintView in app.js and the small-screen rules in style.css: the heading is also used as data-label in a column 120 px wide. No test depends on this text.

**Suggestion of the second opinion:** The proposed text is true but long for the 120 px label column on small screens. Shorter and equally true, also when several languages are stored: unheard: \['Auf keiner Tonspur angegeben', 'Not named on any track'\]

</details>

<details>
<summary><b>4.</b> English text for exactly one file that cannot be judged is grammatically wrong since the change</summary>

**Place:** src/web/public/words.js:223

**What happens:** With the page in English and exactly one file that cannot be judged, the hint reads '1 more file cannot be judged because the information about their audio tracks is missing or unclear.' It should say 'its'. The old sentence was correct for one file, and the neighbouring texts of the same change do distinguish one from many. The German text fits both.

**Evidence:** confirmed\_by\_experiment

scratch/texts.ts en-US, n = 1, printed: 'unchecked: 1 more file cannot be judged because the information about their audio tracks is missing or unclear.'

**Suggestion:** Use `${n === 1 ? 'its' : 'their'} audio tracks`, or leave the pronoun out: 'because information about the audio tracks is missing or unclear'.

**Second opinion (confirmed):** Confirmed. With exactly one such file, the English page says '1 more file cannot be judged because the information about their audio tracks is missing or unclear.' The old sentence was correct for one file, and the neighbouring texts of the same change do distinguish one from many. The German text fits both cases. It is purely a language slip without any other effect.

The second proposed variant, without the pronoun, is the simplest because it needs no distinction: 'because information about the audio tracks is missing or unclear'.

**How it was checked:** Printed the real hint page in English with one and with two files that cannot be judged, in the new state, and with one file in the old state. Tried the variant without the pronoun in a private copy: the sentence is correct for one file, and the page and source tests pass.

</details>

## Documents

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Signing out is named as the remedy against a listener, but whoever read the password simply signs in again | medium | confirmed as **low** |
| 2 | A wrong path in NODE\_EXTRA\_CA\_CERTS does not stop the start, although the README says so | medium | confirmed as **low** |
| 3 | With a certificate authority of one's own, naming the file of the certificate does not help | low | confirmed |
| 4 | A key inside a longer address is not recognised, although the text says every sequence of 32 is | low | confirmed |
| 5 | "Das Geheimnis dafür" now refers to the wrong sentence | low | confirmed |
| 6 | Demo and program at the same time: in one browser, each sign-in ends the other one | low | confirmed |
| 7 | "öffentliche Stelle" means a government office in German | low | confirmed |
| 8 | English: "1 more file ... their audio tracks" | low | confirmed |

<details>
<summary><b>1.</b> Signing out is named as the remedy against a listener, but whoever read the password simply signs in again</summary>

**Place:** &lt;workspace&gt;/runde5-docs/README.md:71

**What happens:** The owner uses the page through http:// in the home network, and an infected device records the traffic, sign-in included. README: "Passwort und API-Key beim Eingeben und deine Anmeldung bei jedem Klick. Wer sie mitliest, kann die Seite bis zu sieben Tage lang bedienen wie du, es sei denn, du meldest dich vorher ab." The owner signs out and believes that this ends it. The seven days and signing out only apply to the copied session. With the password, which the sentence before calls readable too, the listener signs in himself at any time until it is changed. The text should not present signing out as sufficient.

**Evidence:** confirmed\_by\_experiment

scratch/stored.ts, whole program. Copied cookie and token: overview 200. After the owner signed out: 401. Signing in with the password that was read as well: 200, then overview 200.

**Suggestion:** "Wer nur deine Anmeldung mitliest, kann die Seite bis zu sieben Tage lang bedienen wie du, es sei denn, du meldest dich vorher ab. Wer auch dein Passwort mitliest, kann sich jederzeit selbst anmelden, bis du es änderst."

**Second opinion (confirmed as low):** The described effect happens. The new sentence follows a list of three readable things (password, API key, sign-in) and then says of whoever reads "sie" that he has at most seven days and that signing out ends it. That is only true for the copied session. A listener who also has the password is in again at once. Medium is exaggerated: the sentence directly before says that the password can be read, the text concerns the mode that is not recommended, and stored keys stay unreadable even then. It is a misleading sentence in the README, not a fault in the program.

**How it was checked:** Own experiment with the whole program: &lt;workspace&gt;/runde5-docs/scratch/v/listen.ts. A relay on localhost only recorded the bytes, and everything the listener used came from that recording. Copied session: 200, after the owner signed out: 401. Sign-in with the recorded password: 200, overview 200. I also tested the proposed remedy: the owner changed the password over the same http connection, the new password was on the recording as well, and the listener signed in with it (200, overview 200).

**Suggestion of the second opinion:** The proposed text ends with "bis du es änderst", which is again a remedy that fails here, because the new password can be read as well. Better: "Wer nur deine Anmeldung mitliest, kann die Seite bis zu sieben Tage lang bedienen wie du, es sei denn, du meldest dich vorher ab. Wer dein Passwort mitliest, kann sich jederzeit selbst anmelden. Dagegen hilft erst HTTPS und danach ein neues Passwort, denn ohne HTTPS ist auch das neue mitlesbar."

</details>

<details>
<summary><b>2.</b> A wrong path in NODE_EXTRA_CA_CERTS does not stop the start, although the README says so</summary>

**Place:** &lt;workspace&gt;/runde5-docs/README.md:46

**What happens:** README, about the variables in the table below it: "Ordner und Dateien gibst du mit vollständigem Pfad an. Kürzel wie `~` ersetzt das Programm nicht, auch dann stoppt der Start." The same change adds NODE\_EXTRA\_CA\_CERTS ("PEM-Datei ...") to that table. Someone sets it to \~/own.pem, for example in a systemd service. The program starts without a word, so by the README the path must be right. Connecting then fails with "Keine Verbindung", which names no reason on purpose. The reader blames the certificate and may go back to http://, where the key is readable.

**Evidence:** confirmed\_by\_experiment

scratch/settings.ts and cafile.ts, whole program. RETRIEVARR\_DATA=\~/... and RETRIEVARR\_SECRET\_FILE=\~/... stop with exit code 1. NODE\_EXTRA\_CA\_CERTS=\~/own.pem, and a full path to a missing file: the start goes on and shows nothing about the file. Only the first https connection prints "Warning: Ignoring extra certs from `~/own.pem`, load failed: No such file or directory" in the window; the page gets 409 no\_contact.

**Suggestion:** Make the sentence true: stop the start if NODE\_EXTRA\_CA\_CERTS is set but is not a complete path to an existing file. Or exempt it in the text: "Nur bei `NODE_EXTRA_CA_CERTS` läuft das Programm trotzdem weiter und zeigt erst bei der ersten Verbindung mit `https://` eine Warnung im Fenster."

**Second opinion (confirmed as low):** The sentence "auch dann stoppt der Start" stands above the table that this change extended by NODE\_EXTRA\_CA\_CERTS, and for this variable it is false. Medium is exaggerated: it fails on the safe side, since the key never reached the server. The window names file and cause at the first https connection. If an https connection is already stored, that warning appears right after the start without any click. The page itself also says that https:// needs a valid certificate.

**How it was checked:** Own runs of the whole program, scripts in &lt;workspace&gt;/runde5-docs/scratch/v: paths.ts (RETRIEVARR\_DATA=\~/x and RETRIEVARR\_SECRET\_FILE=\~/x.key stop with exit code 1, NODE\_EXTRA\_CA\_CERTS=\~/own.pem runs without a word), ca.ts (connecting gives 409 no\_contact, the key did not reach the server, then "Warning: Ignoring extra certs from `~/own.pem`, load failed: No such file or directory"), ca2.ts (restart with a stored https connection: the warning appears at once). files.ts, which runs only the reading part of the worker: a missing file, DER instead of PEM, an empty file, a folder and a path in quotes all lead to such a warning at the first https connection, so the proposed wording is correct.

</details>

<details>
<summary><b>3.</b> With a certificate authority of one's own, naming the file of the certificate does not help</summary>

**Place:** &lt;workspace&gt;/runde5-docs/README.md:42

**What happens:** Someone issued the certificate for Radarr with an own authority (mkcert, Caddy, the router) and installed that authority in the browser, which is the usual way to the case described: "auch wenn dein Browser ihnen vertraut". Following "Sie zählen nur, wenn du ihre Datei in NODE\_EXTRA\_CA\_CERTS nennst", he names the file of the certificate. The connection still fails, and the window says nothing either. The file of the authority is needed, which neither document says. SICHERHEITSKONZEPT.md line 147 has the same gap: "Ein eigenes Zertifikat zählt nur, wenn beim Start seine Datei genannt wird."

**Evidence:** confirmed\_by\_experiment

scratch/cafile.ts, whole program with an https server whose certificate comes from an own authority. Its own file named: 409 no\_contact, nothing in the window. File of the authority named: 200, connected. A purely self-signed certificate with its own file named: 200.

**Suggestion:** README: "Sie zählen nur, wenn du in `NODE_EXTRA_CA_CERTS` ihre Datei nennst oder, falls du eine eigene Zertifizierungsstelle hast, deren Datei." SICHERHEITSKONZEPT line 147: "... wenn beim Start seine Datei oder die seiner Zertifizierungsstelle genannt wird."

**Second opinion (confirmed):** "Selbst ausgestellte ... Sie zählen nur, wenn du ihre Datei in NODE\_EXTRA\_CA\_CERTS nennst" is only right for purely self-signed certificates. With an own authority, the file of the certificate has no effect, and the window shows no warning either, because the file itself loads without error. Neither document says that the file of the authority is needed. It fails on the safe side, so low is right.

**How it was checked:** Own certificates made with openssl and the whole program: scratch/v/ca.ts and ca2.ts in &lt;workspace&gt;/runde5-docs. Signed directly by an own authority: file of the certificate 409 without any warning, file of the authority 200, one file with both 200. With an intermediate that the server sends along: certificate 409, certificate plus intermediate 409, intermediate alone 409, root 200. Purely self-signed with its own file: 200.

**Suggestion of the second opinion:** "Deren Datei" can again be the wrong one, because naming the intermediate certificate of an authority also fails. Say which file. README: "Sie zählen nur, wenn du in `NODE_EXTRA_CA_CERTS` ihre Datei nennst. Stammen sie von einer eigenen Zertifizierungsstelle, nenne dort deren Stammzertifikat." SICHERHEITSKONZEPT line 147: "... wenn beim Start seine Datei oder das Stammzertifikat seiner Zertifizierungsstelle genannt wird."

</details>

<details>
<summary><b>4.</b> A key inside a longer address is not recognised, although the text says every sequence of 32 is</summary>

**Place:** &lt;workspace&gt;/runde5-docs/SICHERHEITSKONZEPT.md:84

**What happens:** The text promises to recognise "alles, was wie ein Key aussieht: eine Folge aus 0 bis 9 und a bis f, ... in der Adresse mit den üblichen 32", and to do so before the address is looked up. Someone connects Sonarr, types its key correctly, but still has the key of Radarr in the clipboard and pastes it behind "http://nas" in the address field. This is not recognised, and the name including the key is looked up. The code only recognises the 32 characters if they stand alone as the whole server name or a whole part of the path (connections.ts line 31).

**Evidence:** confirmed\_by\_experiment

scratch/leak.ts, whole program, invented key K, another key in the right field. http://K:port gives key\_misplaced. http://nasK gives no\_contact after about 1 s, so it was looked up. http://K.localhost:port gives 200; K is then shown on the page and readable in worker.db. scratch/misplaced.ts: http://nas:7878/radarrK and http://K.fritz.box:7878 also pass the check.

**Suggestion:** State the condition: "... in der Adresse mit den üblichen 32, wenn sie dort für sich allein stehen, also als ganzer Servername oder zwischen zwei Schrägstrichen."

**Second opinion (confirmed):** The behaviour of the code is deliberate and tested (comment in connections.ts, and a test with a cloud server name that contains 32 such characters), so the code should stay as it is. But the text states the rule without its condition and therefore promises more than happens. It only concerns the key of another app that ends up directly attached to other text in the address. The key typed into the right field is recognised in any place. The old text had the same gap, and the rewrite was meant to describe exactly what is recognised.

**How it was checked:** scratch/v/misplaced.ts in &lt;workspace&gt;/runde5-docs, with invented keys. With a probe that only notes what it would contact: KEY alone, http://KEY:7878 and http://nas:7878/KEY are refused. http://nasKEY, http://192.168.1.5KEY, http://KEY.fritz.box:7878 and http://nas:7878/radarrKEY pass the check and would be contacted. I did not do a real name lookup, so that nothing left the computer. Whole program with http://127.0.0.1:port/sonarrKEY: 200, and the foreign key is then shown on the page and readable in worker.db.

**Suggestion of the second opinion:** Text only, do not change the code. The proposed "zwischen zwei Schrägstrichen" leaves out the usual form http://nas:7878/KEY, which has no second slash and is recognised. Better: "... in der Adresse mit den üblichen 32, wenn sie dort für sich allein stehen, also als ganzer Servername oder als ganzer Abschnitt des Pfads."

</details>

<details>
<summary><b>5.</b> "Das Geheimnis dafür" now refers to the wrong sentence</summary>

**Place:** &lt;workspace&gt;/runde5-docs/SICHERHEITSKONZEPT.md:82

**What happens:** Before the change, this point followed directly after the one about encryption, so "dafür" meant the encryption. The new point "Lesbar gespeichert" was put in between. Now the reader sees: "Passwort, Sitzungen und Einrichtungscode liegen nur als Prüfsumme vor." followed by "Das Geheimnis dafür liegt in einer eigenen Datei". That reads as if the secret belonged to the checksums, and what it is really for is no longer said.

**Evidence:** plausible\_from\_reading

Lines 80 to 82 in the new state: 80 encryption of the keys, 81 (new) readable data and checksums, 82 "Das Geheimnis dafür liegt in einer eigenen Datei". In changes.diff, line 81 is an added line and line 82 is unchanged.

**Suggestion:** "Das Geheimnis zum Entschlüsseln liegt in einer eigenen Datei ...", as in the table of the README. Or swap points 81 and 82.

**Second opinion (confirmed):** The point "Lesbar gespeichert" was inserted between the encryption and "Das Geheimnis dafür". Read in order, "dafür" now follows "Passwort, Sitzungen und Einrichtungscode liegen nur als Prüfsumme vor". No other place in the security concept says that this secret opens the keys, so the meaning cannot be recovered there with certainty. It is a small slip that this change caused. The README explains the secret correctly.

**How it was checked:** Read lines 80 to 82 in the new state and lines 101 to 104 of changes.diff: line 81 was added, line 82 is unchanged. Searched the whole document for "Geheimnis": the other places (lines 16, 89, 130) do not say either what it is for.

</details>

<details>
<summary><b>6.</b> Demo and program at the same time: in one browser, each sign-in ends the other one</summary>

**Place:** &lt;workspace&gt;/runde5-docs/README.md:31

**What happens:** "Beides zugleich geht mit einem anderen RETRIEVARR\_PORT." Someone does that and opens both in the same browser. Both use the cookie name "retrievarr" at 127.0.0.1, and browsers do not separate cookies by port, as section 5 of SICHERHEITSKONZEPT.md says itself. Signing in to the demo therefore signs him out of the real program and the other way round, without any explanation. Also, "Läuft eines davon, startet das andere nicht" does not hold if the program uses an own RETRIEVARR\_HOST, as described under "Ohne HTTPS", and the demo is started without it. That is harmless.

**Evidence:** confirmed\_by\_experiment

scratch/port.ts, program and demo on two ports. Signed in to the program: overview 200. After signing in to the demo, with its cookie in place of the earlier one as a browser would do it (replaced by the script, not by a real browser): the program answers 401. Cookie: "retrievarr=...; Path=/; HttpOnly; SameSite=Strict", without a port. Program at 127.0.0.2 and demo at 127.0.0.1 on the same port: both run.

**Suggestion:** Add half a sentence: "Beides zugleich geht mit einem anderen `RETRIEVARR_PORT`, am besten in zwei verschiedenen Browsern, denn sonst meldet dich das eine beim anderen ab."

**Second opinion (confirmed):** The steps lead to the effect with the default settings, and the new README sentence invites exactly this combination. After signing in to one, the other sends the reader back to the sign-in page without an explanation. It is only a nuisance: nothing is lost and nothing becomes insecure. The proposed half sentence is enough. Opening one of the two as localhost instead of 127.0.0.1 also avoids it, without a second browser. The side claim about an own RETRIEVARR\_HOST is true and harmless.

**How it was checked:** scratch/v/cookies.ts in &lt;workspace&gt;/runde5-docs, with the real program and the real demo running at the same time on two ports and one cookie store that, as in browsers, does not separate by port (simulated, no real browser). Program 200, after signing in to the demo 401. After signing in to the program again, the demo gives 401. The real page script then goes to /login and drops its token. With the demo opened as localhost, both stay at 200. scratch/v/hosts.ts: same port at the same address does not start, at 127.0.0.2 it does.

</details>

<details>
<summary><b>7.</b> "öffentliche Stelle" means a government office in German</summary>

**Place:** &lt;workspace&gt;/runde5-docs/README.md:42

**What happens:** "mit einem Zertifikat einer öffentlichen Stelle": "öffentliche Stelle" is the fixed German term for a public authority, for example in data protection law. A reader who is no programmer looks for an office, not for a service such as Let's Encrypt. The sentence is the only advice on how to protect the key on its way to the app.

**Evidence:** plausible\_from\_reading

README.md line 42: "Abhilfe schafft HTTPS an der App selbst, mit einem Zertifikat einer öffentlichen Stelle, das zur eingetragenen Adresse passt." No other place in the three documents explains the term or names an example.

**Suggestion:** "... mit einem Zertifikat einer öffentlichen Zertifizierungsstelle wie Let's Encrypt, das zur eingetragenen Adresse passt."

**Second opinion (confirmed):** "Öffentliche Stelle" is the fixed term for public bodies in German data protection law (BDSG section 2). The full word "Zertifizierungsstelle" does not appear anywhere in the three documents or the page, and no example is named. The following sentence about self-issued certificates helps a technical reader. Someone without that knowledge does not learn what to look for, and this is the only advice on protecting the key on its way to the app. It is purely a matter of wording.

**How it was checked:** Read README line 42 and searched README, SICHERHEITSKONZEPT, KONZEPT and the page scripts for "Zertifizierung", "öffentliche", "Stelle" and "Let's Encrypt": no explanation and no example. The legal meaning is from my own knowledge, not looked up. The example in the proposed fix is correct: the roots of Let's Encrypt (ISRG Root X1 and X2) are among the 118 roots built into Bun 1.4.5.

</details>

<details>
<summary><b>8.</b> English: "1 more file ... their audio tracks"</summary>

**Place:** &lt;workspace&gt;/runde5-docs/src/web/public/words.js:223

**What happens:** If exactly one further file cannot be judged, the English hints page says "1 more file cannot be judged because the information about their audio tracks is missing or unclear." It should be "its". The old text had no pronoun, so the slip came with this change. The neighbouring texts distinguish one and several; the German sentence is right in both cases.

**Evidence:** confirmed\_by\_experiment

scratch/texts.ts en-US prints for unchecked(1): "1 more file cannot be judged because the information about their audio tracks is missing or unclear."

**Suggestion:** `... because the information about ${n === 1 ? 'its' : 'their'} audio tracks is missing or unclear.`

**Second opinion (confirmed):** The page really shows this sentence when exactly one further file cannot be judged. The old text had no pronoun, so the slip came with this change, and the neighbouring texts carefully distinguish one and several. It is only a grammar slip, the meaning stays clear, and the German text is right.

**How it was checked:** scratch/v/hints.ts in &lt;workspace&gt;/runde5-docs: whole program with an invented library and the real page script in English. With one such file the page says "1 more file cannot be judged because the information about their audio tracks is missing or unclear." I tried the proposed fix in a scratch copy of words.js: "its" for 1, "their" for 2, German unchanged. No test refers to this sentence.

</details>

## What was checked, even without a finding

<details>
<summary>Keys</summary>

- Stored key, answers: 4320 calls of connections.update over the real page, 10 key forms (16 to 128 characters, hexadecimal and mixed), parts at up to 4 positions in name, path and host name. Right and wrong guesses got the same answer unless the guess held the whole key or its first 40 characters.
- Stored key, timing: with 0, 16 or 30 correct characters the median inside the worker was 79.6, 79.4 and 79.7 microseconds. Through the page it was 694 to 697 microseconds, with a spread of about 350. There is no usable signal.
- False refusals: of 20 names and 15 addresses (IPv6, container ids, UUID host names, dates, long numbers) only a name like an IBAN and bare 32-digit address parts were refused, as intended.
- Key readable anywhere: usual, unusual and replaced keys, also typed into the wrong fields, searched in 9 disguises in all files, all output and all answers, also right after hard kills. Nothing found.
- Nothing gets lost: 7 hard kills directly after a confirmed change (name, key, setting, delete). After each restart exactly the confirmed state was there, and session and keys still worked.
- busy\_timeout: a delete waits while another program reads or writes for 1.5 s. After 4.5 s it fails with 503, the connection is still listed, and the second attempt works. A start while both databases are being read works.
- Secret file: flush really reaches the disk (5.6 ms instead of 0.6 ms). Empty, zero-filled, half-written and too short files are refused, ordinary ones made by hand open.
- reusePort: a second start and the demo end with 'in use' in every combination, show no setup code, leave no folder behind, and the first program keeps working. A foreign program with SO\_REUSEADDR cannot take the port either.
- A restart right after the end gets the port back at once, even with connections still in TIME\_WAIT or FIN\_WAIT\_2.
- Settings: \~, relative paths, quotes, %USERPROFILE%, C:folder, small or mixed letters and typing mistakes all stop the start with a clear message, also in reset-login. Nothing is created in the project folder.
- NODE\_EXTRA\_CA\_CERTS: seen only in the environment of the worker. An own certificate then works through the real program; without the file, or with a missing file, there is no contact.
- Ctrl+C and closing the window, with `bun run start`, `bun run demo` and the scripts directly, at 60 to 1000 ms after the start, with stuck processes, and Ctrl+C pressed three times: nothing keeps running, the temporary folder is clean (apart from Bun's own bun-node folder), and the next start works.
- Hard kill of start.ts, the demo, the `bun run` command, worker or web alone: everything else is gone within about 50 ms.
- Remark, not counted as a mistake: after a hard kill or Ctrl+Break, a folder retrievarr-XXXXXX with at most a dead worker.sock stays in the temporary folder. It holds no data, but nothing removes it later, not even the next demo.
- Demo clean-up: removes folders of 25 hours and older, keeps those of 23 hours, folders in use and other names, and removes a link without touching the folder behind it. The time stamp of a folder in use can be renewed.
- reset-login: works three times in a row, while the program runs, after a new account, and after a reset followed by a start. It refuses empty folders and folders that were only tried out, and there the setup code of the running program stays valid.
- Tests: secrets, start (2 skipped on Windows), sessions, arr and races pass. In source, the only failure in the project comes from my own file scratch/names.ts. All 183 entries of dev/prove-tests.ts still find their place in the code (checked by reading, not run).
- Not checked: anything on Linux (SIGTERM, SIGHUP, NO\_ORPHANS there), and RETRIEVARR\_HOST=0.0.0.0, because I kept to localhost.
- Left behind by me: some rtv-\* folders with invented data in the temporary folder. They cannot be told apart from those of the parallel checks. The test helper removes them once they are an hour old.

</details>

<details>
<summary>Access to the apps</summary>

- Reader, same result as before: the old code was rebuilt from the diff and compared with the new one on 160 random libraries for Radarr and Sonarr (29,780 entries). Entries, order, plan and all other hints were identical. Included: files shared by several episodes, series without episodes, unmonitored series and episodes, unknown profiles, vanished files, hasFile without a file and the reverse, missing titles and dates
- Requests to the app: old and new reader send exactly the same ones
- Common limit: 200,000 monitored episodes over four lists are accepted, 200,001 give too\_large, unmonitored ones do not count, episodes with a vanished file do count, one broken episode still gives unexpected\_answer. All as before
- Memory: with 10,000 worst-case episodes the heap peaks at 31 MB instead of 144 MB. With 200,000 it keeps 322 MB of heap and the process peaks at 679 MB, which fits the numbers at the end of section 11
- Language list: all 85 codes were checked against the language names built into Bun. All fit except mvf and pob, which it does not know and which are correct from my own knowledge. No language that Radarr or Sonarr can store is missing, as far as I know their lists
- Claims about languages: over every three-letter code, new claims appear only for the two added languages Azerbaijani and Uzbek. All other differences go from a claim or 'fine' to 'cannot be judged'
- Tracks: several languages in one track count as one track, a missing label is noticed by the number of tracks, and unknown, two-letter, empty or odd codes lead to no claim. No case found in which German is reported missing or present against the data
- Pages: 600 lists, 97 of them with several pages, through old and new command handlers gave the same rows. Nothing was lost or doubled at the borders, and all pages of a list had the same mark
- Mark: it stays the same on repeated calls, changes with settings and after a check, and always fits the 20 characters allowed. No endless restarting: at most one restart per click
- The label 'noch zu neu' in 'Offen' depends on the settings but is not part of that list's mark. Rows already loaded can keep an old label. Order and entries stay right, so this is harmless
- Sorting with NFD: over all of Unicode, 60 characters become at most 180 (Korean), before it was 1,080. 6,000 ordinary titles with accents, umlauts, Cyrillic, Greek, Japanese and Korean keep their order. Only special characters such as ligatures, full-width letters or a leading '…' move
- Texts: the other new sentences were printed for 1, 2 and 1,234 files in both languages and read correctly. The statement about the event list and the log matches the code
- Tests: library, flow, robust, page and plan all pass. Every one of the 181 entries in dev/prove-tests.ts still finds its original text in the changed files (only the text match was checked, the tool itself was not run)

</details>

<details>
<summary>Documents</summary>

- Ending (README 29): in a hidden Windows console of its own, Ctrl+C ended "bun run start" and "bun run demo" after 33 and 40 ms with exit code 0. Closing the window ended both as well, and nothing answered afterwards.
- No log file (README 29): the data folder only holds web.db with its two side files and worker.db.
- nohup (README 29): cannot be tried on Windows. From the code it is right for closing the terminal, because start.ts line 75 handles SIGHUP itself. A background job left with "exit" would normally go on, which is harmless.
- Shared port (README 31): the second start ends with exit code 1 and "Is port ... in use?", in both orders. With another port, both run.
- Check times (README 27): start, every six hours and the button are right. A check also runs right after connecting and after entering a new key; the page shows that at once, so I do not count it as a mistake.
- Certificates (README 42): with exactly the environment that start.ts gives the worker, none of the 29 authorities that only Windows knows counts, and NODE\_USE\_SYSTEM\_CA does not get through. So "auch wenn dein Browser ihnen vertraut" is true.
- Certificates: a self-signed one with its file named is accepted. For a wrong address, or without an address in it, it is refused even then.
- Paths and unknown settings (README 46): "\~" in RETRIEVARR\_DATA and RETRIEVARR\_SECRET\_FILE, an unknown RETRIEVARR\_ name and other capitalisation all stop the start.
- Listener without HTTPS (README 71): the copied session works until the owner signs out. It cannot change the password without knowing it, and no command returns a stored key.
- Stored readably or not (SICHERHEITSKONZEPT 80, 81): a dump of both databases shows exactly what the text says. Password, sessions and setup code are only there as hashes.
- Deleting a connection (SICHERHEITSKONZEPT 87): afterwards address, port, key and encrypted key are gone from all files, and only the name remains in the event list.
- Misplaced key (SICHERHEITSKONZEPT 84), apart from the finding: name 19 characters accepted and 20 refused, parts of the typed key 11 accepted and 12 refused, stored key only as a whole, long ones from 40 characters.
- Who can read the keys in version 0.1: README 85 and SICHERHEITSKONZEPT 16 and 35 say the same, and it matches the code.
- reset-login (README 81): stops with exit code 1 for a folder never used and for one without an account ever, and creates nothing in the unused one. It works with an account and a second time after a reset.
- Setup code hint (login.js): after a reset while the program runs, the code of the command works. After a restart only the one in the window works, as the hint and README 23 say.
- Login attempts (SICHERHEITSKONZEPT 71): counted in memory only, so a restart does begin anew (read in the code).
- Table in section 11: row 1 matches the routes test, which also covers the time before there is an account. A secret of another user stays unchanged and unchecked (tried with simulated rights).
- Memory (SICHERHEITSKONZEPT 135, 148): the text fits the measured numbers and the limit of 200,000 in library.ts. I did not measure again.
- Page texts in words.js, login.js and shared.js: printed or read in both languages. Apart from the finding, German and English mean the same, and "du" is used throughout.
- Event list text: right for the reader. Up to 500 entries of each kind also stay in web.db, where the page does not show them.
- KONZEPT.md line 3 is right, and I found no contradiction between the three documents apart from the findings.
- Tests: start (21 passed, 2 skipped on Windows), page (15 passed) and login (8 passed).

</details>
