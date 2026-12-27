# Round 17: version 0.3 with its containers

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions: the program in a container, whether it would run on real Docker, and the workflows on GitHub.

|  |  |
|---|---|
| Start | Dec 27, 09:52 (CET) |
| Duration | 10 min |
| Findings | 17, of which 17 were justified |
| Agents | 6, 0:25 h in total |
| Reasoning | level medium, 0:08 h of pure thinking time |
| Tool calls | 137 |
| Prompts | [prompts/round-17](../../prompts/round-17/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Program and checks

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | When the rights of the socket folder change, the worker goes on searching, cannot be reached by the emergency stop, and counts as healthy | medium | confirmed |
| 2 | The group is never checked: a worker started with --user=47382 runs and searches, but the page cannot reach it | medium | confirmed |
| 3 | The repair command recursively takes over whatever folder was mounted, for example the whole appdata | medium | confirmed |
| 4 | After 'chown -R' to another user, the message claims a first start and leaves out the warning | medium | confirmed as **low** |
| 5 | With a proxy set in Docker, the page is reported as unhealthy although it works | low | confirmed |
| 6 | docker stop is ignored while the program is still starting | low | confirmed |
| 7 | reset-login in the container advises a setting that is ignored there | low | confirmed |

<details>
<summary><b>1.</b> When the rights of the socket folder change, the worker goes on searching, cannot be reached by the emergency stop, and counts as healthy</summary>

**Place:** src/container.ts:110-150 (checkRights), src/worker/server.ts serveCommands timer, src/container.ts:205-214 (isHealthy)

**What happens:** The check every minute covers /data and /secret but not /run/retrievarr. If that folder gets another owner or becomes writable for the group or others, the page refuses to use it (requireFolderOf with workerUser), so the emergency stop no longer gets through. The worker notices the same condition, but only logs socket\_lost each minute and keeps searching. This is the state that the comments in server.ts describe as the reason to end the worker when a second one takes the socket. After a restart the worker refuses with only 'The folder /run/retrievarr belongs to another user.' and names no repair command, although the head of container.ts promises one. The trigger is a change of rights on the volume, or a host folder used in its place, so it is not the default path.

**Evidence:** Experiment pruefung17/x2.ts with serveCommands, WorkerClient, checkRights and isHealthy, rights simulated. With the run folder at 99/0777, and also at 47382/0770: worker log 'socket\_lost', checkRights passes, leave called 0 times, isHealthy('worker') = true, search.stop from the page = WorkerGone. Before the change the same stop returned {changed:true}. On Linux, whether health stays true depends on the new mode still letting the worker reach the socket.

**Suggestion:** Check places.run in checkRights for the worker (owner 47382, no write for group or others) at the start and every minute, and end the worker if it fails. Name a repair command of its own for it: chown 47382:47380 and chmod 710, not the go= of repairOf, which would lock the page out.

**Second opinion (confirmed):** Reproduced in a fresh copy (pruefung17/gegen-b/y1.ts, rights simulated on Windows). Before the change, search.stop returned {changed:true}. With the run folder at 99/0777 the page gets WorkerGone, the worker logs only socket\_lost, leave is called 0 times, checkRights passes and isHealthy('worker') is true. In the code, checkRights never looks at places.run, and the catch in the serveCommands timer only logs. The emergency stop does break, but only after somebody changes the rights on the volume or uses a host folder. The default is a named volume with the right owner, and stopping the worker container still works, so medium and not high.

**Suggestion of the second opinion:** Do it in checkRights in container.ts, not in the timer of serveCommands: test/unwritable.test.ts ('is never taken through a folder of someone else') requires that the worker without containers survives this state and renews its socket. For the role 'worker' only, call requireFolderOf(places.run, USERS.worker), and turn its error into a message with a command of its own, not recursive: chown 47382:47380 "$P" &amp;&amp; chmod 710 "$P". The existing watch then ends the worker within a minute. Do not add the check to the page: it should stay up and say that the worker is gone. Add a test with 99/0777 and 47382/0770.

</details>

<details>
<summary><b>2.</b> The group is never checked: a worker started with --user=47382 runs and searches, but the page cannot reach it</summary>

**Place:** src/container.ts:38-46 (ownRole)

**What happens:** ownRole compares only the uid, although its message demands 47382:47380. Without the group part Docker uses group 0. The socket then belongs to group 0 with mode 0660, so the page (47381:47380) gets EACCES on connect, while the worker starts, resumes searches that were switched on, and reports itself healthy. The emergency stop does not get through. The same omission on the page (--user=47381) keeps it out of the 0710 folder. The page only says that the worker does not answer. The shipped compose file and templates set the group correctly; this hits people who edit the options or type docker run themselves.

**Evidence:** container.ts:40-42 uses only system.me() = getuid; a search for getgid in src, dev/check-image.ts and test/image.test.ts finds nothing. Experiment x4.ts: uid 47382 with getgid() = 0 gives role 'worker' without an error. Dockerfile reference, USER: without a group the process runs with the root group. connect() needs write permission on the socket file (docker-fakten, runtime 8 and 9). The complete chain was not run on Linux.

**Suggestion:** Also require process.getgid() === GROUP in ownRole, with the message that is already there.

**Second opinion (confirmed):** ownRole reads only system.me() (getuid), and getgid occurs nowhere in src, dev or test. Its own message demands uid:gid. Without a group in --user, Docker uses group 0 for a number that is not in /etc/passwd. The socket then gets group 0 with mode 0660, and the page (47381:47380) is neither owner nor group, so it cannot connect. Nothing in the code corrects the group. The shipped compose file and templates are right. It needs an edited option, and searches must have been switched on earlier, because only the page can do that. The Linux chain follows from the documented rules and was not run.

**Suggestion of the second opinion:** Add group: () =&gt; process.getgid?.() to the system object in guard.ts, so that tests can replace it as they do with me, and require system.group() === GROUP in ownRole. Show uid:gid in the message instead of the uid alone. The existing ownRole test then has to set the group as well. Add --user=47382 without a group as a case to dev/check-image.ts.

</details>

<details>
<summary><b>3.</b> The repair command recursively takes over whatever folder was mounted, for example the whole appdata</summary>

**Place:** src/container.ts:97-98 (repairOf), 134-136 (checkRights)

**What happens:** If someone enters /mnt/user/appdata, or the parent folder retrievarr, as Data by mistake, the folder belongs to 99 or root and holds no web.db. The program then says 'Before the first start, run this command' and gives chown -R plus chmod -R u=rwX,go= for that whole folder. Run as root, this locks other containers out of their data. With the parent folder it also hands the worker's folder to the user of the page. The program can see that other things are in the folder, but does not mention it.

**Evidence:** Experiment x3.ts: folder with plex, radarr, sonarr and retrievarr in it, uid 99, mode 0777. checkRights('web') prints 'Before the first start, run this command on the server' with '... chown -R 47381:47380 "$P" &amp;&amp; chmod -R u=rwX,go= "$P"', without any warning. FILES are the only names looked at; the comment in line 32 says other files are none of our business.

**Suggestion:** If the folder contains anything other than the program's own files, do not offer the command. Say that this looks like the wrong folder and that Retrievarr needs an empty one of its own. Alternatively, limit the command to the folder itself and the known files, without -R.

**Second opinion (confirmed):** Reproduced: a data folder with plex and radarr in it, owner 99, mode 0777, gives 'Before the first start, run this command' with chown -R and chmod -R u=rwX,go= and no word about the other content. namesIn has read those names, but the filter by FILES drops them. Run as root on a wrongly chosen appdata, this changes owner and rights of the data of all other containers. It takes a wrong path first, but the program itself recommends the harmful step.

**Suggestion of the second opinion:** Do both. (1) If the listing shows anything that is not one of the program's own files, print no command, and say that this looks like the wrong folder. (2) Make the command itself harmless, because the program cannot see into a folder that it may not list: no -R, only the folder and the known files, for example find "$P" -maxdepth 1 \( -path "$P" -o -name 'web.db\*' \) -exec chown 47381:47380 {} + -exec chmod u=rwX,go= {} + (worker.db\* or master.key for the others). The program creates no subfolders there, so -R is not needed. The second part alone is not enough: it would still close the top folder of appdata to everybody else.

</details>

<details>
<summary><b>4.</b> After 'chown -R' to another user, the message claims a first start and leaves out the warning</summary>

**Place:** src/container.ts:101-107 (namesIn), 120-136

**What happens:** A folder in use has mode 0700. After a plain chown -R nobody:users on appdata it is 99 with mode 0700, so the program cannot list it. namesIn turns that error into an empty list, and the folder counts as new. The user reads 'Before the first start ...' even if the minute check has just ended a running program. Missing is that others may have read or changed the data, that settings and emergency stop should be checked, and for the page that the login should be reset. On Unraid most containers run as 99 and could have read it, if the folder was mounted there. The test and check-image.ts only cover the case with opened modes (a+rwX), where listing still works.

**Evidence:** namesIn has 'catch { return \[\]; }', and stop(place, existing.length === 0) derives 'new' from it. Experiment x2.ts, last part: folder 99/0700 whose listing fails gives 'belongs to another user or is open to others. Before the first start, run this command on the server.' The listing error was simulated with a missing path, which reaches the same catch as EACCES.

**Suggestion:** Tell 'empty' from 'cannot be listed'. If the listing fails, or if the check runs in watch, use the text with the warning, for example: 'If Retrievarr has run with this folder before, others may have been able to read or change it ...'.

**Second opinion (confirmed as low):** Confirmed in the code and by experiment: namesIn turns every error into \[\], and stop(place, existing.length === 0) then says 'Before the first start'. A listing that fails with uid 99 and mode 0700 gave exactly that text. Low instead of medium: the program still stops, and the command still repairs the folder. Only the text is wrong and the advice to check settings and reset the login is missing. It also needs a chown without a chmod. The case expected on Unraid, 'New Permissions', opens the modes, so listing works and the right warning appears.

**Suggestion of the second opinion:** Let namesIn return null if the folder cannot be listed, and use a conditional text for that: 'If Retrievarr has already run with this folder, others may have been able to read or change it ...' plus the advice for the role. This is also right for a new root folder with mode 0700, which cannot be listed either. A separate flag for the check every minute is not needed then.

</details>

<details>
<summary><b>5.</b> With a proxy set in Docker, the page is reported as unhealthy although it works</summary>

**Place:** src/container.ts:205-214 (isHealthy), 222-223 (main)

**What happens:** Docker passes the proxies from \~/.docker/config.json to new containers as HTTP\_PROXY and http\_proxy, and does not set NO\_PROXY by itself. boot() removes these variables through keepRequestsPrivate, but the health command does not go through boot. Its request to 127.0.0.1:7387 therefore goes to the proxy and fails. The container of the page stays 'unhealthy', and tools that restart unhealthy containers would restart it again and again. The check of the worker through the socket is not affected.

**Evidence:** Experiment x1.ts with a running server: without a proxy 'web true worker true'; with HTTP\_PROXY=http://127.0.0.1:9 and also with http\_proxy 'web false worker true'. Docker documentation 'Use a proxy server with the Docker CLI' confirms the automatic variables.

**Suggestion:** Call keepRequestsPrivate() in main before the health check, and test it with HTTP\_PROXY set.

**Second opinion (confirmed):** Reproduced on Bun 1.4.5 with HTTP\_PROXY=http://127.0.0.1:9: isHealthy('web') is false while the server is running, and true after keepRequestsPrivate() in the same process. main calls isHealthy without boot, so the variables are still there. Only people with proxies in the Docker client configuration or in the container settings are affected, and the page itself works.

**Suggestion of the second opinion:** The proposed fix works, as tested. Simplest is to call keepRequestsPrivate() once at the top of main in container.ts, so that it holds for all four words. The second call in boot does no harm and is still needed for the way without containers. Test it through the real command 'health' in a process of its own with HTTP\_PROXY set, not only through isHealthy.

</details>

<details>
<summary><b>6.</b> docker stop is ignored while the program is still starting</summary>

**Place:** src/shared/boot.ts:10-15

**What happens:** The signal handlers are installed only after start() is done. As process 1, a program without a handler does not receive SIGTERM, and neither compose.yaml nor the templates use an init. A stop during loading or during the up to 3 seconds in requireFreeSocket is lost: the container starts anyway, may start a search, and is killed after Docker's grace period of 10 seconds instead of ending in order. The window is short in a normal start.

**Evidence:** Experiment x5.ts: while boot waits for start(), process.listenerCount('SIGTERM') is 0, afterwards 1. docker-fakten, image 32 and 33: process 1 receives only signals with a handler, and Bun adds none by itself. The effect in a container was not run.

**Suggestion:** Install the handlers before 'await start()'. As long as nothing runs yet, they call process.exit(0) directly; afterwards they stop the program first.

**Second opinion (confirmed):** Reproduced: listenerCount('SIGTERM') is 0 while boot waits for start() and 1 afterwards. As process 1, a program without a handler does not get the signal, and neither compose.yaml nor the templates set an init. The window is the import plus up to 3 seconds in requireFreeSocket, and that long only if something takes the call and does not answer. The result is a stop after 10 seconds by SIGKILL. The effect in a container was not run.

**Suggestion of the second opinion:** The proposed fix is right and small: let running be undefined at first, install the handlers before 'await start()', and have them call running?.stop() and then process.exit(0). startWorker itself runs without a pause, so no half-started state has to be cleaned up. An init is not needed for this. Test: send the signal while start() is waiting, and expect that the program ends with 0 and that nothing was started.

</details>

<details>
<summary><b>7.</b> reset-login in the container advises a setting that is ignored there</summary>

**Place:** src/reset-login.ts (resetLogin), called from src/container.ts:228

**What happens:** If no login exists yet, the message says 'If Retrievarr runs with RETRIEVARR\_DATA, set it here as well.' In the container the place is fixed: reset-login does not read the variable there, and if a user sets it for the container, the container refuses to start.

**Evidence:** container.ts:228 always passes PLACES.data and calls neither readFree nor refuseUnknown. container.ts:48-52 refuses RETRIEVARR\_DATA for both roles with 'cannot be set in the container'. The text in resetLogin is the same for both ways.

**Suggestion:** Add the sentence about RETRIEVARR\_DATA only in the usual way without containers. In the container, say that the account has not been created yet and that the setup code is in the log of the page.

**Second opinion (confirmed):** Reproduced: resetLogin on a folder without a login gives 'If Retrievarr runs with RETRIEVARR\_DATA, set it here as well.' container.ts always passes PLACES.data and does not read the variable for this word, and readFree refuses it at the start of the container. So the advice cannot help there, and if it is followed in the container settings, the page no longer starts.

**Suggestion of the second opinion:** Keep one neutral sentence in resetLogin ('Nothing was reset. There is no login in ...') and take the hint as a second parameter. src/reset-login.ts passes the sentence about RETRIEVARR\_DATA, and container.ts passes: 'If no account has been created yet, the setup code is in the log of this container.'

</details>

## On real Docker

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | "and the first one still answers" reads an old health status, so it cannot fail | medium | confirmed |
| 2 | "a worker whose data was opened to everyone ends" only looks for the message, not for the end | medium | confirmed |
| 3 | "has every protection" does not compare read-only mounts, tmpfs options or the restart policy | low | confirmed |
| 4 | "the key is in no file" does not search the two volumes | low | confirmed |

<details>
<summary><b>1.</b> "and the first one still answers" reads an old health status, so it cannot fail</summary>

**Place:** dev/check-image.ts:232 (isUp, line 55)

**What happens:** After a second worker was started on the same socket, the check only asks docker inspect for State.Health.Status. Docker keeps 'healthy' until three probes in a row have failed, and the image probes every 60 seconds. If the second worker had deleted or taken over the socket and the first one could no longer be reached, the claim would still pass. This is the only check on real Docker that the emergency stop still reaches the first worker. Right afterwards checkTrouble kills and restarts the worker, which would hide the damage.

**Evidence:** Dockerfile:27 has --interval=60s --retries=3. moby v28.0.4 daemon/health.go sets Unhealthy only when FailingStreak &gt;= retries, and uses the probe interval once the status is healthy. So a dead socket shows up after two to three minutes, while line 232 runs directly after line 231. Lines 238 and 242 then run docker kill and docker start on the worker.

**Suggestion:** Ask the worker itself: claim that (await page.post('overview')).status === 200 and that its connection has the known id (pass page and id to checkSeparation). In addition, compare the inode of /run/retrievarr/worker.sock before and after.

**Second opinion (confirmed):** Not refuted. isUp (line 55) only reads State.Health.Status. moby v28.0.4 daemon/health.go leaves the status 'healthy' until FailingStreak &gt;= retries. The image has interval 60s and retries 3, so the claim right after line 231 cannot see a dead socket. checkTrouble then runs docker kill on the worker and expects 'worker\_gone', which a broken socket would also give, so the damage stays hidden.

It is a hole in the check, not in the product. The refusal text of line 231 is thrown in requireFreeSocket before clearOldSocket can delete anything (src/worker/main.ts:37-38). test/container.test.ts, 'two workers with one socket', also sends a real search.stop to the first worker after the second was refused. The reviewer's 'only check' is therefore true only for real Docker with real volumes. Medium holds only because this claim proves nothing.

**Suggestion of the second opinion:** One line, with no new parameters and no inode comparison. Use the same fresh probe as line 241, but for the worker: claim('and the first one still answers', (await run(\['docker', 'exec', NAMES.worker, 'bun', 'src/container.ts', 'health'\])).code === 0). It opens a new connection through the socket path at that moment. The second container has already ended with code 1 (refused() checks that), so only the first worker can answer. The inode and the connection id add nothing. If the way from the page should be covered too, pass `page` in and also claim (await page.post('overview')).status === 200.

</details>

<details>
<summary><b>2.</b> "a worker whose data was opened to everyone ends" only looks for the message, not for the end</summary>

**Place:** dev/check-image.ts:255

**What happens:** The claim passes as soon as the text is in the log. watch() prints that text before it calls end(). A worker that reports the open folder and goes on running with the opened keys would pass. The docker restart in line 258 then hides that it never ended.

**Evidence:** src/container.ts:170-171 runs print(...) first and end() after it. Experiment: watch() with an end() that does nothing. The process stayed alive and the condition of line 255 was true. The unit test in test/container.test.ts also uses a replacement for end(), so the real stop() plus process.exit(1) in run() is not proven anywhere.

**Suggestion:** Note State.StartedAt of the worker before the chown and wait until inspect shows RestartCount &gt; 0, or a different StartedAt, or a state other than running. Check the message as well.

**Second opinion (confirmed):** Not refuted. src/container.ts:170-171 prints first and calls end() afterwards, and line 255 only searches the log. I ran watch() with an end() that does not end anything: the condition of line 255 was true and the process went on running. The unit test ('ends as soon as a check fails') also passes a replacement for end(), so running.stop() plus process.exit(1) in run() is proven nowhere. Line 258 (docker restart) would hide a worker that never ended.

The product code itself looks correct. Only the claim 'ends' is unproven.

**Suggestion of the second opinion:** RestartCount alone is enough. compose.yaml sets restart: unless-stopped, moby raises RestartCount only when a container ended by itself and is restarted (daemon/monitor.go), and a manual start resets it to 0. Before the chown: const before = (await inspect(NAMES.worker)).RestartCount. Then wait until (await inspect(NAMES.worker)).RestartCount &gt; before and the log includes the message. StartedAt and State are not needed. This also proves that the restart policy works on real Docker.

</details>

<details>
<summary><b>3.</b> "has every protection" does not compare read-only mounts, tmpfs options or the restart policy</summary>

**Place:** dev/check-image.ts:69-71, claim in line 85

**What happens:** Only the destinations of the mounts and the path of the tmpfs are compared. A page whose /run/retrievarr is mounted writable, or a /tmp without noexec, nosuid and nodev, passes as having every protection. The attempts in checkSeparation do not notice a missing :ro either, because the folder rights alone already give EACCES or EPERM. test/image.test.ts compares the text of the files, but what Docker made of it is what this function promises to check.

**Evidence:** Line 71 maps Mounts to Destination and drops RW. Line 69 uses Object.keys(HostConfig.Tmpfs) and drops the options. HostConfig.RestartPolicy is not read. Line 206 accepts EACCES, EPERM and EROFS alike: without :ro, unlink and create in a 0710 folder of another user give EACCES, and chmod gives EPERM.

**Suggestion:** Compare `${Destination}:${RW}` for the mounts and the whole HostConfig.Tmpfs object. Compare RestartPolicy.Name for compose.yaml only, since the Unraid templates set none.

**Second opinion (confirmed):** Confirmed for the mounts and the tmpfs. Line 71 keeps only Destination and line 69 only the keys of HostConfig.Tmpfs, so a writable /run/retrievarr in the page, or a /tmp without noexec, passes as 'every protection'. The attempts do not notice a missing :ro, because line 206 accepts EACCES and EPERM as well as EROFS. missingProtection() in the program does not look at either of them.

Low, because test/image.test.ts fixes the exact text of compose.yaml and of both templates, and the folder rights still stop the page without :ro. The restart policy is not a protection, so leaving it out does not make this claim false.

**Suggestion of the second opinion:** Compare mounts as `${Destination}:${RW}`: web \['/data:true', '/run/retrievarr:false'\], worker \['/data:true', '/run/retrievarr:true', '/secret:true'\]. Compare temporary: HostConfig.Tmpfs with { '/tmp': 'rw,noexec,nosuid,nodev,size=16m' }. Compose splits the entry at the first colon and passes the rest on unchanged (pkg/compose/create.go), so one expected value fits compose.yaml and the templates. Leave RestartPolicy out here. The RestartCount check from the second finding proves it by behaviour, and only where it is set.

</details>

<details>
<summary><b>4.</b> "the key is in no file" does not search the two volumes</summary>

**Place:** dev/check-image.ts:189-190

**What happens:** grep searches only the temporary folder with data/web and data/worker. The volumes retrievarr-secret and retrievarr-run lie under the Docker root. An API key written there in plain text, for example into the volume that the page also mounts, would not be found, although the claim says no file.

**Evidence:** The command is grep -rl KEY home, and compose.yaml:48-49 mounts 'secret' and 'run' as named volumes, which are stored in /var/lib/docker/volumes/&lt;name&gt;/\_data and not below home.

**Suggestion:** Get the mount points with docker volume inspect -f '{{.Mountpoint}}' for each name in VOLUMES and pass them to the same sudo grep. Add -D skip so that grep does not stumble over the socket.

**Second opinion (confirmed):** Not refuted. Line 189 searches only `home`. compose.yaml puts 'secret' and 'run' into named volumes, which lie under the Docker root and not below home. A key in plain text there would not be found. In an experiment with grep -rl, a leak outside the searched folder gave code 1, which the claim counts as success. With the second folder added it gave code 0.

Low: nothing in the code writes the key there. Only the claim is wider than the search.

**Suggestion of the second opinion:** const places = (await docker('volume', 'inspect', '--format', '{{.Mountpoint}}', ...VOLUMES)).trim().split('\n'); then run(\['sudo', 'grep', '-rl', KEY, home, ...places\]). One call takes both names. -D skip is not needed, because GNU grep already skips sockets and devices that it meets while searching with -r. A wrong path gives code 2, so the existing hits.code === 1 fails loudly instead of passing. Do not search the whole Docker root: the command line of the stand-in Radarr contains KEY and is stored in its container configuration, so that would always give a hit.

</details>

## Workflows

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Every release after the first one stops, because the text for a missing version is never 'manifest unknown' | medium | confirmed |
| 2 | A beta is prepared as a normal release and can become 'Latest' | low | confirmed |
| 3 | The test 'no check can fail without blocking the merge' misses the two simplest ways | low | confirmed |
| 4 | With the containerd image store the release breaks after the version was already pushed | low | confirmed |
| 5 | Repeating an older release moves 'latest' back | low | confirmed |
| 6 | The two variables that the first publication needs are explained nowhere in this copy | low | confirmed |

<details>
<summary><b>1.</b> Every release after the first one stops, because the text for a missing version is never 'manifest unknown'</summary>

**Place:** .github/workflows/release.yml:88-94

**What happens:** The step takes a version as free only if the output of 'docker manifest inspect' contains 'manifest unknown'. Docker 28.0.4, the version on ubuntu-24.04, swallows that answer of the registry and prints 'no such manifest: ghcr.io/...'. So v0.3.1, v0.4.0-beta.1 and every later new version end here with exit 1, after the approval. The only way on is FIRST\_IMAGE=yes, and that lets every other error count as free too (network, no rights), which is exactly what the comment rules out. The push could then replace an existing version.

**Evidence:** docker/cli v28.0.4, cli/registry/client/fetcher.go: iterateEndpoints handles ErrorCodeManifestUnknown, ErrorCodeNameUnknown and ErrorCodeUnauthorized with 'continue', logs the original text only at debug level, and ends with 'return newNotFoundError(namedRef.String())', whose text is 'no such manifest: ' + ref. inspect.go returns this error unwrapped. Experiment: the original step under bash -eo pipefail with a stand-in docker that prints this line gives exit 1 with FIRST empty and exit 0 with FIRST=yes.

**Suggestion:** Do not just search for 'no such manifest': Docker gives the same text for UNAUTHORIZED. Ask the registry with curl instead (token from https://ghcr.io/token, then the manifest with Accept headers for the Docker and OCI types) and decide by status: 200 compare .config.digest, 404 free, anything else stop. Limit FIRST\_IMAGE to the answer of a package that does not exist yet, and remove the variable after the first release.

**Second opinion (confirmed):** Could not be refuted. In docker/cli v28.0.4, fetcher.go continueOnError() returns true for ManifestUnknown, NameUnknown and Unauthorized. iterateEndpoints then logs the registry's text only with logrus.Debugf and returns 'no such manifest: &lt;ref&gt;'. inspect.go returns that error unwrapped, from GetManifestList as well. The current runner readme for ubuntu-24.04 (image 20261129.29.1) lists Docker client 28.0.4, and v29.4.2 has the same text. ghcr.io itself answers a missing tag of an existing package with 404 MANIFEST\_UNKNOWN (tried with a public package), which is exactly the case Docker swallows. So the grep in line 92 never matches, and every new version exits 1 unless FIRST\_IMAGE=yes. That setting skips the check for every error. It fails closed, so medium is right.

**Suggestion of the second opinion:** Ask the registry directly. Get a token from https://ghcr.io/token?service=ghcr.io&amp;scope=repository:k0lp4tzki/retrievarr:pull with the job's token as basic auth, then GET /v2/k0lp4tzki/retrievarr/manifests/&lt;version&gt; with the Docker and OCI manifest Accept types, and decide by HTTP status. 200: compare .config.digest. 404: free. Anything else: stop. Do not use 'curl --fail' or pipe the status away, because the 404 must be readable. Note for the first release: asked anonymously, ghcr answers a package that does not exist with 403 DENIED already at the token endpoint, not with 404. I could not test what it says to an authenticated GITHUB\_TOKEN. So let FIRST\_IMAGE=yes excuse only a 403 (or 404), never a network error, 401, 429 or 5xx, name the variable in the error message, and delete it after the first release.

</details>

<details>
<summary><b>2.</b> A beta is prepared as a normal release and can become 'Latest'</summary>

**Place:** .github/workflows/release.yml:163

**What happens:** For v0.4.0-beta.1 the image correctly gets no 'latest', but the draft is created without --prerelease. Whoever presses the button without ticking the box by hand publishes the beta as a normal release, which GitHub can show as 'Latest'.

**Evidence:** The command is the same for all tags: gh release create "$TAG" finished/\* --draft --verify-tag --title ... --generate-notes. The gh manual lists --prerelease as an option to set by hand, does not mention deriving it from the tag, and gives the default of --latest as 'automatic based on date and version'.

**Suggestion:** Add --prerelease (and --latest=false) if the version contains a '-', with the same test as in line 110.

**Second opinion (confirmed):** Confirmed. Line 163 is the same for all tags. In the source of gh (pkg/cmd/release/create/create.go), --prerelease defaults to false and is sent as '"prerelease": opts.Prerelease'. Nothing derives it from the tag, and the question 'Is this a prerelease?' is only asked interactively. The workflow treats versions with '-' as special in line 110 but not here. A person still has to press the button and could tick the box, so low is right.

**Suggestion of the second opinion:** Add only --prerelease when the version contains '-', for example: options=(); \[\[ "$TAG" == \*-\* \]\] &amp;&amp; options+=(--prerelease); and pass "${options\[@\]}". Write the test as an 'if', or make sure it is not the last command, because of 'bash -e'. --latest=false is not needed: GitHub does not make a prerelease the latest one.

</details>

<details>
<summary><b>3.</b> The test 'no check can fail without blocking the merge' misses the two simplest ways</summary>

**Place:** test/image.test.ts:104-108

**What happens:** It compares only the list in 'needs' and the number in the jq filter. If 'if: always()' disappears from the last job, a failed check makes that job skipped, and GitHub may then allow the merge. A job with 'continue-on-error: true' reports success although it failed. Both changes stay unnoticed. The present checks.yml is right, only the guard is weaker than its name.

**Evidence:** Experiment in a copy: removed 'if: always()' from 'passed' -&gt; image.test.ts 9 pass, 0 fail. Added 'continue-on-error: true' to 'dependencies' -&gt; 9 pass, 0 fail. GitHub's page on required status checks says of a job that depends on a failed one: 'The dependent job is skipped and may not block merging.'

**Suggestion:** Also expect passed.if to be 'always()', and no 'continue-on-error' in any job or step. Add both mistakes to dev/prove-tests.ts.

**Second opinion (confirmed):** Repeated in my own copy: without 'if: always()' in 'passed' 9 pass, 0 fail; with 'continue-on-error: true' in 'dependencies' 9 pass, 0 fail. There is a third and more direct way that the finding missed: replacing 'all(.\[\]; .result == "success")' with 'true' also gives 9 pass, 0 fail, because the test looks only for 'length == 10 and'. GitHub's page on required status checks says that a job depending on a failed one is skipped and may not block merging, and recommends always() there. The ruleset asks only for 'All checks passed', so this job is the only barrier. The present checks.yml is right, only the guard is weaker than its name. The effect of continue-on-error on needs.\*.result follows from general knowledge of GitHub Actions, not from a run.

**Suggestion of the second opinion:** In the same test expect passed.if to be 'always()'. Compare the whole jq command, not just its beginning: `jq --exit-status 'length == ${n} and all(.[]; .result == "success")' <<< "$RESULTS" > /dev/null`. Expect the text of checks.yml not to contain 'continue-on-error', which covers jobs and steps in one line. Add all three mistakes next to line 523 of dev/prove-tests.ts.

</details>

<details>
<summary><b>4.</b> With the containerd image store the release breaks after the version was already pushed</summary>

**Place:** .github/workflows/release.yml:90 and 108, checks.yml:151

**What happens:** No problem today (Docker 28.0.4, classic store). But 'id' is taken from docker image inspect .Id and compared with .config.digest of the manifest. With the containerd store .Id is the digest of the manifest, so the two never match. Line 81 still passes, the push goes through, and line 108 then fails: the version is public without 0.3, latest, certificate or draft. A repeated run stops at line 90 with 'exists already, with something else in it'. This happens as soon as the jobs move to ubuntu-26.04.

**Evidence:** moby v28.0.4 daemon/containerd/image\_inspect.go: 'ID: target.Digest.String()'. Docker documentation: the containerd store is the default for fresh installations from 29.0 on. runner-images toolset-2604.json: docker-ce 29.4.2; toolset-2404.json: 28.0.4.

**Suggestion:** Record the config digest independently of the store, for example from the manifest inside image.tar (docker save), and compare that everywhere. At least check before the push that the store is the classic one, and stop otherwise.

**Second opinion (confirmed):** The mechanism holds. moby v28.0.4 and v29.4.2 both set ID to target.Digest.String() in daemon/containerd/image\_inspect.go, so .Id is the manifest digest there and never equals .config.digest. Line 81 still passes, the push happens, and line 108 fails afterwards. It does not occur today: the current ubuntu-24.04 image has Docker 28.0.4. But the finding is wrong that a move to ubuntu-26.04 is needed. GitHub announced on 2026-01-30 an upgrade to Docker 29.1 for hosted Ubuntu images, ubuntu-24.04 included. It is not in the current image, but it shows that the pinned 'ubuntu-24.04' does not pin Docker. The containerd store is the default for fresh installations of 29, which the runner images are. So it can start without any change in this repository. Low, because it is latent and fails loudly.

**Suggestion of the second opinion:** Take the config digest from the archive in both places, not from the daemon: tar --extract --to-stdout --file image.tar manifest.json \| jq --raw-output '.\[0\].Config' gives 'blobs/sha256/&lt;hex&gt;', to be turned into 'sha256:&lt;hex&gt;' and checked against ^sha256:\[0-9a-f\]{64}$. Use this for the output 'id' in checks.yml and for the comparison in line 81, before 'docker load'. Lines 90 and 108 then fit unchanged. I could not run this without Docker, so try it once in a workflow run. A smaller alternative is to stop before the push if 'docker info --format {{.DriverStatus}}' names io.containerd.snapshotter.

</details>

<details>
<summary><b>5.</b> Repeating an older release moves 'latest' back</summary>

**Place:** .github/workflows/release.yml:109-115

**What happens:** Nothing checks whether a newer version is already published. If the publishing job of v0.3.0 failed after the push (for example at the certificate) and is repeated after v0.3.1 came out, the same image passes the check of line 90, and '0.3' and 'latest' point to 0.3.0 again. The templates for Unraid use ':latest', so users would get the older version. It needs a new approval, but nothing there warns.

**Evidence:** The loop 'for name in "${version%.\*}" latest' runs for every version without '-', with no comparison. Line 90 lets the same image pass on purpose. test/image.test.ts:78 confirms ':latest' in the templates. Derived from the code, not run.

**Suggestion:** Move '0.3' and 'latest' only if the version is the highest among the v\* tags without '-' (git ls-remote --tags and sort --version-sort), otherwise leave them and say so.

**Second opinion (confirmed):** Confirmed by reading. Lines 110-115 tag and push both names for every version without '-', with no comparison. Line 90 lets an identical image through on purpose, and 're-run failed jobs' keeps the outputs of the old checks. The artifact is kept for 30 days, so the window is limited, and a new approval is needed. The concurrency group only serialises runs, it does not order them. The Unraid templates use ':latest', so users would be moved to the older version.

**Suggestion of the second opinion:** The proposed rule 'only if it is the highest version of all' is wrong for the short name: 0.3.2 released after 0.4.0 must move '0.3' but not 'latest'. Decide separately: '0.3' if it is the highest 0.3.x, 'latest' if it is the highest of all. Take the list from the registry (GET /v2/k0lp4tzki/retrievarr/tags/list?n=1000 with the token from the first finding), not from git tags: a tag whose release was never approved would otherwise block 'latest', and this job has neither a checkout nor contents permission. Keep only x.y.z, add the present version, sort with 'sort --version-sort' and compare the last line. Write to the summary when a name is left alone.

</details>

<details>
<summary><b>6.</b> The two variables that the first publication needs are explained nowhere in this copy</summary>

**Place:** .github/workflows/release.yml:91-99, daily.yml:23-24, checks.yml:2

**What happens:** The code provides FIRST\_IMAGE=yes for the very first release, and the daily scan of the published image runs only with IMAGE\_IS\_PUBLIC=yes. FIRST\_IMAGE is not explained outside the expression that reads it, and the error does not name it. If IMAGE\_IS\_PUBLIC is forgotten, the scan is silently skipped. checks.yml points to docs/ci.md, which is not in the copy.

**Evidence:** A search for both names over the whole copy without node\_modules finds them only in .github. 'ls docs' fails. dev/check-docs.ts does not notice, because the reference stands in a comment of a YAML file. If docs/ci.md exists in the real repository and explains both, this finding is void.

**Suggestion:** Add docs/ci.md with the steps for the first release (environment, FIRST\_IMAGE on and off again, visibility, IMAGE\_IS\_PUBLIC), and name the variable in the error message of the step.

**Second opinion (confirmed):** Only partly right. IMAGE\_IS\_PUBLIC is explained: daily.yml line 23 says 'Set this variable in the settings of the repository after the first image was published.' What remains is true: FIRST\_IMAGE appears only in line 99 of release.yml, neither the comment in line 91 nor the error output names it, and nothing says that it has to be removed again. While it stays set, the check for an existing version is ineffective against every error. checks.yml line 2 points to docs/ci.md, and there is no docs folder in the copy. If the real repository has that file with these steps, only the unnamed variable in the error message is left.

**Suggestion of the second opinion:** The smallest useful step is in release.yml itself: a comment at FIRST that says when to set it and to delete it after the first release, and an error message such as '::error::Cannot tell whether this version exists. Only for the very first image: set the repository variable FIRST\_IMAGE to yes, and delete it afterwards.' Also provide docs/ci.md, or remove the reference to it, with the ruleset import, the environment 'release' with a reviewer, FIRST\_IMAGE on and off, making the package public, and IMAGE\_IS\_PUBLIC.

</details>

## What was checked, even without a finding

<details>
<summary>Program and checks</summary>

- src/container.ts line by line, together with guard, boot, config, vault, both stores, worker/server, worker/main, worker-client, web/server, reset-login and start.ts
- Order of the first start with volumes filled from the image (from the recorded Docker facts, not run): owner 47382, group 47380, folder mode 0710, umask 077 then chmod 0660 on the socket. This fits as long as both users have group 47380
- Page starting before the worker: startWeb does not need the socket; worker\_gone is logged once, then worker\_back
- Crash with a socket left behind: requireFreeSocket followed by clearOldSocket is consistent by reading. The Linux branch of its test is skipped on Windows, so it was not run
- Second worker: refused before the vault or database is opened; the inode comparison is sound because a bound socket keeps its inode
- Different versions: only search.stop passes, other commands get 426 before their input is used; the page shows the emergency stop also in the state 'unknown'
- Taken-over page (by reading): command list and input checks, 16 KB limit, a new address needs a new key, attempts to contact addresses are throttled. No command returns a key
- Minute check: experiments with simulated rights (Windows has none). reset-login and health read; health also run with proxy variables
- Usual way without containers: test/start.test.ts passes with --timeout=60000 (26 pass, 0 fail); test/container.test.ts passes (22). No regression found on Windows. The Linux way was only read
- Not done: nothing was run on Linux or in Docker

</details>

<details>
<summary>On real Docker</summary>

- Method: nothing was run on Docker. Everything about Docker is reasoned from the files, moby v28.0.4/v28.5.0, compose v2.38.2 and the Unraid webgui (master). Those sources were read through WebFetch, which returns extracts. The folder runde17 was still being copied when I began; all files named here were read after the copy was complete.
- Versions: the ubuntu-24.04 runner readme lists Docker 28.0.4 and Compose 2.38.2. Docker Hub shows the digest in the FROM line as the one of oven/bun:1.4.5-distroless (amd64 and arm64).
- Dockerfile: the public distroless Dockerfile of Bun (main branch) puts bun in /usr/local/bin, which is in PATH, and has no USER, so RUN runs as root. The RUN line parses as JSON, its script parses as JavaScript, and it needs no shell. COPY with --chown/--chmod=755, WORKDIR, USER order and .dockerignore exceptions: no defect found.
- Named volumes on first use: moby copies image content for every mount of type volume with CopyData; read-only does not switch that off (linux\_parser.go). So owner 47382:47380 and modes 0700/0710 should arrive also when the page with :ro is first. An empty image folder still passes on owner and mode. Compose creates all containers before it starts any.
- Health check: with a start period of 30s and status 'starting', Docker probes every 5s (default start interval), so 90s in bothUp is enough. Starting again sets the status back to 'starting'.
- docker kill sets HasBeenManuallyStopped and ExitOnNext, so unless-stopped does not interfere with the check of 'worker\_gone'. Stop gives exit code 0 through the SIGTERM handler.
- docker inspect fields: Compose passes security\_opt, cap\_drop, pids\_limit and tmpfs on in the form the check expects; tmpfs from HostConfig.Tmpfs does not appear in Mounts. No false alarm found.
- Error codes in checkSeparation: EACCES (0700, 0710), EROFS or EACCES (read-only mount and root file system), EPERM or EROFS for chmod. All are in the accepted lists. The attempts with everything mounted give EACCES for the page user and for 99:100.
- Bind mounts below the 0700 folder in /tmp: the daemon resolves them as root, so the users in the containers need no way through the parent. sudo, install -d, chown, stat and the regular expressions for the P= command, the setup code and the docker exec command: no defect found.
- Refusals: order of checkMounts, checkRights and requireFreeSocket gives exactly the expected messages with exit code 1.
- Experiment on Windows with separate ports and the stand-in app started by the same -e script: setup, sign-in, connect, scan, search.on, search\_started (about 0.5s after switching on) and search.stop with changed=true all worked, as did worker\_gone after a kill. The restart on the left-over socket could not be tried on Windows (EACCES on lstat, a limit the tests already mention), nor the steps after it.
- Unraid: ExtraParams, '--pids-limit 256' (the form its regular expression expects), PostArgs, empty variables, and volume names as Path. The autostart check container\_paths\_exist reads .Mounts\[\].Source, which exists for named volumes, so the containers are not skipped.

</details>

<details>
<summary>Workflows</summary>

- The copy was incomplete at first (.github, test, Dockerfile, package.json were missing). The files appeared about a minute later and everything below was read from the complete copy. A docs folder is not in it.
- All 6 action pins (checkout, upload-artifact, download-artifact, attest, codeql-action, zizmor-action) are the commits of the tags named beside them, by GitHub's API.
- The checksums of Bun (Linux and Windows), Grype, Gitleaks and Actionlint equal the asset digests in GitHub's API.
- Runner image ubuntu-24.04 (20261129) has Docker 28.0.4, set in its toolset, and nothing there switches on the containerd store. With the classic store, .Id is the config digest, so the comparisons before and after the push are right and the published image is the tested one.
- If the containerd store ever differs between the building and the publishing runner, line 81 of release.yml stops before anything is pushed.
- docker manifest inspect error path, read in docker/cli v28.0.4 (through a fetch tool that summarises, with short quotes), and the step 'Is this version still free?' run in Bash with -eo pipefail and a stand-in docker, with and without FIRST\_IMAGE.
- Not run: the jq filters (no jq here), actionlint and zizmor (not installed here). By reading I found nothing they should complain about. zizmor-action installs from a lockfile with hashes in its own pinned commit, so 'latest' does not move.
- test/image.test.ts: 9 pass, also with --parallel and the JUnit reporter as in checks.yml (result.xml is written). bun run docs: 6 links, none broken.
- Mutated checks.yml: without 'if: always()' and with 'continue-on-error: true', image.test.ts still passes.
- Output of the image job through workflow\_call, the rights handed from daily and release to the called workflow, and the rights of each job: consistent. Download of an artifact from the same run needs no extra right.
- A stranger's pull request gets no write rights, and no pull\_request\_target is used. Release runs only for tags.
- The environment check: a missing environment gives a 404 and fails under pipefail, and one without reviewers gives false. An environment is readable with read access to the repository.
- No way found to publish through these workflows without the approval: packages: write exists only in the job with 'environment: release'. Whoever has write access to the repository could add another workflow; no file here can prevent that.
- Inputs of actions/attest v4.2.2 match its action.yml. An interrupted run can continue with 'Re-run failed jobs', because the same image passes the check. 'Re-run all jobs' builds another image and is stopped, which is safe.
- Tags v0.3.0 and v0.4.0-beta.1 both match the trigger. The beta gets neither 0.4 nor latest as an image tag.
- Seeds from github.run\_id stay below 2^53 and are reduced to 32 bits by the generator.

</details>
