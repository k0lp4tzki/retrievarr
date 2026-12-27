# Round 18: corrections from round 17

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions: the corrections, and the release with the documents.

|  |  |
|---|---|
| Start | Dec 27, 10:04 (CET) |
| Duration | 6 min |
| Findings | 7, of which 7 were justified |
| Agents | 4, 0:11 h in total |
| Reasoning | level medium, 0:04 h of pure thinking time |
| Tool calls | 74 |
| Prompts | [prompts/round-18](../../prompts/round-18/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Corrections

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The new repair command cannot repair everything that checkRights complains about: a folder whose name begins like the database blocks the start again and again | low | confirmed |

<details>
<summary><b>1.</b> The new repair command cannot repair everything that checkRights complains about: a folder whose name begins like the database blocks the start again and again</summary>

**Place:** src/container.ts: repairOf (find ... -type f) and checkRights (existing = names.filter(name.startsWith(file)))

**What happens:** checkRights judges every entry whose name begins with web.db, worker.db or master.key, folders and links included. The command it names now changes only regular files (-type f). If someone keeps a folder such as web.db-old or worker.db-backup beside the database, 'New Permissions' (or a folder created by root) makes the container stop. The command runs without an error but does not touch that folder, and the next start names the same command again. Before this correction, chown -R and chmod -R repaired this case, so it is a new error, although a rare one. The program itself creates no such folders. A link with such a name to a file of someone else behaves the same way: statSync follows it, find leaves it out.

**Evidence:** Experiment in pruefung18/prog-a (dir.test.ts), rights simulated on Windows: a data folder with web.db (own, closed) and the subfolder web.db-old (99, 0777), which is the state after the command has run. checkRights('web') still throws '.../web.db-old belongs to another user or is open to others' and prints the same command with "-maxdepth 1 -type f -name 'web.db\*'". In Git Bash, this find with -type f listed web.db and web.db-journal but not the folder web.db.d beside them.

**Suggestion:** Judge only what the command repairs: in checkRights, skip entries that are not regular files (lstat), except for the main file itself. If web.db, worker.db or master.key itself is a link or a folder, stop with a text of its own that says so and names no command. Alternatively match only the names that the program and SQLite really use: the file itself and the same name with -journal, -wal or -shm.

**Second opinion (confirmed):** I could not refute it for folders. checkRights takes every name from readdirSync that starts with 'web.db', 'worker.db' or 'master.key', whatever its type, and judges it with statSync plus judgeRights, which does not look at the type either. repairOf only reaches '-maxdepth 1 -type f'. My own experiment (pruefung18/zweit-a/x.ts, rights simulated on Windows) used a data folder and web.db that were already correct, plus a subfolder web.db-old. With web.db-old at 99/0777, checkRights('web') stops, names web.db-old and prints the '-type f' command, which skips that folder, so the next start gives the same message. With web.db-old at 47381/0700, checkRights passes. The runde17 command (chown -R and chmod -R u=rwX,go=) would have produced that second state, so for folders this is a regression. The start stays blocked until the user repairs, renames or moves the folder by hand. The message does name the exact path. It stays low: the program never creates such a folder, the user must have made one with exactly this prefix, it fails closed, and no data is lost. The part about links is weaker. The loop exists, because statSync follows the link and find skips it. But as far as I know, GNU chown -R changes only the link itself by default and chmod -R skips links it meets, so runde17 did not repair the target either. For links this is not a new error. I did not run that on Linux.

**Suggestion of the second opinion:** The smallest change is in repairOf only. Replace "-type f" with "! -type l" and "chmod 600" with "chmod u=rwX,go=": find "$P" -maxdepth 1 ! -type l -name 'web.db\*' -exec chown 47381:47380 {} + -exec chmod u=rwX,go= {} +. A folder with such a name then gets the right owner and 0700, which checkRights accepts. The command still does not descend into anything, still follows no links and still leaves other things in a wrong folder alone. A file that was 0777 becomes 0700 instead of 0600, which judgeRights also accepts. checkRights needs no change, so it does not become weaker. Update the expected string in test/container.test.ts (line 169) and add a case with a subfolder. The rare link case remains. To cover it too, have checkRights stop at a link with a message of its own that says to remove it and names no command. Do not skip the main file silently if it is a link. Matching only the exact SQLite names would also work, but then open copies such as worker.db.bak would no longer be noticed.

</details>

## Release and documents

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The HTTPS instructions give a proxy address that never matches in a container | medium | confirmed |
| 2 | compose.yaml pins the version, but the update instructions do not say that it has to be changed | low | confirmed |
| 3 | The image that the README tells you to build is not the one that the Unraid templates use | low | confirmed |
| 4 | CONCEPT.md still promises quiet hours and loop protection for 0.3 and calls 0.2 the built version | low | confirmed |
| 5 | Two sentences about the protections of the containers do not match the code | low | confirmed |
| 6 | The steps around the first publication are still not in the guide that the workflow points to | low | confirmed |

<details>
<summary><b>1.</b> The HTTPS instructions give a proxy address that never matches in a container</summary>

**Place:** README.md, 'Access from other devices' (line 129 and the item 'Without HTTPS')

**What happens:** The section now covers containers too, but its recommended way still says to set RETRIEVARR\_TRUSTED\_PROXIES to 127.0.0.1 for a proxy on the same computer. In the container of the page, a proxy on the same server arrives from the Docker gateway (such as 172.17.0.1) or from the address of the proxy container, never from 127.0.0.1. HTTPS works, so nothing looks wrong. But X-Forwarded-For is ignored, and all visitors count as one address. Then five wrong passwords from anyone block new sign-ins for everyone, the owner included, and the event list shows only the gateway. This is the case that the security concept lists as a known limit for 'a proxy that is not listed', and here the instructions lead into it. The second way, 'Set RETRIEVARR\_HOST to the IP address of the server', stops the container from starting. Neither way says that it applies only without containers.

**Evidence:** Experiment with src/web/net.ts: clientAddress('172.17.0.1', '203.0.113.5', \['127.0.0.1'\]) and the same with '192.168.1.20' both return 172.17.0.1. With \['172.17.0.1'\] they return the two real addresses. webConfig({RETRIEVARR\_HOST: '192.168.1.5'}) throws 'RETRIEVARR\_HOST cannot be set in the container "retrievarr".' The sender address of the Docker gateway follows from how Docker bridge networks work and was not run here.

**Suggestion:** Add a paragraph for containers: put the address from which the proxy reaches the container into RETRIEVARR\_TRUSTED\_PROXIES, that is the address of the proxy container on a shared network, or the gateway of the Docker network for a proxy on the server itself. Say how to find it: sign in once through the proxy and look at the address in the event list. Mark 127.0.0.1 and RETRIEVARR\_HOST as 'only without containers'.

**Second opinion (confirmed):** Could not be refuted. The README section names 127.0.0.1 without limiting it to runs without containers. My run of clientAddress('172.17.0.1','203.0.113.5',\['127.0.0.1'\]) returned 172.17.0.1, and with \['172.17.0.1'\] it returned the real address. In auth.ts #limitsFor, a shared address means a shared throttle, also when the owner has signed in from it before, so wrong passwords from anyone hold up new sign-ins of the owner. Existing sessions are not affected, and the hold-up lasts only as long as the attempts go on. SECURITY-CONCEPT.md line 191 lists this only for a proxy that is not listed, and here the instruction leads into it. The second half is weaker: RETRIEVARR\_HOST does stop the container (reproduced), but with a clear message, and the Settings section already says that it is fixed in containers. That half alone would be low. The gateway as sender address is known Docker behaviour and was not run here.

**Suggestion of the second opinion:** Limit both existing instructions to 'without containers' and add for containers: 'Set RETRIEVARR\_PUBLIC\_URL, and put the address from which the proxy arrives into RETRIEVARR\_TRUSTED\_PROXIES. Sign in once through the proxy: the event list shows this address.' Mention that the address of a proxy container can change when it is created again, so it should get a fixed one. If the proxy runs on the server itself, also recommend publishing the port only as 127.0.0.1:7387:7387 (compose.yaml already shows this). Otherwise other senders that also arrive through the gateway could forge X-Forwarded-For. No code change is needed.

</details>

<details>
<summary><b>2.</b> compose.yaml pins the version, but the update instructions do not say that it has to be changed</summary>

**Place:** README.md, 'Updates and moving' (first item); compose.yaml, both image lines

**What happens:** The README only says 'Update both containers together'. With compose.yaml, both images are pinned to 0.3.0, so the usual 'docker compose pull' and 'docker compose up -d' change nothing and report no problem. Users stay on the old version, security fixes included. Nothing says that the number has to be changed in two places.

**Evidence:** compose.yaml has 'image: ghcr.io/k0lp4tzki/retrievarr:0.3.0' twice, and test/image.test.ts requires that exact version. The words 'pull' and 'image:' do not occur in the update section of the README. The templates for Unraid use ':latest', so only the Compose way is affected.

**Suggestion:** Add to the update section: 'With compose.yaml, change the version in both image lines, then run docker compose up -d. On Unraid, update both containers on the Docker page.'

**Second opinion (confirmed):** Confirmed. Both image lines in compose.yaml say 0.3.0, and the update section says only 'Update both containers together'. With a fixed version tag, 'docker compose pull' and 'up -d' stay on that version without any problem being reported. The pin itself is sensible, only the sentence is missing. A user who opens compose.yaml sees the number, so low is right.

**Suggestion of the second opinion:** One sentence in the update section: 'With compose.yaml, enter the new version in both image lines and run docker compose up -d.' That also downloads the missing image, so no separate pull is needed. Do not switch to ':latest'.

</details>

<details>
<summary><b>3.</b> The image that the README tells you to build is not the one that the Unraid templates use</summary>

**Place:** README.md, note at the top of 'Docker and Unraid' (line 37); unraid/\*.xml, Repository

**What happens:** Until the first release, the README says to build the image as ghcr.io/k0lp4tzki/retrievarr:0.3.0. The two templates name ':latest'. Unraid does not find that name locally, tries to download it, and stops, because nothing has been published yet. Whoever follows the note and then the Unraid steps cannot create the containers.

**Evidence:** Both templates contain &lt;Repository&gt;ghcr.io/k0lp4tzki/retrievarr:latest&lt;/Repository&gt;. According to CreateDocker.php of Unraid (master, read through WebFetch), the image is pulled if doesImageExist($Repository) is false, and the page stops if that fails.

**Suggestion:** Name both in the note: docker build -t ghcr.io/k0lp4tzki/retrievarr:0.3.0 -t ghcr.io/k0lp4tzki/retrievarr:latest . Or say that the note is only for compose.yaml.

**Second opinion (confirmed):** Confirmed. The build command creates only ':0.3.0', while both templates name ':latest'. CreateDocker.php of Unraid (master) calls pullImage only if doesImageExist($Repository) is false, and jumps to END if the download fails, so no container is created. Before the first release there is nothing to download. It affects only people who build it themselves before the release, and the note becomes obsolete with the release.

**Suggestion of the second opinion:** Use the second tag in the note: docker build -t ghcr.io/k0lp4tzki/retrievarr:0.3.0 -t ghcr.io/k0lp4tzki/retrievarr:latest . Because Unraid downloads only if the image is absent, the locally built one is then used. Keep ':latest' in the templates.

</details>

<details>
<summary><b>4.</b> CONCEPT.md still promises quiet hours and loop protection for 0.3 and calls 0.2 the built version</summary>

**Place:** CONCEPT.md lines 3 and 53

**What happens:** The corrections moved these features to 0.4 in sections 5 and 8, but not in section 4. The document now contradicts itself, and also the README, which lists both as missing in 0.3.

**Evidence:** Line 53: '**From 0.3:** Adjustable quiet hours and loop protection'. Line 93: '\| 0.4 \| Tracking results, loop protection, quiet hours \|'. Line 3: 'Version 0.2 is built.' package.json has version 0.3.0.

**Suggestion:** Change line 53 to 'From 0.4' and line 3 to 'Version 0.3 is built'.

**Second opinion (confirmed):** Confirmed. Line 53 says 'From 0.3: Adjustable quiet hours and loop protection', while line 69 and line 93 of the same file say 0.4, and the README lists both as missing in 0.3. The sentence 'Version 0.2 is built' in line 3 is only stale: it is defensible until 0.3 is released, but it does not fit the README, which describes the limits of version 0.3. The contradiction in line 53 is the actual defect.

**Suggestion of the second opinion:** Change line 53 to 'From 0.4', and line 3 to 'Version 0.3 is built' together with the release.

</details>

<details>
<summary><b>5.</b> Two sentences about the protections of the containers do not match the code</summary>

**Place:** SECURITY-CONCEPT.md section 8, item 'No root, read-only file system, ...'

**What happens:** (1) 'Only the own data folder and a small /tmp in memory can be written' is wrong for the worker. It can also write to /secret and /run/retrievarr. (2) 'If one of the first three is missing, the log says so' does not fit the list before it. The first three there are no root, the read-only file system and no capabilities. In fact a start as root is refused, and the three that the log reports are the read-only file system, the capabilities and no-new-privileges. A reader would conclude that a missing no-new-privileges goes unnoticed.

**Evidence:** compose.yaml mounts 'secret:/secret' and 'run:/run/retrievarr' in the worker without ':ro', and dev/check-image.ts expects '/secret rw' and '/run/retrievarr rw'. missingProtection() in src/container.ts checks --read-only, --cap-drop=ALL and --security-opt=no-new-privileges. In my run with NoNewPrivs 0 it returned exactly the last one.

**Suggestion:** Write: 'Only the own data folder and a small /tmp can be written, and in the worker also the volumes for the secret and the socket.' And: 'As root it does not start. If the read-only file system, the dropped capabilities or no-new-privileges are missing, the log says so.'

**Second opinion (confirmed):** Confirmed on both points. The worker mounts secret:/secret and run:/run/retrievarr writable (compose.yaml), and dev/check-image.ts line 85 expects '/run/retrievarr rw' and '/secret rw'. missingProtection() checks the read-only file system, the capabilities and no-new-privileges. My run with NoNewPrivs 0 returned '--security-opt=no-new-privileges'. In the list of the document, the first three are no root, read-only and no capabilities, and a start as root is refused by refuseRoot() instead of logged. The code is right, and only the text is wrong.

**Suggestion of the second opinion:** Use the proposed wording. It can be shorter: 'Only its own volumes and a small /tmp in memory can be written; the page has the socket folder read-only.' and 'As root it does not start. If the read-only file system, the dropped capabilities or no-new-privileges are missing, the log says so.'

</details>

<details>
<summary><b>6.</b> The steps around the first publication are still not in the guide that the workflow points to</summary>

**Place:** .github/workflows/checks.yml line 2 (docs/ci.md), release.yml FIRST\_IMAGE, daily.yml IMAGE\_IS\_PUBLIC

**What happens:** The error message now names FIRST\_IMAGE, which is good. But docs/ci.md is not in this copy, and the public version of it mentions neither FIRST\_IMAGE nor IMAGE\_IS\_PUBLIC. No file in this copy says that a package can be private after its first push and then has to be made public by hand. If it is private, the release looks complete, but nobody can download the image. If IMAGE\_IS\_PUBLIC is forgotten, the daily scan of the published image is skipped without a word.

**Evidence:** There is no docs folder in runde18. https://raw.githubusercontent.com/k0lp4tzki/retrievarr/main/docs/ci.md, read through WebFetch: it explains the environment 'release', but neither variable. docker-fakten.txt, supply 1: GitHub's documentation is contradictory on whether the first push is private or public, so the visibility has to be checked. A newer version of docs/ci.md that has not been pushed yet would settle this.

**Suggestion:** Add to docs/ci.md, in this order: set FIRST\_IMAGE to yes, release, delete it, check that the package is public and make it public if not, set IMAGE\_IS\_PUBLIC to yes.

**Second opinion (confirmed):** Confirmed as far as it can be checked. The copy has no docs folder, although checks.yml refers to docs/ci.md. The public docs/ci.md, read today, mentions no repository variables and no visibility of the package. Two parts are already covered in the workflows: the error message in release.yml says when to set FIRST\_IMAGE and to delete it, and a comment in daily.yml explains IMAGE\_IS\_PUBLIC. What is really missing is the check that the package is public, which appears nowhere. If it is private, users cannot download the image. This concerns only the maintainer, once. An unpushed newer docs/ci.md would settle it.

**Suggestion of the second opinion:** Add a short list to docs/ci.md: set FIRST\_IMAGE to yes, start the release, delete the variable as soon as the image is pushed, check without being signed in that the package can be downloaded and otherwise make it public (this is final), set IMAGE\_IS\_PUBLIC to yes, and only then publish the draft of the release.

</details>

## What was checked, even without a finding

<details>
<summary>Corrections</summary>

- ownRole with group: message and refusal correct. '--user=47382' without a group gives gid 0 according to the checked facts and findings, so 'not as 47382:0' in check-image.ts matches. health, reset-login and docker exec pass through the same check with the group from Config.User.
- checkWay, exact 0710: moby v28.0.4 copyExistingContents copies the image folder into the volume only while it is empty; the checked facts say owner and mode of the root folder come along. Dockerfile sets 47382:47380 and 0710. In src, privateDir is called only for the data folder, for the folder of the secret when the key is new, and for the socket folder only if it does not exist, which a mount point cannot be. clearOldSocket, Bun.serve and chmodSync touch only the socket file. So the mode stays 0710.
- The three texts of checkRights (new, in use, cannot be listed) and the wrong-folder text: read, and run in the unit tests and in an experiment. Folder order in checkRights and checkMounts fits every refusal expected in check-image.ts.
- Repair command: quotes, a path with blanks, two '-exec ... +' one after the other, no match (exit 0), and -maxdepth 1 -type f tried with find in Git Bash. chown/chmod as root itself was not run.
- boot: handlers before the start. A stop before 'running' is set exits with 0, a failed start still exits with 1. A socket left over is removed at the next start.
- keepRequestsPrivate in isHealthy: the source of Bun 1.4.5 (JSEnvironmentVariableMap.cpp, deleteProperty) removes proxy variables from the native map as well, also on Linux, so fetch no longer uses them. The unit test with HTTP\_PROXY and http\_proxy passes.
- Tmpfs string: compose v2.36.2 create.go splits at the first colon and passes on the rest unchanged, so the expected value fits. RW of the mounts read in the script against compose.yaml and both templates.
- RestartCount: moby v28.0.4 monitor.go raises it only for a restart by the policy, and start.go resets the restart manager on a manual start. The claim therefore proves that the worker ended.
- sudo grep with the two volumes: GNU grep 3.11 grepdirent skips sockets found while searching recursively, so worker.sock does not cause exit code 2. 'docker volume inspect' with two names gives one line each.
- All 12 findings of the parts 'program' and 'docker' compared with the changes in src and dev/check-image.ts. All are solved.
- test/container.test.ts in an own copy: 26 pass, 0 fail (Windows, Bun 1.4.5). Docker and Linux were not available, so nothing was run in a real container.

</details>

<details>
<summary>Release and documents</summary>

- Extracted the release steps 'Is this version still free?' and 'Publish' and the draft command from release.yml, and ran them in Git Bash with 'bash --noprofile --norc -eo pipefail' and stand-ins for jq, docker, curl and gh. My jq stand-in only imitates the filters used here, so the real jq syntax was only read, not run.
- First release: token answer 403 without FIRST\_IMAGE stops with a clear message; with FIRST\_IMAGE=yes it goes on and moves 0.3 and latest.
- Next release: manifest answer 404 counts as free. Tag list answer 404 also counts as free. 401 and 500 stop. 200 with the same image passes, 200 with another image stops.
- Version sorting: 0.3.10 after 0.3.9 with 0.4.0 and 0.10.0 present moves only 0.3. A repeated 0.3.0 moves neither name. 0.11.0-beta.1 moves nothing. The empty array does no harm.
- Draft: --prerelease is added only for tags with a hyphen, and an empty options array adds no argument.
- The function ask gets its settings through the here-string in both forms (one header and two). The token is not on the command line, and token.json is deleted.
- Read only, not run: taking the image id from manifest.json in checks.yml and release.yml, and the comparison of RepoTags. No defect found by reading.
- Unraid source on the master branch, read through WebFetch: templates-user is /boot/config/plugins/dockerMan/templates-user, user templates are looked up as my-\*.xml, and the dropdown has a group for user templates and shows names without 'my-'. The README is right about place and names.
- Unraid source: a missing host path is created for 99:100, and the container then refuses to start with a repair command. The autostart checks the .Source of each mount, which a Docker volume has. ExtraParams with '--pids-limit 256' is recognised.
- README, SECURITY-CONCEPT.md section 8 and known limits, compose.yaml and both templates compared with container.ts, start.ts, guard.ts, config.ts, worker/server.ts, worker-client.ts, web/server.ts, handlers.ts, connections.ts, vault.ts and net.ts.
- Found true by reading the code: loss of the secret volume, the emergency stop with different versions (its button also shows when the state is unknown), the check every minute, one worker only, a taken-over page cannot get stored keys through a changed address, reset-login in the container, and moving with 7 days and 24 hours.
- Not checked: how ghcr.io really answers a GITHUB\_TOKEN for a package that does not exist yet, and anything that needs real Docker or a real Unraid.

</details>
