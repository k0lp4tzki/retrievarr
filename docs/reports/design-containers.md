# Criticism of the design of the containers

[← All review rounds](../review-rounds.md)

Before a line of code is written, three critics look for errors in the design: separation, operation, supply chain. Three others check their findings.

|  |  |
|---|---|
| Start | Dec 27, 09:23 (CET) |
| Duration | 6 min |
| Agents | 6, 0:15 h in total |
| Reasoning | level medium, 0:06 h of pure thinking time |
| Tool calls | 109 |
| Prompts | [prompts/design-containers](../../prompts/design-containers/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

Severity and suggestion are those of the second opinion. Everything confirmed went into the design before anything was programmed. The design itself is a working paper in German and not published. What became of it is described in the [security concept](../../SECURITY-CONCEPT.md#8-container).

## Separation

| No. | Problem | Weight |
|---|---|---|
| 1 | The worker accepts a secret file that belongs to someone else and is open to everyone; section 8 does not name this change | low |
| 2 | The mounted data folder itself is never checked, so the promise 'without the command it does not start' may not hold | medium |
| 3 | The parent folder appdata/retrievarr is left out of the setup command | low |
| 4 | Nothing notices 'New Permissions' while Retrievarr is running | low |
| 5 | The planned check 'the page refuses if it can see the worker's data or secret' cannot work as a simple file check | medium |
| 6 | A fixed worker number in the page's check breaks the start without Docker, and a new setting is not planned | low |
| 7 | Section 1 should say what a taken-over page can still do | low |

<details>
<summary><b>1.</b> The worker accepts a secret file that belongs to someone else and is open to everyone; section 8 does not name this change</summary>

**What would happen:** privateFile only stops on 'open'. For a file of another user it returns silently, whatever the mode. The folder of the secret is checked only when the file is created, not when it already exists. So a secret that is 99:100 with 0666 in a 0777 folder is used without a word. This can happen on Unraid: when Docker's data is kept in a directory instead of docker.img, the named volumes lie under a path such as /mnt/user/system/docker/docker, where 'New Permissions' and any container with /mnt/user mounted can reach them. The exemption was made for Docker secrets, which this design does not use. The same exemption lets worker.db and web.db be foreign and 0666, for example after a repair that was not recursive; there the 0700 folder still protects them.

**Suggestion:** In the container roles, call the folder check (privateDir of the secret's folder) at every start, not only on creation, and treat 'foreign' as an error for the open file handle of the secret and for both databases. Keep today's exemption outside the container roles. A file that is the program's own but open can still be closed as today, but log it, because the secret may have been read by then. The message should advise a new secret and new API keys, not only a chown. One sentence in section 5 about the system share is enough.

**Evidence:** Experiment t.ts with simulated rights (uid 99, 0666, folder 0777): 'VAULT opened with foreign 0666 secret', and only the open file handle was asked about, never the folder. 'STORE accepts db file of 99 with 0666' as well. SECURITY-CONCEPT.md section 11 confirms: 'its permissions stay unchanged and unchecked'. Unraid 6.9.0 release notes: Docker state can be 'In a specified directory which is bind-mounted at /var/lib/docker', with /mnt/user/system/docker/docker as example. The newperms script excludes no system or docker folder.

**Second opinion:** real. The code confirms it. privateFile throws only on 'open', closeToOthers returns 'foreign' unchanged, and Vault.open calls privateDir(dirname(file)) only when the file is missing. SECURITY-CONCEPT.md section 11 documents this as intended for Docker secrets, which the design does not use. I lower the severity because the route is narrow: Docker data must be kept in a directory instead of docker.img, and a permission tool must have run over the system share as well. A container running as root with that share mounted can read the secret whatever the check says. The databases stay protected by the check of their folder. I did not re-check the claim that the newperms script excludes no system folder.

</details>

<details>
<summary><b>2.</b> The mounted data folder itself is never checked, so the promise 'without the command it does not start' may not hold</summary>

**What would happen:** With /data as the data path, the program works in /data/worker or /data/web and checks only that subfolder. If the user skips the command, Unraid creates the host folder itself as 99:100 with mode 0777 minus the umask. If the umask leaves it writable for others, the worker creates its own 0700 subfolder and starts normally. Then the mounted folder belongs to 99, and any container running as 99:100 that sees appdata can rename or replace the subfolder. It cannot read the contents, but at the next start Retrievarr begins with an empty database: account, connections, limits, history and a stored emergency stop are gone. If the umask is 022, the start fails with a plain EACCES from mkdirSync and not with the command. The host path also becomes .../worker/worker/worker.db.

**Suggestion:** In the container roles, use /data directly as the data folder and run the existing privateDir check on it: own user, closed to others. This removes the doubled path worker/worker and needs no second check. It also catches three other mistakes, because the owner would be wrong: the command was skipped, the other role's folder was mounted, or the parent folder was mounted. Turn 'foreign' and EACCES into the same message with the exact command. Name the change to config.ts in section 8.

**Evidence:** Experiment: dataDir is \data\worker; with the mount folder simulated as 99/0777, WorkerStore opened, and only \data\worker and worker.db were asked about. Unraid Helpers.php: mkdir($hostConfig, 0777, true), chown 99, chgrp 100. The real umask is an open point in unraid-fakten.json.

**Second opinion:** real. The code confirms it. dataDir is join(dataBase, 'worker' or 'web'), and privateDir checks only that subfolder. Unraid creates a missing host folder with 0777 minus the umask and gives it to 99:100. The umask is an open point in the facts, so it is unknown whether the start fails. If the folder is writable for others, Retrievarr starts without the command, against section 5. If not, boot.ts prints only 'Start failed: ... EACCES'; section 8 item 6 already plans the better message for that case. One correction: the owner of the mounted folder can rename the 0700 subfolder within it, but cannot empty it or move it to another folder, because that needs write permission on the subfolder itself.

</details>

<details>
<summary><b>3.</b> The parent folder appdata/retrievarr is left out of the setup command</summary>

**What would happen:** The command is described as creating the two data folders and giving them to the two users. Whoever may write to the parent can rename or swap both folders, regardless of their own mode 0700. If the parent belongs to 99:100 or is 0777, a container running as 99:100 can remove the data from under Retrievarr. Unraid's appdata share is normally writable for 99 as well, so the same is possible one level higher and cannot be prevented completely. The design says own numbers prevent access; that is true for reading, not for removing.

**Suggestion:** Let the command create the parent as root:root 0755, which costs nothing. The real protection is the owner check on /data from the previous finding. Add one sentence to section 5: a container with write access to all of appdata can rename the folders and so stop Retrievarr, but cannot read them. A log line for 'secret exists, no database' is optional.

**Evidence:** On Linux, renaming an entry needs write permission on the containing folder, not on the entry. Unraid's code creates missing parents recursively and sets the owner only on the last folder (Helpers.php), so the parent's rights are undefined unless the command sets them.

**Second opinion:** real. The omission is real, but the effect is smaller than described. The design claims only that own numbers prevent reading, and that holds. A process running as 99:100 with write access to the parent can rename the 0700 folders in place, but cannot delete their contents or move them to another parent. Unraid sets 99:100 only on the last folder it creates, so a new parent normally belongs to the web interface's own user and not to 99. The appdata share above is usually writable for 99 anyway, so fixing the parent only moves the problem up one level. If /data itself is checked for its owner, a swapped folder cannot pass, because 99 cannot give a folder to 47381 or 47382. What remains is a failed start, not a silent empty one.

</details>

<details>
<summary><b>4.</b> Nothing notices 'New Permissions' while Retrievarr is running</summary>

**What would happen:** The design says Retrievarr does not start afterwards. But the running containers go on for weeks until the next restart. During that time both databases are 0666 in 0777 folders owned by 99. A container running as 99:100 that sees appdata can read them and also write to them: a new account or session in web.db, or a lifted emergency stop, higher limits and active searching in worker.db. The keys stay sealed. When the user then runs the repair command, the changed databases are trusted again.

**Suggestion:** Repeat the same start check once a minute in both roles, and on failure end the process in an orderly way. The next start then refuses with the message that already exists, so no extra state or page display is needed. For the check while running, 'open' must count as a failure and must not be repaired silently as privateDir does today. The repair message should say that others could have read or changed the data, and name the login reset and a look at the limits and the emergency stop.

**Evidence:** privateDir and privateFile are called only in the constructors of WebStore and WorkerStore and in Vault.open; the 60 second timer in server.ts checks only the socket folder. New Permissions sets 99:100, 0777 and 0666 (checked fact, NewPerms.page and the newperms script).

**Second opinion:** real. The code confirms it. privateDir and privateFile run only in the constructors and in Vault.open, and the 60 second timer in worker/server.ts looks only at the socket folder. After New Permissions, web.db and worker.db are 0666 in 0777 folders until the next start. A container running as 99 that sees appdata could then replace the password hash or lift the emergency stop. I lower the severity because this needs a mistake the design explicitly warns about, plus a hostile container with access to appdata. The API keys stay sealed. The design's sentence is correct for the next start but silent about the time before it.

</details>

<details>
<summary><b>5.</b> The planned check 'the page refuses if it can see the worker's data or secret' cannot work as a simple file check</summary>

**What would happen:** Both containers use the same image, and the image must contain /secret with owner 47382 and mode 0700, or the named volume does not get its rights. So /secret always exists in the page container. If the secret volume is mounted there by mistake with correct rights, the page gets EACCES, exactly as with the empty folder from the image. A test for existence always fires, and a test for readability never fires while the numbers are right. The mounting mistake it is meant to catch stays unnoticed, and only one of the two promised barriers is left. The CI attempt to reach the secret from the page also passes in that case, because the uid stops it.

**Suggestion:** The page reads the mount points in /proc/self/mountinfo and refuses if one is /secret or lies below it. Do not refuse every unknown mount: Docker itself mounts /etc/hosts, /etc/resolv.conf, /dev/shm and parts of /proc, and users may add harmless ones such as a time zone file. Wrong data folders need no mount check, because the owner check on /data already refuses the worker's folder. Also refuse RETRIEVARR\_SECRET\_FILE in the web role. In CI, start the page once with the secret volume mounted wrongly and expect a refusal, and test separately that its user cannot read the volume.

**Evidence:** Checked facts runtime 1, 3, 4 and 5: volume content and rights come from the image path; without it the folder is root 0755 and the worker cannot write. A process with uid 47381 and gid 47380 has no right to look into a folder with 47382 and mode 0700, but can stat it.

**Second opinion:** real. The checked runtime facts support it. A named volume takes owner and mode only from a folder that exists in the image, and both roles share one image, so /secret exists in the page container too. With 47382 and 0700, the page gets EACCES for the empty image folder and for a wrongly mounted volume alike. Testing for existence always fires, and testing for readability never fires while the numbers are right. The separation still holds through the user number, but the planned check would not find the mistake it is meant for.

</details>

<details>
<summary><b>6.</b> A fixed worker number in the page's check breaks the start without Docker, and a new setting is not planned</summary>

**What would happen:** start.ts runs both processes as the same ordinary user in a private folder from mkdtemp. If the page always expects uid 47382 as owner, it refuses the worker there. A setting for the number would be refused too, because unknown RETRIEVARR\_ names stop the start. In addition, serveCommands does not check the folder at its first start, only in the 60 second timer, so the worker can run for a minute in a folder of someone else before 'socket\_lost' appears.

**Suggestion:** Pass the expected owner to WorkerClient as a parameter. The container role 'web' sets the constant 47382, and every other start uses the own user number. Add no setting, and never accept either of the two numbers. In the container, the page should also check that group and others cannot write to the folder. In serveCommands, call requireOwnFolder before clearOldSocket, which is one line.

**Evidence:** worker-client.ts calls requireOwnFolder(dirname(socket)), which compares with process.getuid; start.ts uses mkdtempSync and one user; config.ts refuseUnknown lists seven names, none for a user number. server.ts calls clearOldSocket and listen before any requireOwnFolder.

**Second opinion:** real. The code confirms the conflict. start.ts runs both parts as one user in a mkdtemp folder, and WorkerClient calls requireOwnFolder before every command. A fixed number applied everywhere would therefore make the page refuse its own worker. refuseUnknown would also stop the start on any new RETRIEVARR\_ setting. The design does not say that the fixed number applies only in the container. serveCommands does listen before its first requireOwnFolder, but this matters little: the page checks the folder itself before it sends anything, and an ordinary worker cannot create a socket in a root folder with 0755.

</details>

<details>
<summary><b>7.</b> Section 1 should say what a taken-over page can still do</summary>

**What would happen:** The sentence is true for stored keys. But someone who controls the page process sees every key that is entered from then on. They can provoke this by deleting a connection or claiming that a key is unreadable, which looks just like the documented case after docker.img was deleted. They can also switch searching on and lift the emergency stop, because the password for that is checked only in the page and the worker never sees it.

**Suggestion:** Add one sentence to section 1: a taken-over page can read keys entered from then on and can control searching up to the maximum values fixed in the worker, including lifting the emergency stop. Put the details, and the advice to renew the API keys in Radarr and Sonarr after a suspected takeover, into the known limits of SECURITY-CONCEPT.md. No change to the program is needed.

**Evidence:** protocol.ts: 'search.on' takes only connection and withoutRecycleBin, and 'search.resume' takes nothing. The password is confirmed in src/web/server.ts (auth.confirm). SECURITY-CONCEPT.md section 6: the key passes through the web process once.

**Second opinion:** real. The sentence in section 1 is true, because it speaks only of stored keys, but the limit is missing. connections.create and connections.update carry the key through the page. search.on, search.resume and files.accept carry no password in protocol.ts, and the worker's handlers check none; the password is confirmed only in web/server.ts. SECURITY-CONCEPT.md says that the key passes through the web process once. Its known limits describe a stolen session, which is weaker than a taken-over page because the password still applies there.

</details>

## Operation

| No. | Problem | Weight |
|---|---|---|
| 1 | Stopping the container named "retrievarr" does not stop the searches, but the page tells users to do just that | medium |
| 2 | A second worker on the same socket volume takes over the socket, and the emergency stop no longer reaches the first one | medium |
| 3 | With the program's defaults, the page cannot be reached from outside the container, and the log shows an unusable address | low |
| 4 | The setup step is not reliably noticed, and the program cannot know the exact command | medium |
| 5 | "A stolen backup does not reveal the keys" is not true for the usual Unraid backup | medium |
| 6 | Restoring a backup can lift the emergency stop and forget searches, and the worker starts searching at once | low |
| 7 | The reset command shown on the login page does not work in the image | medium |
| 8 | While the versions do not match, the worker goes on searching | low |
| 9 | One health check in the image does not know its role, and the template cannot replace it | low |
| 10 | The waiting times do not carry over in the move: 14, 30 and 90 days become 7 | low |
| 11 | "Server address with port" does not hold for Radarr with its own IP on br0, and the error does not help | low |
| 12 | With RETRIEVARR\_PUBLIC\_URL, the IP address and the WebUI button stop working | low |

<details>
<summary><b>1.</b> Stopping the container named "retrievarr" does not stop the searches, but the page tells users to do just that</summary>

**What would happen:** The container with the program's name, the port and the WebUI is only the page. The searches run in retrievarr-worker. If the emergency stop does not get through, the page says to end Retrievarr completely. An Unraid user will stop "retrievarr", see the page disappear and believe it is over, while the worker goes on searching. The same happens if only the page is removed, or if autostart is on for the worker only: searches run with no page and no emergency stop. The design does not mention this and does not list the text among the changes.

**Suggestion:** Change the two texts for every installation, with no detection of the container: "In Docker: stop the worker container (retrievarr-worker). Stopping only the page does not stop the searches." Put the same sentence in both template descriptions and in SECURITY-CONCEPT section 7, and list the text change in section 8. Renaming the containers is optional. Do not make the worker stop when the page is missing: the design wants the two to be independent.

**Evidence:** shared.js:184: "Der Notstopp ist nicht angekommen. Um sicherzugehen, beende Retrievarr ganz. Dann sucht es nichts mehr." Today that is true, because start.ts ends both processes when one ends (onExit, line 115). In the design nothing links the two containers. Searcher.start() in worker/main.ts runs its own timer and never checks whether a page exists.

**Second opinion:** real. Confirmed. shared.js stop\_failed and login\_not\_stored both say to end Retrievarr completely. Today start.ts ends both processes together (onExit). In the design nothing links the containers, and Searcher.start() runs its own timer without looking for a page. SECURITY-CONCEPT section 7 relies on this fallback ("end the program. That halts the searches just the same"). I rate it medium, not high: the text is only ambiguous ("completely" is still true if both are stopped), it matters only after a stop has already failed, and the limits still apply.

</details>

<details>
<summary><b>2.</b> A second worker on the same socket volume takes over the socket, and the emergency stop no longer reaches the first one</summary>

**What would happen:** The socket volume has a fixed name. If a second worker runs with it but with another data folder (a second instance from the same template, a test copy, a changed appdata path while the old container still runs, or Compose beside the templates if the volume names are the same), it deletes the live socket of the first and puts its own there. The first worker goes on searching with its own limits and its own stop state. The page talks only to the second one, reports the stop as arrived, and nobody notices. With the same data folder, a stored stop and the limits still apply through the database.

**Suggestion:** Two small changes are enough. (1) Before removing a socket, try to connect. If anything answers, or the attempt times out, refuse to start with a clear message. Remove it only if the connection is refused. (2) Remember device and inode of the own socket after listen(). If the path later shows another one, log it and end the worker instead of searching on without a reachable stop. I found no need for the extra lock, and the finding does not say how to make one without a dependency. Say in the instructions that a second instance needs its own socket and secret volumes.

**Evidence:** clearOldSocket removes any socket at the path without asking whether someone is listening (server.ts:79-84). The first worker's timer only checks existsSync(socket) (line 50), which is true because of the other's file. Tried with serveCommands from the source: after the path was removed and a second server started there, new connections with search.stop reached only B, and A never logged socket\_renewed or socket\_lost. On Windows I had to remove the path by hand.

**Second opinion:** real. Confirmed in server.ts: clearOldSocket removes any socket without asking whether someone listens, and the first worker's timer checks only existsSync(socket). Tried with Bun 1.4.5 on Windows: Bun.serve itself refuses to bind to an existing socket path, so it is the program's own rmSync that allows the takeover. Also seen there: when the replaced server stops, Bun deletes the path, which by then is the socket of the second one. That one is then unreachable until its timer renews it, up to a minute later. The case needs an unusual setup. Editing a template replaces the container, and Compose normally puts the project name before volume names. So it is mainly a deliberate second instance or a test copy.

</details>

<details>
<summary><b>3.</b> With the program's defaults, the page cannot be reached from outside the container, and the log shows an unusable address</summary>

**What would happen:** The design promises http://ADRESSE:7387, but does not say that the image must set RETRIEVARR\_HOST. The default is 127.0.0.1, which in a container is only the container itself, so the published port leads nowhere. RETRIEVARR\_DATA, RETRIEVARR\_SOCKET and RETRIEVARR\_SECRET\_FILE are not specified either, and without the socket variable nothing starts. With 0.0.0.0 set, the log then says page="http://0.0.0.0:7387" right above the setup code, which does not open from another computer.

**Suggestion:** Set RETRIEVARR\_HOST=0.0.0.0, RETRIEVARR\_DATA=/data, RETRIEVARR\_SOCKET=/run/retrievarr/worker.sock and RETRIEVARR\_SECRET\_FILE=/secret/master.key as ENV in the image. Do NOT offer them, or RETRIEVARR\_PORT, as template fields: by the checked facts an empty template variable replaces the image's value, and the code then falls back to 127.0.0.1. The CI test must reach the page through the published port, not from inside the container. For 0.0.0.0 or ::, log "http://IP-OF-THE-SERVER:&lt;port from the template&gt;".

**Evidence:** config.ts: "const host = value?.trim() \|\| '127.0.0.1'", and required(env, 'RETRIEVARR\_SOCKET') throws if unset. server.ts:383 logs originOf(config.host, port).

**Second opinion:** real. The code facts are right: readHost defaults to 127.0.0.1, RETRIEVARR\_SOCKET is required, and startWeb logs originOf(config.host, port), so 0.0.0.0 appears in the log. But this is a gap in the specification and not a wrong design. Section 2 already fixes the paths, and the planned start test of both containers would fail at once. Only the useless address in the log would reach users.

</details>

<details>
<summary><b>4.</b> The setup step is not reliably noticed, and the program cannot know the exact command</summary>

**What would happen:** Two promises do not hold. First, Unraid creates a missing folder itself for 99:100 with mode 0777, reduced by an umask that is not known. If it stays writable for all, the worker simply creates its subfolder in it and starts without a word. The outer folder then belongs to nobody, and any container running as 99 that sees appdata can rename or remove the worker's folder. Second, in the container the program sees only /data, not the folder on the server. If appdata is on a pool with another name, a command with a guessed path creates and changes the wrong folder, and the container still does not start.

**Suggestion:** Check the mount point with the existing requireOwnFolder(dataBase), plus a check that others cannot write. The message can give a command without a guessed path, because the container already exists by then: P=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' retrievarr-worker) &amp;&amp; \[ -n "$P" \] &amp;&amp; chown -R 47382:47380 "$P" &amp;&amp; chmod 700 "$P". The same with 47381 for the page. It finds the real path on any pool and also repairs the owner after "New Permissions". Only the container name is assumed, so say that. Test it on Unraid. Do not add the host path as a second template field: it would drift from the real one.

**Evidence:** Checked fact 3 (Helpers.php): missing host paths are created with 0777 minus umask, owner 99:100; the umask is an open point. privateDir(path) in guard.ts checks only the folder that is handed to it, which is join(dataBase, 'worker') in config.ts, not /data itself. No configured value contains the host path.

**Second opinion:** real. Both parts hold. config.ts uses join(dataBase, 'worker'), and privateDir checks only that subfolder. A mount point created by Unraid as 99:100 and writable for all would therefore be accepted silently. Whether it is writable depends on the unknown umask. No setting contains the host path, so "names the exact command" cannot be kept. The security part is weaker than stated: the subfolder is still 0700 with the worker's own user, so others cannot read it. A container running as 99 that sees all of appdata may also be able to rename the folders above, whatever the mount point's owner is. The main harm is behaviour that differs from server to server, and a command with a guessed path.

</details>

<details>
<summary><b>5.</b> "A stolen backup does not reveal the keys" is not true for the usual Unraid backup</summary>

**What would happen:** Appdata Backup saves the appdata of every container, so also that of Radarr and Sonarr. Both keep their own API key in readable form in config.xml there. Whoever steals the backup set gets the same keys from the neighbouring archives. The promise holds only for Retrievarr's own archive. The user pays for it by entering all keys again after every deletion of docker.img, and is given a false sense of security.

**Suggestion:** Write: "A copy of Retrievarr's own data does not reveal the keys. Backups of Radarr and Sonarr contain them in readable form, so protect those." Keep the secret in the volume. It still helps when only Retrievarr's folder is copied or the apps run on another machine, and the price is only entering the keys again, while history and limits stay.

**Evidence:** Radarr's ConfigFileProvider.cs reads and writes the key as plain text (GetValue("ApiKey", ...), SetValue("ApiKey", apiKey)) in its configuration file. Checked fact 3: Appdata Backup writes each container's appdata into its own archive, and the plugin's page mentions no encryption.

**Second opinion:** real. Section 1 promises without limits that a stolen backup does not reveal the API keys. Radarr and Sonarr keep their own key in plain text in config.xml in their appdata, and by the checked facts Appdata Backup saves the appdata of each container, each in its own archive. Whoever steals the whole set has the keys. Nothing in Retrievarr gets weaker by this, but a main goal is worded too strongly. SECURITY-CONCEPT section 6 is already more careful ("a copied database or a backup of the data folder").

</details>

<details>
<summary><b>6.</b> Restoring a backup can lift the emergency stop and forget searches, and the worker starts searching at once</summary>

**What would happen:** The database holds the emergency stop, the switches, the limits and the waiting times. After restoring an older state on the same server, the secret is still in its volume, so the keys open. If the stop was pressed or searching switched off after the backup, that is gone, and searches begin without a password. The searches of the last 24 hours that are missing in the backup do not count any more, so up to one more daily limit is possible. The longer waiting times fall back too. A changed password also becomes the old one again.

**Suggestion:** Describe the restore: stop both containers, restore, start both, open the page and press the emergency stop at once (it needs no password), then check switches and settings before lifting it. Mention that an old password is valid again. I would not build the run number: it must change with every start, it has to be written in two places, and a crash between the two would cause a false stop. If a technical guard is wanted, a marker file for the stop beside the secret, honoured in addition to the database, is simpler and covers the part that matters.

**Evidence:** store.ts: the tables emergencyStop, lanes, searches, spent and attempts are all in worker.db. The Searcher constructor takes the stop from there (searcher.ts:104), and start() begins without asking. searchTimes() counts only stored rows.

**Second opinion:** real. The facts are right: stop, switches, searches and attempts are all in worker.db, and the Searcher takes the stop from there. But returning to the old state is what a restore does. The harm needs a stop or switch-off made after the backup, and the hourly and daily limits still apply. "At once" is not exact either: #examine and plan need a library, and scanner.library(id) is null until the first full check after the start is done.

</details>

<details>
<summary><b>7.</b> The reset command shown on the login page does not work in the image</summary>

**What would happen:** Whoever has forgotten the password sees "bun run reset-login" on the login page. In the planned image this fails in every form: the Unraid terminal has no bun, and docker exec with bun run needs a shell, which distroless does not have. The design mentions a docker exec command but neither its form nor the changed text. The safety switches of the start command do not apply to docker exec either.

**Suggestion:** No new role is needed. With WORKDIR set to the read-only app folder, use: docker exec retrievarr bun src/reset-login.ts. It takes the container's user, its environment (so also RETRIEVARR\_DATA) and the bunfig.toml of the app folder. If the switches should be explicit, add --no-env-file --no-install. Show both commands on the login page, one for Docker and one for running without it, so no detection is needed. Run exactly this command in the CI test of the built image.

**Evidence:** login.js:60 shows el('code', {}, 'bun run reset-login'). package.json defines it as a script, and Bun's documentation says scripts run in bash, sh or zsh on Linux, whichever is found first. The design says "Darin gibt es keine Shell".

**Second opinion:** real. login.js:60 shows "bun run reset-login". That is a package.json script, which needs a shell, and distroless has none. The Unraid terminal has no bun. Section 7 mentions a docker exec command but not its form, and section 8 does not list the text on the login page. One part is overstated: the planned bunfig.toml (env = false, install.auto = "disable") also applies to docker exec if the working directory is the app folder. The proposed "third role" does not help docker exec either, because exec does not go through the entrypoint.

</details>

<details>
<summary><b>8.</b> While the versions do not match, the worker goes on searching</summary>

**What would happen:** On Unraid, updating only one container is normal and can last for weeks. The design blocks changes through the page, but does not say whether searches go on. In the code they do, since the worker does not depend on the page. The user reads "nothing is changed", while files can still be replaced. It is also not laid down that the stop stays outside the version check, or how the page learns the state when the overview no longer fits.

**Suggestion:** Let searches go on and say so in the notice: "Searches continue. Changes are possible again after both containers are updated. The emergency stop works." Pausing would tie the worker to the page for no gain. Keep the request and the answer of search.stop fixed for good. Do not add a version field to the message envelope: it is checked with strict() in server.ts, so a worker that does not know the field would refuse every command, the stop included. Ask for the version with a command of its own or send it as an HTTP header. Test new page with old worker and the reverse, including the stop.

**Evidence:** searcher.ts start() has its own timer. shared/protocol.ts checks every answer; a missing or changed field in overview throws Invalid, so the page knows no state. It does then still show the stop button (app.js:65, name === 'unknown'), but a page that shows only the update notice would not have it.

**Second opinion:** real. The searcher does not depend on the page, so searches go on, and "bis dahin wird nichts geändert" does not say so. That is an unclear sentence, not a fault: the worker keeps its own limits and settings. The design already demands that the emergency stop must work, so the point about a notice page without the button is a warning for the implementation. With the present code, a failed overview leads to the state "unknown", which shows the stop button.

</details>

<details>
<summary><b>9.</b> One health check in the image does not know its role, and the template cannot replace it</summary>

**What would happen:** Both containers use the same image, and an image has only one HEALTHCHECK. The role comes as an argument after the image name, which the check does not see. The obvious way out, --health-cmd in Extra Parameters, does not work without a shell. As a result, one of the two containers would be shown as unhealthy for good.

**Suggestion:** One check program as an exec list. It can read the role from the last argument in /proc/1/cmdline, which also works when Docker's init is process 1. The role file in /tmp is a fine alternative. Page: request /health on 127.0.0.1, and do not count a missing worker as unhealthy. Worker: a GET through the socket, where status 405 already proves that it answers (server.ts). Use an interval of a minute or more, because every check starts a new Bun process. Say in the instructions that Docker does not restart a container for being unhealthy.

**Evidence:** docker/cli opts.go: probe = \[\]string{"CMD-SHELL", copts.healthCmd}. Checked image facts 30 and 31: CMD-SHELL uses /bin/sh, in distroless only the CMD list works.

**Second opinion:** real. The technical facts are right: an image has one HEALTHCHECK, --health-cmd becomes CMD-SHELL, and distroless has no shell. But section 8 item 3 already asks for a check for both roles without a shell. Only the way to find the role is missing. That one container stays unhealthy for good would happen only with a careless implementation, and the CI test would show it.

</details>

<details>
<summary><b>10.</b> The waiting times do not carry over in the move: 14, 30 and 90 days become 7</summary>

**What would happen:** The design says waiting times still follow from what Radarr and Sonarr know. They know only the date of the last search, not how often it was in vain. After the move, everything last searched more than 7 days ago is due again at once, including titles that would have waited for up to 90 days. The limits start at zero as well, so a second daily limit is possible on the day of the move. The memory of which files existed is also gone, so files that are missing at that moment count as ordinary gaps.

**Suggestion:** Correct the sentence: "At least 7 days since the last search are kept. Longer waits start anew, and so do the limits." Add two steps to the move: check that all disks are there before the first check of the library, and switch searching on 24 hours after the last search of the old installation.

**Evidence:** plan.ts datesOf: without an attempt, inARow = 1, so the wait is WAITS\[0\] = 7 days. Calculated with the source for a title searched 8 days ago for the fourth time: due in 82 days with history, due since yesterday without. store.files() is empty before the first check, so #examine finds nothing vanished.

**Second opinion:** real. Confirmed by running datesOf from the source: for a title last searched 8 days ago for the fourth time, it is due in 82 days with the history and has been due for 1 day without it. The limits and the list of known files start empty too. The effect is small in practice: the move follows a short trial run, so few titles can have reached the long waits. A new connection also starts with searching switched off.

</details>

<details>
<summary><b>11.</b> "Server address with port" does not hold for Radarr with its own IP on br0, and the error does not help</summary>

**What would happen:** Many Unraid users give containers their own address on br0. From the bridge network, such an address is normally not reachable as long as "Host access to custom networks" is off. Others type localhost or http://radarr:7878, which leads to the worker container itself or nowhere. In all cases the page shows the same general message, and after ten attempts it blocks for ten minutes. The hint even says to type the address as in the browser, which can be a server name that the container cannot resolve.

**Suggestion:** Add one fixed sentence to addressHint, for all installations and before the first failed attempt: "If Retrievarr runs in Docker: use the IP address of the server, not localhost and not a container name." A fixed text reveals nothing about the network. Put the br0 case in the instructions (use the app's own IP and switch on host access), and add it to the tests in section 11 before promising that it works.

**Evidence:** Checked fact 6: with ipvlan, host and container do not reach each other, and host access is off by default. The fact advises that the connection test should name this cause. words.js addressHint: "Mit Port, so wie du die App im Browser öffnest". connections.ts #contact turns every failure into no\_contact, MAX\_FAILURES = 10.

**Second opinion:** real. Section 6 gives one general rule, but the checked facts say that host and containers do not reach each other over ipvlan and that host access is off by default. For an app with its own IP on br0, the address is also that IP and not the server's. The page hides the reason on purpose (no\_contact), and addressHint says to type the address as in the browser, which can be localhost or a name the container does not know. Whether "Host access to custom networks" alone is enough for a container in the bridge network was not proven by the sources and needs a test.

</details>

<details>
<summary><b>12.</b> With RETRIEVARR_PUBLIC_URL, the IP address and the WebUI button stop working</summary>

**What would happen:** The sentence reads as if the variable added the server name to the IP address. In fact, only the entered address works from then on. Unraid's WebUI button opens the IP address and then shows only the message that Retrievarr does not answer to this name.

**Suggestion:** Write in section 6 and in the description of the variable: "Then only exactly this address works, no longer the IP address. Change the WebUI field of the template to it as well." Leave the code as it is: also accepting the IP address would weaken the check of the origin.

**Evidence:** net.ts isKnownHost: if (publicUrl) return host.toLowerCase() === publicUrl.host. The text in server.ts says the same: "mit RETRIEVARR\_PUBLIC\_URL nur genau die dort eingetragene Adresse".

**Second opinion:** real. Confirmed: with publicUrl set, isKnownHost accepts only publicUrl.host, and isOwnPage accepts only its origin. The sentence in section 6 reads as if the name were allowed in addition. The harm is small, because the page explains it itself (unknownHost in server.ts), and /health is exempt, so a health check by IP still works.

</details>

## Supply chain

| No. | Problem | Weight |
|---|---|---|
| 1 | The design does not ensure that the tested image is the published one | medium |
| 2 | The new image checks do not block merging unless they are wired into 'All checks passed' | low |
| 3 | The approval fails open if the environment 'release' is not set up | medium |
| 4 | 'latest' reaches users before the maintainer can try the published image on Unraid | low |
| 5 | No path for updating the base image, and Bun's version will drift apart | medium |
| 6 | The planned break-in test proves only one of the two separations | low |
| 7 | CI tests its own start options, not the ones users get | medium |
| 8 | A scanner in the required check can block every merge, including the repair | low |
| 9 | The daily scan stops by itself in a quiet project | low |
| 10 | Fixing actions to a commit does not fix what they download | low |
| 11 | Version tags are not protected against being overwritten | low |
| 12 | 'Anyone can check it with one command' is not quite true | low |
| 13 | Claims for arm64 and old processors are not covered by a planned test | low |
| 14 | What is too much for one maintainer | low |

<details>
<summary><b>1.</b> The design does not ensure that the tested image is the published one</summary>

**What would happen:** The design says 'the same checks', then approval, then one job 'loads the image to ghcr.io'. It never says that this is the same image. The obvious implementation rebuilds in the publishing job, so the published bytes were neither tested nor scanned. The obvious repair, passing the image on as a workflow artifact, has a gap too: another job of the same run can replace an artifact. A compromised scanner or test action with only read rights could then swap the image, and the publishing job would attest it as genuine.

**Suggestion:** State the rule 'build once, publish exactly that'. The build job writes an OCI archive with BuildKit provenance and SBOM off, so the digest is a plain image digest. It passes that digest on as a job output. checks.yml is a called workflow, so it must also declare the digest under workflow\_call.outputs, otherwise release.yml cannot see it. Consumers check the digest themselves. Do not rely on 'docker load', which may not keep the digest. Copy the archive with skopeo into a throwaway local registry and start it by digest. The publishing job copies the same archive with 'skopeo copy --all --preserve-digests', compares the registry digest with the job output, then attests. Skopeo is preinstalled on ubuntu-24.04. Keep third-party actions out of the build job as well, because that job is the root of trust.

**Evidence:** docker-fakten supply 12: build-push-action's attestations 'need a direct push; load: true and the docker exporter do not carry them', which pushes towards a rebuild. Supply 24: the index digest can differ between builds. The upload-artifact README shows a second job replacing an earlier artifact with overwrite: true; it names no permission needed for this.

**Second opinion:** real. Section 9 says 'dieselben Prüfungen', then that one job 'lädt das Image'. It never says these are the same bytes. Supply 12 confirms that a locally loaded test image carries no attestations, which pushes an implementer towards a rebuild. The upload-artifact README confirms that overwrite: true deletes an artifact and uploads a new one under the same name. It documents no permission for this, so the swap by another job of the same run is plausible but not demonstrated.

</details>

<details>
<summary><b>2.</b> The new image checks do not block merging unless they are wired into 'All checks passed'</summary>

**What would happen:** The design plans new jobs for every pull request but does not mention the merge rule. In a separate workflow file, or as a job missing from the list, they can fail and the pull request can still be merged. The release and the daily run would skip them as well, because both call checks.yml.

**Suggestion:** One sentence in section 9: the image jobs go into checks.yml and into needs of 'passed', and the number is raised. Publishing stays in release.yml. A small test that compares the job names in checks.yml with the needs list would remove the silent case for good.

**Evidence:** rulesets/main.json requires only the context 'All checks passed'. In checks.yml that job has 'needs: \[types, tests, mutations, simulation, secrets, dependencies, codeql, workflows\]' and checks 'length == 8'. A job in checks.yml that is not in needs is ignored without a message; one added to needs without changing the 8 makes every run fail.

**Second opinion:** real. The code matches: the ruleset requires only 'All checks passed', and that job has a fixed needs list and 'length == 8'. The effect is overstated in two ways. A job placed in checks.yml but left out of needs still makes the called workflow fail, so release.yml ('needs: checks') and daily.yml would stop. Only merging escapes. The release skips the image checks only if they sit in a separate file, and section 9 point 2 already demands the same checks at a version. Forgetting the number 8 fails loudly. It is a wiring note for the implementation.

</details>

<details>
<summary><b>3.</b> The approval fails open if the environment 'release' is not set up</summary>

**What would happen:** The design relies on 'the workflow waits for your approval (environment release)'. The waiting is a repository setting, not part of the workflow. If the environment is missing, GitHub creates it without protection, and the image is published at once. The first public image could go out unapproved, and a public package cannot be made private again. The setting is also not listed as a step anywhere in the design.

**Suggestion:** Keep the setup step: owner as reviewer, only v\* tags, admin bypass off, self-review allowed. The proposed variable proves only that the environment exists, not that a reviewer is set. A repository variable with the same name would also satisfy it. Better: a job before the publishing job, with read rights only, asks the REST API for the environment 'release' and fails unless protection\_rules contains an entry with reviewers. GitHub documents that anyone with read access to the repository can use this endpoint. Try once which token permission it needs.

**Evidence:** GitHub documentation on managing environments: 'the newly created environment will not have any protection rules or secrets configured.' release.yml only says 'Can be limited to certain people in the settings of the repository'. .github holds a ruleset file for main but nothing for the environment.

**Second opinion:** real. Confirmed in GitHub's documentation: a workflow that names a missing environment creates it, and 'the newly created environment will not have any protection rules or secrets configured'. The design promises that the workflow waits, and nothing in the repository ensures it. release.yml already uses this environment and has the same gap. Mitigation: the owner pushes the tag and all checks still run, so this is a lost stop and not an open door for strangers.

</details>

<details>
<summary><b>4.</b> 'latest' reaches users before the maintainer can try the published image on Unraid</summary>

**What would happen:** One approval publishes 0.3.0, 0.3 and latest together. The open points in section 11 (Extra Parameters, named volumes, first use of an empty volume) can only be answered on a real Unraid server, not on a GitHub runner. The first moment the maintainer can pull the image normally is also the moment every user of 'latest' gets it. Withdrawing it is not dependable. The present release has a second stop, a draft that someone must publish; the image would bypass it.

**Suggestion:** Simpler, without a second publishing workflow: before approving, download the image archive of the waiting run, load it on the Unraid server, compare its digest or image ID with the run summary, try it, then approve. Write this down as the approval checklist. Whether the Unraid page starts a locally loaded image without pulling must be tried once. If not, use 'docker create' with the template's options. Tags with a hyphen publish only the exact version, never 0.3 or latest. The two-stage promotion by digest is a good later step once there are many users.

**Evidence:** Section 9 lists the tags without an order. release.yml: 'Prepares a release, but publishes nothing: someone has to press the button.' Supply 8: a public version with more than 5,000 downloads cannot be deleted by the owner. Supply 42 and 43: publishing a draft by hand triggers a workflow, and imagetools create can put a tag on an existing digest without rebuilding.

**Second opinion:** real. The design gives no order for the tags, and the points in section 11 can only be answered on Unraid. But the claim that the first normal pull is the first chance to test is not compelling. The tested image exists as a file before the approval, and a job may wait up to 30 days for it (supply 41). Section 10 also keeps the templates out of Community Applications until the maintainer's own trial, so 'latest' has hardly any users at first. The note on pre-releases is correct: 'v\*.\*.\*' also matches v0.3.0-rc.1.

</details>

<details>
<summary><b>5.</b> No path for updating the base image, and Bun's version will drift apart</summary>

**What would happen:** The base image is pinned by checksum, but the design does not say how it is renewed. A pinned digest receives no fixes by itself. The project has almost no other foreign code, so Bun and its built-in SQLite are the main thing to update. Bun's version would also stand in two independent places: the CI action (with its own checksums) and the Dockerfile. If Dependabot raises only the Dockerfile, all unit, mutation and simulation tests run on a different Bun from the one in the image.

**Suggestion:** As proposed: a docker entry with a cooldown, and a check that the Bun version in the Dockerfile equals the one in action.yml. In addition, run 'bun --version' in the built image and compare it, which also covers a wrong digest behind a correct tag. The Dependabot pull request will then be red until action.yml is raised by hand. Say in the design that this is intended. If a Compose file pins a digest, it needs its own docker-compose entry (image 38).

**Evidence:** dependabot.yml has only the entries github-actions and bun, no docker. The version 1.4.5 and its checksums are plain values in .github/actions/bun/action.yml, with the comment 'change all three values' by hand. Image 37: Dependabot has no security updates for docker. Image 19: SQLite fixes arrive only with a new Bun version. Image 39: a rebuild under the same version tag may not be reported.

**Second opinion:** real. Confirmed. dependabot.yml has only github-actions and bun. action.yml holds 1.4.5 and two checksums as plain values to be changed by hand. The design pins the base image and does not mention renewal. Image 19 and 37 show that SQLite fixes arrive only through Bun and that Dependabot gives no security updates for docker. Users would stay on an old Bun without anyone noticing.

</details>

<details>
<summary><b>6.</b> The planned break-in test proves only one of the two separations</summary>

**What would happen:** Section 2 claims two barriers: the folders are not mounted, and the page would have no rights to them. From inside the normally started page container only the first can be tested, because there is nothing there whose rights could refuse. If the modes or user numbers were wrong, this test would still be green. It would also be green if the attempt itself were broken, for example by a wrong path or because the distroless image has no shell to run it.

**Suggestion:** Keep the four steps but reduce them to one small probe script, started with bun as the entrypoint. As 47381 with the worker's folders mounted on purpose it must get EACCES (not ENOENT). As 47382 the same probe must succeed. Run the socket deletion and replacement attempt in the real page container. Check with docker inspect that the two running containers have different user numbers, and read CapEff and NoNewPrivs from /proc.

**Evidence:** The table in section 2 says '/secret: nicht eingebunden' for the page. Section 8, point 5 makes the page refuse to start if it can see the worker's data or secret, so the normal start cannot be used to test the second barrier. Section 3: no shell in the image.

**Second opinion:** real. The core is right: in the real page container the worker's folders do not exist, so the test cannot show that rights would also refuse. Two limits. The claim that the test stays green with wrong modes or user numbers ignores the start checks: privateDir in src/shared/guard.ts closes an open folder or refuses to start, and refuses a folder of another user. What remains uncaught is mainly both containers running under the same user number. Also, the socket folder is mounted in the page container, so deleting or replacing the socket can be tested there. The first and stronger barrier is tested as designed, so this is a gap in the proof, not in the separation.

</details>

<details>
<summary><b>7.</b> CI tests its own start options, not the ones users get</summary>

**What would happen:** The hardening will exist at least three times: in the CI commands, in the Compose file and in ExtraParams of the two Unraid templates. The image cannot enforce read-only, dropped capabilities or the limits itself. If one option is missing or mistyped in a template, all planned tests stay green and the users run without it. Section 11 tests the templates once by hand, which does not protect later changes.

**Suggestion:** Split it into a cheap and a real part. (1) An ordinary Bun test reads compose.yaml and both XML files and compares user, ExtraParams, role, ports and mounts with one required list. This also proves that the page template never names the worker's data or secret. (2) The container test starts from compose.yaml and once with the ExtraParams text from the XML, then checks docker inspect. The replica apps can stay unchanged if they run in a helper container that shares the worker's network ('--network container:retrievarr-worker'), because 127.0.0.1 is then the same. The route over the bridge network stays a manual test on Unraid.

**Evidence:** Section 4 lists the options as docker flags; section 10 offers two templates and one Compose file. Unraid facts: ExtraParams is inserted into docker create as text. Nothing in section 9 reads the templates or the Compose file.

**Second opinion:** real. Nothing in section 9 reads the Compose file or the templates, and the image cannot enforce read-only, dropped capabilities or limits on itself. A missing option in a template would reach users unnoticed. dev/fake-arr.ts does listen only on 127.0.0.1 (line 227), so a worker in a bridge network cannot reach it.

</details>

<details>
<summary><b>8.</b> A scanner in the required check can block every merge, including the repair</summary>

**What would happen:** The design does not say when the scan fails. With the default of scan-action a newly published medium flaw in glibc, for which no fix exists, turns every pull request and every release red although nobody changed anything. With only one required check and an empty bypass list there is no way around it except changing the workflow or the ruleset. That trains the maintainer to switch the check off.

**Suggestion:** Fail only for high or worse with an available fix, as proposed, which also fits rule 18 ('A known critical vulnerability stops the build'). Allow exceptions in a reviewed file with a reason, explicitly for the case 'fixed in Debian, not yet in oven/bun'. An expiry date would need a small check of our own, as no built-in expiry was verified. Pull requests that do not touch the Dockerfile could only report, while the release and the daily run fail.

**Evidence:** Supply 30: scan-action fails 'from severity medium' by default; recommended is severity-cutoff: high with only-fixed: true. rulesets/main.json: 'bypass\_actors': \[\] and only 'All checks passed' is required.

**Second opinion:** real. The design names no threshold, and scan-action's defaults are severity-cutoff medium and only-fixed false. 'Including the repair' is overstated: a pull request runs its own version of checks.yml, so one that raises the base image, changes the threshold or adds an exception can turn itself green. It costs the maintainer time but does not harm users. The proposed threshold does not fully solve it: a fix may exist in Debian while oven/bun has not rebuilt its image, and without a package manager in distroless there is then nothing to raise.

</details>

<details>
<summary><b>9.</b> The daily scan stops by itself in a quiet project</summary>

**What would happen:** The daily scan matters most when nobody is working on the code, and that is when GitHub switches it off. In addition, a scan of a two-platform image does not by itself cover both platforms, and the job fails every day until a first image exists.

**Suggestion:** One sentence on the limit, plus: check at each release that the daily workflow is still enabled. Scan each published platform by its digest, add the job after the first publication, and state that a finding leads to a new patch version.

**Evidence:** GitHub documentation on events: 'In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days.' Supply 30, correction: scan-action has no platform input; each platform's digest must be scanned.

**Second opinion:** real. GitHub's documentation confirms the 60-day rule for public repositories. It already applies to the present daily.yml, so it is not new with the image, but section 9 point 6 promises 'Täglich' without the limit. scan-action's inputs list no platform. The point about failing before the first image is only an order of work.

</details>

<details>
<summary><b>10.</b> Fixing actions to a commit does not fix what they download</summary>

**What would happen:** The design argues with the attack on Trivy but does not carry the lesson over to its own actions. Pinning scan-action by commit still lets it load an install script and a Grype binary during the run, with no checksum written down in this repository. The publishing job is the most sensitive place: packages: write, id-token: write and attestations: write together let any action in it publish and certify a foreign image.

**Suggestion:** Fetch Grype with a fixed checksum as with gitleaks. Its vulnerability database is still loaded fresh, which is unavoidable. In the publishing job use only actions/download-artifact and actions/attest. Login and copy work with the preinstalled skopeo and GITHUB\_TOKEN, so no login action is needed. Keep contents: write in a separate job, and use no build cache for releases.

**Evidence:** Supply 26: a commit pin 'protects only the first level'. scan-action's action.js runs https://raw.githubusercontent.com/anchore/grype/&lt;version&gt;/install.sh and compares no checksum in its own code. The present workflows already do it better: gitleaks and actionlint are downloaded with a fixed SHA256.

**Second opinion:** real. The principle is right and matches supply 26, and the present workflows already pin gitleaks and actionlint by SHA256. One proof is misleading: Grype's install.sh does compare a SHA-256, but against a checksums.txt that it downloads as well, and it checks that file's signature only with -v. So it catches a damaged download, not a replaced release. A scan job with read rights only limits the harm, provided the published digest is checked independently.

</details>

<details>
<summary><b>11.</b> Version tags are not protected against being overwritten</summary>

**What would happen:** The design records that tags can be overwritten and puts the checksum into a file, but nothing prevents an accidental overwrite. Rerunning the release workflow, or moving the git tag, would replace 0.3.0. The checksum file is only dependable if the release itself cannot be changed.

**Suggestion:** As proposed. When asking the registry for the tag, only a clear 'not found' may count as free. Any other error must stop the job, with a deliberate exception for the very first push, when the package does not exist yet. The same digest may pass, so an interrupted run can be repeated. Attach the digest file to the draft before publishing, because an immutable release accepts no files afterwards.

**Evidence:** Supply 36: ghcr.io has no immutable tags; advice there: 'let the workflow stop if the version tag already exists'. Supply 37 and 38: immutable releases and tag rulesets exist but must be switched on. rulesets/main.json has 'target': 'branch' only.

**Second opinion:** real. The design itself records that tags can be overwritten and answers only with a checksum file. Supply 36 to 38 confirm that stopping on an existing tag, immutable releases and tag rulesets are available measures, and rulesets/main.json covers only branches. Partly mitigated: release.yml already requires that the tag equals the version in package.json and lies on main.

</details>

<details>
<summary><b>12.</b> 'Anyone can check it with one command' is not quite true</summary>

**What would happen:** Checking image and SBOM takes two different commands, plus the gh program and, according to the manual, a login to the registry. The simple command also accepts an attestation from any workflow of the repository, not only from the release workflow. Unraid checks none of this when it updates, so the attestation protects only those who check by hand.

**Suggestion:** Correct the sentence: one command for the origin of the image, with --signer-workflow for release.yml, and a second one for the SBOM if it is attested. Add that nothing checks this automatically during an update on Unraid as far as known. Try the command once without a login before documenting that step. Use actions/attest directly with create-storage-record: false.

**Evidence:** Supply 19: 'The user must be logged in to the registry' and 'an SBOM check needs --predicate-type'. Supply 20: recommend --signer-workflow, 'so an attestation from another workflow in the repository is not accepted'.

**Second opinion:** real. Supply 19 and 20 confirm that the SBOM check needs its own --predicate-type and that --signer-workflow is needed to exclude other workflows of the repository. Whether a public image really needs a login is open in the facts, so the design should not claim it either way. That Unraid does not check attestations is plausible, but the supplied facts do not state it.

</details>

<details>
<summary><b>13.</b> Claims for arm64 and old processors are not covered by a planned test</summary>

**What would happen:** The design promises arm64 and processors without AVX2 but does not say on which machines the image is tested. The present CI uses only amd64 runners, and its Bun action knows only the x64 checksums. An arm64 image would then be published without ever having been started. The statement about AVX2 rests on Bun's documentation alone.

**Suggestion:** Run the same container test on the free ubuntu-24.04-arm runner. The Bun action needs no arm64 checksum for this if the test script runs with the Bun inside the image. Publish arm64 only if that job passes. For processors without AVX2 write 'laut Bun, von uns nicht geprüft'.

**Evidence:** checks.yml uses only ubuntu-24.04 and windows-2025. action.yml has the values LINUX (bun-linux-x64) and WINDOWS (bun-windows-x64) only. Image facts, open points: no confirmed report for 1.4.5 on a specific old processor. Supply 9: free ubuntu-24.04-arm runners exist.

**Second opinion:** real. checks.yml uses only ubuntu-24.04 and windows-2025, and the Bun action knows only x64 checksums. The design does not say that arm64 is started anywhere before publication. The facts list the old-processor claim as resting on documentation, with no confirmed report for 1.4.5.

</details>

<details>
<summary><b>14.</b> What is too much for one maintainer</summary>

**What would happen:** Some parts cost upkeep and bring little for this project. arm64: doubles build, test and scan and is the only reason for merging two images into one index, which is also the hardest step for 'tested equals published'. The main target does not need it. A separately attested SBOM: the program has no runtime dependencies, so the list holds little more than Bun and a few Debian packages. Extra cosign signatures or promised reproducible builds would also be too much; the design rightly does not plan them.

**Suggestion:** No change is required. If the owner wants a smaller first version, starting with amd64 only is a legitimate choice, but it is his decision and not a flaw. If arm64 stays, build both platforms in one call with COPY only (owner and mode through COPY --chown and --chmod) and pass on one archive with one index digest.

**Evidence:** Unraid facts, 8: 'For Unraid amd64 is enough; arm64 serves only other home servers.' SECURITY-CONCEPT.md, rule 18: 'No runtime dependencies'. Supply 16: attesting an SBOM needs a separate file and step. Rule 19 in SECURITY-CONCEPT.md does promise an SBOM, so dropping its attestation needs a change there.

**Second opinion:** refuted. This names no defect. It is a preference about scope, and its main argument does not hold. The image only copies TypeScript files onto a ready base image that has no shell, so the final stage needs no RUN step. One buildx call for both platforms can then produce one index in one archive, without emulation and without a separate merge job. That removes 'the hardest step', and arm64 costs one more test job on a free runner plus a second scan. Dropping the SBOM attestation saves one step but weakens what rule 19 in SECURITY-CONCEPT.md announces ('Signed images and SBOM come with the Docker image'). The fact that Unraid needs only amd64 does not make arm64 wrong, since the design also targets other systems.

</details>
