# Retrievarr: security concept

As of December 27, 2026. "Retrievarr" is a working title. This document comes before every line of code: a feature that breaks a rule is not built.

## 1. What we protect

| Asset | Why |
|---|---|
| API keys of Radarr and Sonarr | They allow full access. There is no read-only variant. |
| Library | Searches that are started can lead to Radarr or Sonarr replacing files. |
| Access to Retrievarr | Whoever has it can start searches and see what is in the library. |
| Supply chain | A tampered image would hit all users at the same time. |

**Attackers we expect:** unknown or infected devices on the home network, the open internet if port forwarding is set up wrongly, malicious websites in the user's browser, crafted release names from indexers, and compromised dependencies.

**What we cannot protect against:** Whoever has root rights on the Docker host, or may use Docker there, can also get at the keys. Without containers, any program that runs under the same user can do the same, because it can read the database and the secret.

## 2. Basic rules

1. **Nothing works without signing in.** Every route is locked unless it is explicitly listed as public. The only public ones are the login page, the login itself, their static files and a health check without details. Until there is an account, the setup is public too, but it needs the code from the log.
2. **There is no switch that turns the login off.** Not even for the local network or behind a proxy.
3. **Keys go in, but never come out again.** No interface, no log, no error message and no export contains them. All that is shown is "stored".
4. **Nothing the client says is believed.** Only the server decides on state and rights.
5. **Fewer features, less attack surface.** What is not part of the core does not go in.
6. **The only writing action is "start a search".** Everything else only reads. Searching is switched on deliberately for each app.

## 3. Architecture

```
Browser ──► Web interface ──fixed commands──► Worker ──allowed calls──► Radarr / Sonarr
            (cannot open                      (opens the keys,
             stored keys)                      no open port)
```

- **Two separate processes with their own users.** The web interface cannot read stored keys. A vulnerability there therefore does not reveal them directly. To achieve this, the two run in their own containers from the same image. Without containers they have the same user, and this separation is missing.
- **Fixed list of commands.** The interface can only send commands such as "start a check", not arbitrary calls. The worker accepts an address only when a connection is created or changed, within the limits of section 5.
- **Allowlist towards Radarr and Sonarr.** The worker may only make read requests (GET) that are listed one by one, and exactly one write request: `POST /api/v3/command` with the commands `MoviesSearch`, `EpisodeSearch` and `SeasonSearch`. Each names exactly one movie, one episode or one season. Other commands, including those that search everything at once, do not exist in the code.
- **One last question before sending.** Immediately before a search goes out, the worker checks once more the emergency stop, the switch, the limits, the waiting time and whether many files have vanished in the meantime, and writes the search to the database in the same step. If it cannot be written down, it does not go out.
- **The interface cannot name a search.** It can only switch searching on and off. What is searched is decided by the worker, from the library and the profile.
- **No access to media files and no Docker socket.** Radarr and Sonarr provide the audio tracks through their API.

## 4. The Huntarr findings and our answer

This is based on the public report on Huntarr 9.4.2. It lists 20 findings one by one; its summary says 21.

| No. | Finding in Huntarr | Rule in Retrievarr | Required test |
|---|---|---|---|
| 1 | Settings can be changed without signing in | Everything is locked that is not listed as public | All routes are called automatically without a session, and all but the public ones must return 401 |
| 2, 3 | Plex account can be linked and unlinked without signing in | No Plex integration | Route does not exist |
| 4 | 2FA can be set up for other people's accounts | 2FA only with a session and with the password entered again | Call without session or password fails |
| 5 | Client claims "setup mode" | Setup state is kept only on the server | State fields sent along have no effect |
| 6 | Crafted ZIP file writes arbitrary files | No upload of archives | No endpoint accepts files |
| 7 | Setup can be started again without signing in | Setup only once, with a one-time code from the container log. Reset only by a command in the container | Second setup fails |
| 8 | Forged `X-Forwarded-For` bypasses the login | Header counts only from listed proxies and never for rights | Forged header changes nothing |
| 9 | Windows installer gives everyone full access | Containers only, configuration readable only by its own user | Permissions are checked at startup |
| 10 | Credentials in the source code | No secrets in the repository | Secret scan blocks the merge |
| 11 | Response contains the keys of all apps | Responses have fixed schemas without secret fields | Test keys must not appear in any response or any log |
| 12 | Path attack deletes folders | No input becomes a file path | `../` is resolved before an address is checked, and leads to no file |
| 13 | Exceptions based on substrings | Exact routes instead of text comparison | Paths that look similar return 401 or 404 |
| 14 | Weak password hash | Argon2id | Hash format and parameters |
| 15 | Weak recovery key | No recovery through the interface | Route does not exist |
| 16 | Network calls without a time limit | Time limit and size limit for every call | A test server that hangs blocks nothing |
| 17 | Unsafe XML | Only JSON with schema validation | Invalid data is rejected |
| 18 | Vulnerable dependency | Few, pinned dependencies, daily scan | A known critical vulnerability stops the build |
| 19 | Unsecured build chain | Actions pinned to a commit SHA, images signed, SBOM included | Check in CI |
| 20 | Container runs as root | Fixed user without root rights | Starting as root is refused |

## 5. More points from the Newtarr report

- **Text from outside is always treated as text.** Release names and error messages are never inserted as HTML. A strict Content Security Policy forbids inline scripts and external sources.
- **Protection against other websites:** no CORS, `SameSite=Strict`, a check of the origin, and, once signed in, a token with every query and every change.
- **Sessions:** two random halves, a cookie with `HttpOnly` (with HTTPS also `Secure`) and the token. Browsers send cookies to every port of a server, so a cookie alone is not enough. Only hashes are stored. Sessions expire after 7 days, or after 24 hours without use. You can sign out on all devices.
- **Login:** at most five attempts per network address and 30 for all unknown addresses together, each within 15 minutes. Attempts that are turned away do not count. An address from which someone has signed in during the last 30 days keeps its own attempts. Otherwise strangers could lock out the owner. The same limits apply to wrong setup codes; they never hold up the right one. The count is kept in memory, so a restart on the server starts it from zero. The error message is the same for a wrong name and a wrong password. A new password must have 12 to 200 characters.
- **New password:** only with the current one, and at most five attempts per session within 15 minutes. Once it is changed, all sessions end, including a stolen copy of your own. Only the device that sent the change gets a new one right away. The change and the end of the sessions are stored in one step. If that is not possible, everything stays as it was.
- **Confirming with the password:** Switching searching on, lifting the emergency stop and confirming vanished files only work with the password. A stolen session is not enough for that. The same five attempts apply as for the new password. Switching off and the emergency stop need no password. The emergency stop works at once even if the disk is full; switching off has to be stored first.
- **A reset on the server** removes the account and the sessions and forgets the known addresses, because someone else may have signed in from there.
- **Connection test:** only for signed-in users and only together with saving. No redirects, fixed paths, the same answer whenever an app cannot be reached or answers wrongly, and at most ten failed attempts in ten minutes. Every failed attempt is in the event list, but without what was typed: a key could be in there by mistake. Metadata addresses such as `169.254.169.254` are blocked.
- **Event list:** Sign-ins, changes and started searches are recorded without secrets, on the page and in the log. Wrong passwords, wrong setup codes and guessing attempts in an open session are entries of their own. A reset on the server is shown on the page and in the output of the command. The page shows the newest entries of each kind, so that a flood of one kind does not push out the others. Nobody can remove anything from the log through the page.
- **No telemetry** and no connections except to the apps you have entered.

## 6. Storing the keys

- **Every stored key is encrypted** (AES-256-GCM) and bound to its connection and address: if the address is swapped in the database, the key can no longer be opened.
- **Stored in readable form** are the name and address of the connections, the name of the account, the settings, and the event list with network addresses. Added to that is the history with the titles of everything that was searched. Of the rest of the library, only numbers are kept there. The password, sessions and setup code are stored only as hashes.
- The secret for decrypting is in a file of its own, by default in the user's home folder and therefore outside the data folder and the project folder. If it is in the data folder, the program does not start. It is in the project folder only if someone explicitly sets that.
- A new address requires the key again.
- If a key is in the name or address of a connection by mistake, Retrievarr rejects the input before it looks up the address. It recognizes the key just typed in, including parts of it of twelve characters or more, and whatever looks like a key: in the name, any sequence of 0 to 9 and a to f of 20 characters or more; in the address, a sequence of the usual 32 if it stands there on its own, that is, as the whole server name or as a whole section of the path. The key that is already stored is recognized only as a whole; for long ones, the first 40 characters are enough. Otherwise someone with a stolen session could guess it piece by piece.
- **Input only through the web interface.** The key passes through the web process once and is not stored there. Without HTTPS, it can be read on the network at that moment.
- **On the way to the app**, the key is protected only with HTTPS. If the app's address starts with `http://` and it runs on another device, the key can be read on the network with every request to the app. This affects every program that uses the API this way, and it can only be changed in the app itself.
- **Deleted means deleted:** A removed connection disappears from the program's files at once, together with its history, and so does a replaced key. All that remains is the name of the connection in the event list and the times of its last searches, so that the limits still apply. Earlier backups and the output of the program, which also names titles, still contain everything, of course.
- **Not passed in as a variable or file.** The key would stay there permanently in plain text. The way through Docker secrets that was originally planned is therefore dropped. It can come back if the key is read from there only once and then stored encrypted.
- **Limit:** This protects a copied database or a backup of the data folder. It gives no protection if someone gets hold of the database and the secret together.

## 7. Protecting the library and the indexers

- Retrievarr has **no function for deleting, replacing or downloading, or for changing profiles**. Selection and import stay with Radarr and Sonarr.
- The default is the dry run. There can be another app behind a new address, so a connection with a new address starts in the dry run again as well.
- If no recycling bin is set up in Radarr or Sonarr, searching can be switched on only if you confirm this separately.
- **Upper limits** per hour and for 24 hours also apply after a restart, with a clock that is changed while the program is running, and for a connection that was deleted and created again. The exceptions are under "Known limits". Maximum values in the code prevent wrong settings from overloading indexers. The same app cannot be connected under two addresses.
- **The emergency stop** takes effect before every single search, even if it is already prepared, and stays in place after a restart. It also works when the disk is full. Then the page says that it could not be stored. In that case, however, nobody can sign in any more. If you are not already signed in by then, end the program, or with containers the one called `retrievarr-worker`. That halts the searches just the same. Stopping only the container with the page does not. The stop counts as having got through only if Retrievarr itself confirms it, not just any answer from a proxy in front of it.
- **If more than 20 files vanish** within 24 hours, Retrievarr searches nothing more in this app until the app finds the files again or someone confirms with the password that they are gone. Only as many are confirmed as the page has shown. If a file turns out to be missing only at the last look right before a search, Retrievarr first checks the whole library. Otherwise, after a drive has failed, it would bit by bit have everything downloaded again.
- **When in doubt, do not search:** If an app does not answer properly, if the settings are unreadable, or if it is unclear whether a search arrived, nothing is repeated. The titles of that search then wait as if they had been searched.

## 8. Container

Two containers from the same image. They talk only through a socket file, not over the network.

| | `retrievarr` (page) | `retrievarr-worker` (searches) |
|---|---|---|
| User | 47381:47380 | 47382:47380 |
| Port | 7387 | none |
| Own data | account, sessions, event list | connections with encrypted keys, history, limits |
| Secret | **not mounted** | mounted |
| Folder of the socket | may connect, but change nothing | owns it |

- **Separated twice.** The page does not have the folders of the worker, and it would have no rights to them either. The numbers of the users belong to no one else. On Unraid, many containers run as 99:100, and each of them could otherwise read the data.
- **No root, read-only file system, no capabilities, `no-new-privileges`, a limited number of processes.** Only its own volumes and a small `/tmp` in memory can be written. The page has the folder of the socket read-only. No media folders and no Docker socket. An image cannot demand these restrictions itself. They are in `compose.yaml` and in the templates, and a test compares each of them with one fixed list. As root it does not start. If the read-only file system, the dropped capabilities or `no-new-privileges` are missing, the log says so.
- **No shell in the image,** and no package manager. The program belongs to root and cannot change itself. Bun loads no packages and no `.env` files. The libraries of the system come from Google's distroless image and not from the image of Bun, which lags behind with corrections.
- **Rights are checked at every start and then every minute.** If the data or the secret belongs to someone else or is open to others, the container ends and names a command that repairs it. It also ends if its data folder is not mounted, or if the page has the secret.
- **Only one worker.** If one already answers at the socket, a second does not start, because the emergency stop would reach only one of them. If its socket is replaced, a worker ends.
- **Different versions** of page and worker change nothing about each other. Only the emergency stop works all the same.
- **The secret is in a Docker volume of its own,** so that a backup of the data folders does not contain it.
- **The port is open to the home network,** without encryption. This was a deliberate decision: on a server without a screen, an address that only the server itself can reach would be of no use. For access from outside, a VPN or a reverse proxy with HTTPS is intended.

## 9. Handling security reports

- Private reporting through GitHub from the first public day on, with `SECURITY.md`.
- Targets: an answer within 3 days, a critical vulnerability fixed or the feature switched off within 7 days.
- Valid reports are never deleted, but published after the fix.
- Code written by AI is treated like code from a stranger: no merge without a review and passing security tests.

## 10. Release

| Version | Condition |
|---|---|
| 0.1 | Read-only. All required tests from section 4 passed, as far as the feature exists |
| 0.2 | In addition, tests for allowlist, limits, emergency stop and dry run |
| Public beta | Secret scan, dependency scan and static analysis without open critical findings |
| 1.0 | Review by an independent person, not only by the author or an AI |

Nobody can promise absolute security. These rules make sure that the known mistakes are noticed automatically and that a new mistake does as little damage as possible.

## 11. State of version 0.4

| No. | Test in `test/` | What it shows |
|---|---|---|
| 1 | `routes` | Without signing in, every address except the few public ones answers with 401, even before there is an account |
| 2, 3, 4, 15 | `routes` | Plex, a second factor and recovery do not exist, not even when signed in |
| 5, 7 | `login`, `sessions`, `races`, `lockout` | Setup only once and only with the code, reset only on the server, no locking out of the owner |
| 6 | `routes`, `websites` | Nothing accepts files |
| 8 | `routes`, `guessing` | Forged headers open nothing and bypass no block |
| 9, 20 | `start` | Data folder, databases and secret are closed to others, otherwise nothing starts. If the secret belongs to another user, as with Docker secrets, its permissions stay unchanged and unchecked. Root is refused. Tested with simulated permissions, and the data folder also with real ones, on Linux by the tests on GitHub |
| 10 | `source` | No secret in the source code. In addition, CI on GitHub searches every commit. It blocks the merge only after that has been set up |
| 11 | `secrets`, `start` | No key in responses, log and files, not even disguised |
| 12, 13 | `routes`, `arr` | Similar paths and `../` lead to nothing |
| 14 | `login` | Argon2id with 64 MiB and three passes |
| 16, 17 | `arr`, `robust` | Answers that hang, never end or are wrong are cut off. Huge or deliberately awkward lists make no page unusable and take up only a limited amount of memory |
| 18 | `source` | No runtime dependencies, fixed versions. `bun run check` looks for known vulnerabilities when run by hand. CI on GitHub does so too, for every pull request and daily |
| 19 | `.github/workflows` | Actions are pinned to commits, the workflows themselves are checked, and images and archives get a proof of origin. The image is built once, tested, scanned, and published unchanged after a person has approved it. Version 0.3.0 was the first to be published this way. There is no SBOM yet |

**In addition for 0.2:**

| Rule | Test in `test/` | What it shows |
|---|---|---|
| Allowlist | `searcher`, `source` | Only the three search commands go out, with exactly one valid number and only to the matching app |
| Dry run | `searcher`, `switches`, `controls` | Nothing is ever sent unless searching is switched on, and it can be switched on only with the password |
| Limits | `plan`, `searcher`, `trouble`, `half-year` | They hold across restarts, deleted connections, changed clocks and two programs running at the same time, also in simulated weeks and months with random failures |
| Emergency stop | `searcher`, `switches`, `controls`, `states`, `unwritable` | It also stops a search that is just about to go out, works even with a full disk, and survives a restart as soon as it is stored. If it does not get through, the message about that stays, even beyond a session that has expired |
| Consideration | `condition`, `searcher` | With a full queue, too little space, missing indexers or vanished files, nothing goes out |

**In addition for 0.3:**

| Rule | Test | What it shows |
|---|---|---|
| Roles and rights | `test/container` | Wrong users, folders that are missing, swapped or open, and a secret at the page stop the start. The same check runs every minute |
| One worker, one version | `test/container` | A second worker does not start, a replaced socket ends the first one, and the emergency stop works across versions |
| Restrictions | `test/image` | `compose.yaml` and both templates contain exactly the fixed list |
| The real image | `dev/check-image.ts` | Runs on GitHub only. Starts both containers in both ways and tries, from within the page, to reach the secret, the data and the socket. Also with everything mounted by mistake |

Version 0.4 changes only the overview and opens nothing new without signing in, except for `theme.js`: a few lines that choose the colors before the page appears, also on the login page.

The tests themselves are checked with `dev/prove-tests.ts`: it builds typical mistakes into the program and reports every one that no test notices.

**Known limits:**

- Whoever has taken over the page cannot read stored keys. But they can read along what is typed in afterwards: passwords and new keys. They can also do everything the page can do, without a password: switch searching on up to the fixed maximum values, and lift the emergency stop.
- An encrypted key in the backup of Retrievarr does not protect a backup that also contains Radarr and Sonarr. Both keep their own API key in plain text in their data folder.
- "New Permissions" of Unraid opens all files to everyone. If it runs over the data folders, the worker notices within a minute and ends, but until then other containers may have read them. "Docker Safe New Perms" leaves them alone.
- If an old backup is restored, an emergency stop that was pressed since then is gone, and the old password counts again.
- The containers have not been used on a real Unraid server for longer yet.

- On Windows, the file permissions that are checked do not exist; there, the user profile provides the protection. On Linux, all tests passed in the [first run on GitHub](docs/ci.md#the-first-run), but nobody has used the program there for longer yet.
- Whoever sends wrong passwords can block new sign-ins for as long as they keep going. This affects only their own network address and addresses from which nobody has signed in during the last 30 days. Behind a proxy that is not listed, everyone has the same address. These limits never affect existing sessions or the setup code.
- Whoever has stolen a session cannot switch searching on. But they can change all settings, which takes effect if it is already running: raise limits up to the fixed maximum values, switch off the check for free space, allow more pending downloads and switch on reasons that were switched off. They can also shorten waiting times and delete connections. All of this is in the event list, though for the settings only that they were changed, not which ones. "Sign out everywhere" helps against this.
- Waiting times and limits follow the clock of the server. The limits hold if someone changes it while the program is running. But if it is set forward by a day or more and the program is then restarted, or a connection is deleted while the clock is wrong, one more daily limit is possible. After such a change, something that has only just had its turn can be searched once more. If the clock is set back, this can also happen to what was in the queue or was searched by Radarr or Sonarr themselves.
- A session counts as used as long as the overview is open and visible, because it asks again regularly. Then the session ends only after 7 days.
- If the disk is full, sign-ins and entries in the event list cannot be stored either. The entries are then only in the log, that is in the output of the program. The page refuses other changes, including signing out and a new password, and gives the reason.
- If someone cleans up the folder for temporary files, the two processes lose their connection. They restore it themselves within a minute. Until then, the emergency stop does not get through either, and the page says so. If another user of the server has created a folder with the same name there in the meantime, they do not use it. Then only a restart helps.
- A search that an app has taken over cannot be called back. The emergency stop only prevents new ones.
- Retrievarr relies on what the apps report. If a brand-new episode is just being downloaded while the app cannot reach its download client, a season search can download it a second time.
- For stored connections, the page names the exact reason for an error. Whoever has stolen a session and has a domain name of their own can tell from this whether something answers at an address on the home network.
- A name is resolved once for checking and once for connecting. Whoever controls name resolution can use this to send the worker to a blocked address. Nobody learns the content of the answer, only the rough kind of error. With a stored connection, its key goes there in the process.
- If the address of an app starts with `http://`, anyone who poses as the app on the network also gets its key. For that, it is enough to control name resolution or to take over the IP address while the app is switched off. HTTPS prevents this, because Retrievarr checks the certificate. A certificate of your own counts only if its file, or the root certificate of its certificate authority, is named at startup.
- An app that has been taken over can use made-up entries to make the worker take up about half a gigabyte of memory permanently, and a little over a gigabyte for a short time during a check. This was measured with 200,000 entries; Retrievarr accepts no more than that per app.

## Sources

- Huntarr 9.4.2, security report: https://github.com/rfsbraz/huntarr-security-review
- Newtarr, its own audit report: https://github.com/elfhosted/newtarr/blob/main/SECURITY-AUDIT.md
