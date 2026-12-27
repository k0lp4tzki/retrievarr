# Research: containers on Unraid

[← All review rounds](../review-rounds.md)

One agent reads how Unraid turns a template into a container, another checks every statement.

|  |  |
|---|---|
| Start | Dec 27, 09:14 (CET) |
| Duration | 7 min |
| Agents | 2, 0:07 h in total |
| Reasoning | level medium, 0:00 h of pure thinking time |
| Tool calls | 156 |
| Prompts | [prompts/research-unraid](../../prompts/research-unraid/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

The basis is public documentation and source code. Under every statement stands what follows from it for Retrievarr.

## Unraid

41 statements, each checked against the source code by a second agent.

<details>
<summary>1. Community Applications (CA) field reference: Repository is the image with tag; ExtraParams holds extra docker options (ports, paths and variables belong in Config); PostArgs is placed after the image name and replaces the default command. --cpuset-cpus is not allowed in ExtraParams, --restart=always is changed to unless-stopped, and unquoted shell operators in PostArgs get the app blocked.</summary>

Hardening options go in ExtraParams, the role (web/worker) in PostArgs as a plain word without shell operators.

*Source: https://ca.unraid.net/submit/help/xml-field-reference*

**Checked:** confirmed. Read at https://ca.unraid.net/submit/help/xml-field-reference: --cpuset-cpus forbidden, restart=always rewritten, PostArgs replaces the default command, unquoted operators block the app. Addition: the page applies the PostArgs rules to ExtraParams as well. Unquoted or double-quoted $(...) and backticks would run on the server.

</details>

<details>
<summary>1. Each Config entry needs nine attributes: Name, Target, Default, Mode, Description, Type, Display, Required, Mask. Types are Path, Port, Variable, Label, Device. Mask=true only hides the value in the form like a password. A Variable is always passed, even when empty.</summary>

Mask is a display feature, not secret storage. Do not pass the worker secret as a template variable; let the worker create a file. The program must treat empty variables as unset.

*Source: https://ca.unraid.net/submit/help/xml-field-reference*

**Checked:** confirmed. Same page: nine attributes, five types, Mask hides the value like a password, and a Variable is always passed even when empty. The webgui code (Helpers.php) also adds empty variables. Detail: an empty Value first falls back to Default (Helpers.php). NAME='' is passed only if both are empty, and it then replaces the image default.

</details>

<details>
<summary>1. Network in a CA template: bridge for most apps, or host or none. A named network that is missing on the server leaves the container without a network.</summary>

Ship templates with Network=bridge; offer a custom network only as documentation.

*Source: https://ca.unraid.net/submit/help/xml-field-reference*

**Checked:** confirmed. The field reference says bridge for most apps, or host or none, and that a missing network leaves the container without a network.

</details>

<details>
<summary>1. The Unraid web interface builds one single 'docker create' from a template: ExtraParams is inserted unfiltered directly before '--' and the image, PostArgs after it. The command is run as a string through popen. (Read on the master branch, not on a 6.12 or 7.x tag.)</summary>

One template yields one container, so two templates are needed. Any docker create option can technically be carried in ExtraParams.

*Source: https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix.docker.manager/include/Helpers.php*

**Checked:** confirmed. Helpers.php (master) builds one docker create string with raw ExtraParams before '-- ' and the escaped image, then raw PostArgs. execCommand uses popen. 'Unfiltered' is nearly right: ExtraParams is checked for a network option and for --pids-limit (otherwise a default of 2048 or the configured value is added), and a MAC address option can be removed. With Tailscale enabled, PostArgs is also handled differently at a semicolon. Release tags 6.12/7.x were not checked (open).

</details>

<details>
<summary>1. docker create has --user, --read-only, --cap-drop, --security-opt, --tmpfs, --group-add and --init.</summary>

Together with the unfiltered insertion, all wanted options should work through ExtraParams. This is a conclusion from two sources, not a test on Unraid.

*Source: https://docs.docker.com/reference/cli/docker/container/create/*

**Checked:** confirmed. All seven options are listed at https://docs.docker.com/reference/cli/docker/container/create/. That they work through ExtraParams remains an inference; no test on Unraid was found (open).

</details>

<details>
<summary>1. CA wants one XML file per app template, and Support or Project is required (an app with neither is removed). So a support link is needed only if Project is missing, and it may be a forum thread or an issue tracker.</summary>

Plan two XML files with clear names; GitHub issues are sufficient as Support, a forum thread is not mandatory by this text.

*Source: https://ca.unraid.net/submit/help/repository-xml*

**Checked:** confirmed. https://ca.unraid.net/submit/help/repository-xml: one XML file per app, and an app with neither Support nor Project is removed. The permission for an issue tracker is not on the cited page but in the field reference: 'such as a forum thread or issue tracker' (https://ca.unraid.net/submit/help/xml-field-reference).

</details>

<details>
<summary>1. Submission needs a public, active repository with an OSI-approved LICENSE at the root, ca_profile.xml with a non-empty Profile, valid template XML, and the Validate and Scan steps. All templates should sit in one repository.</summary>

One template repository holds both XML files, ca\_profile.xml and the licence.

*Source: https://ca.unraid.net/submit/help*

**Checked:** confirmed. https://ca.unraid.net/submit/help lists a public active repository, an OSI-approved LICENSE at the root, ca\_profile.xml with a non-empty Profile, valid XML, and Validate and Scan. Keeping all templates in one repository is marked as highly recommended, not as a hard requirement.

</details>

<details>
<summary>1. A user report of August 2022 says a mistake in Extra Parameters while editing removes the container from the list and loses its configuration. The page shows no staff answer.</summary>

Prefill ExtraParams completely so that users need not edit it. Whether current versions still do this is unknown.

*Source: https://forums.unraid.net/bug-reports/stable-releases/errors-in-docker-extra-parameters-cause-container-to-vanish-and-config-data-to-be-lost-r2042/*

**Checked:** confirmed. The report by ElectricBadger of 1 August 2022 says this. The fetched page shows no replies and no Unraid version. Current behaviour is open.

</details>

<details>
<summary>2. Compose is not built into the current Unraid according to the documentation.</summary>

Templates are the main road for Unraid 6.12/7; compose.yaml is the second one.

*Source: https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/overview/*

**Checked:** confirmed. https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/overview/ contains the sentence under Limitations. The page has no date or version.

</details>

<details>
<summary>2. Native Compose, integrated in Community Apps, is announced for Unraid 8 (announcement August 2026) without a release date. The CA field reference already lists Compose fields, with MinVer 8.0.0 or higher for Compose apps.</summary>

A clean compose.yaml is worth keeping for later, but it does not help Unraid 7 users through CA today. The MinVer detail is from ca.unraid.net/submit/help/xml-field-reference.

*Source: https://unraid.net/blog/unraid-8-announced*

**Checked:** confirmed. The post of 17 August 2026 announces native Compose integrated into Community Apps and gives no release date. The field reference lists Compose fields and MinVer 8.0.0 or higher. Whether a public beta has started since was not found (open).

</details>

<details>
<summary>2. The original Docker Compose Manager: its author primeval_god wrote on 25 March 2026 that he intends to deprecate it. The successor is the fork Compose Manager Plus by mstrhakr; both have the same internal name and cannot be installed together.</summary>

Name Compose Manager Plus in the instructions, not the old plugin.

*Source: https://forums.unraid.net/topic/197334-plugin-compose-manager-plus*

**Checked:** confirmed. The forum thread shows primeval\_god's post of 25 March 2026, mstrhakr's fork, and the same internal name that prevents parallel installation. The plugin README calls the old plugin archived.

</details>

<details>
<summary>2. Compose Manager Plus has its own update check (automatic on page load or manual per stack, by SHA-256 digest); images pinned with @sha256 are skipped. Stacks lie by default in /boot/config/plugins/compose.manager/projects. It is verified on 7.2.3 and later only.</summary>

With Compose the check runs through the plugin; a digest pin turns it off. No secret belongs in the .env in the project folder on the boot device. 6.12 is not verified.

*Source: https://raw.githubusercontent.com/mstrhakr/compose\_plugin/main/README.md*

**Checked:** confirmed. The README confirms the SHA-256 digest check, the skipping of @sha256-pinned images, the default folder and verification on 7.2.3 and later only. Incomplete: besides the check on page load and the manual one, there are per-stack scheduled auto-updates (daily, weekly and so on) run by cron, which pull new images. So stacks can update unattended.

</details>

<details>
<summary>2. The Docker page of Unraid itself gives template and update status only to containers with the label net.unraid.docker.managed=dockerman; for others the status is set to null and the page shows 'Compose' or '3rd Party' (master branch).</summary>

The built-in update check works for template containers, not for Compose. With two templates, web and worker are updated separately: the socket protocol must tolerate different versions or report the mismatch clearly.

*Source: https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix.docker.manager/include/DockerClient.php*

**Checked:** confirmed. DockerClient.php (master) sets template and updated to null if Manager is not 'dockerman'; Manager comes from the label net.unraid.docker.managed. DockerContainers.php shows Compose or '3rd Party'.

</details>

<details>
<summary>3. When a template container is created and the host path does not exist, the Unraid web interface creates it itself with mode 0777 (reduced by the process umask) and sets owner 99 and group 100. Existing folders are left alone (master branch).</summary>

Through templates new folders belong to nobody:users, not root. A process running as 99 can write there at once; a worker with another UID can do so only if the resulting mode allows it, or after a chown by the user.

*Source: https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix.docker.manager/include/Helpers.php*

**Checked:** confirmed. Helpers.php (master): if the host path does not exist and $create\_paths is set, it runs mkdir 0777 recursively, chown 99 and chgrp 100. Release tags were not checked (open). mkdir is recursive, but chown and chgrp are applied only to the last folder, so newly created parent folders keep the owner of the web interface process. The process umask was not found (open).

</details>

<details>
<summary>3. With plain docker or -v syntax, Docker itself creates a missing host directory for a bind mount. The page does not name the owner.</summary>

With Compose, plan for a folder the non-root process cannot write to: have the user create and chown it first. The container without CHOWN cannot repair it and must stop with a message giving the exact command.

*Source: https://docs.docker.com/reference/cli/docker/container/run/*

**Checked:** confirmed. The docker run reference says Docker creates the missing host directory with -v and does not name the owner.

</details>

<details>
<summary>3. 'New Permissions' sets owner and group to nobody/users (99/100), directories to drwxrwxrwx and writable files to -rw-rw-rw-. The page warns about including appdata.</summary>

If run on appdata, database and secret become readable for everyone who can reach the path, and file modes no longer separate the users. Therefore do not mount the worker folder into web at all, and let the worker check owner and mode at start.

*Source: https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix/NewPerms.page*

**Checked:** confirmed. NewPerms.page states nobody/users 99/100, drwxrwxrwx, -rw-rw-rw- and a warning about appdata. The newperms script (https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix/scripts/newperms) runs chown -R, chmod go-rwx,u-x,go+u and 777 on directories. Addition: a 0600 file becomes 0666, and a 0400 secret becomes 0444, so it is readable for everyone too.

</details>

<details>
<summary>3. 'Docker Safe New Perms' (plugin Fix Common Problems) leaves out appdata shares, according to the forum administrator Squid. The script takes the excluded shares from a function getAppData(), and more can be added in a setting.</summary>

Name only this tool in the help. Folders outside a detected appdata share are not safe from it. Script: https://raw.githubusercontent.com/Squidly271/fix.common.problems/master/source/fix.common.problems/usr/local/emhttp/plugins/fix.common.problems/scripts/newperms.php

*Source: https://forums.unraid.net/topic/59696-docker-safe-new-permissions-what-does-it-do/*

**Checked:** confirmed. Squid (administrator) wrote this in August 2017, and moderator itimpi said the same. The script takes getAppData() plus the setting excludedPerms and skips whole top-level folders by name. How getAppData() recognises shares was not read (open).

</details>

<details>
<summary>3. The oven/bun image (debian-slim) creates user and group bun with ID 1000, not 99/100.</summary>

On Unraid the UIDs must be set by --user. 99:100 is the common pair on Unraid, so using it for both processes would remove the separation; at least the worker needs its own UID and a private folder.

*Source: https://raw.githubusercontent.com/oven-sh/bun/main/dockerhub/debian-slim/Dockerfile*

**Checked:** confirmed. The Dockerfile creates group and user bun with ID 1000. Addition: the Dockerfile has no USER line, so the image runs as root unless --user or an own USER line is set.

</details>

<details>
<summary>3. Appdata Backup (Commifreak) puts each container's appdata into its own archive, plus the container templates. Volumes outside appdata are optional; exclusions exist per container and globally.</summary>

Database and secret in the same worker folder land in the same archive, so encryption of the API keys does not protect against a stolen backup. Values in template variables are saved too.

*Source: https://github.com/Commifreak/unraid-appdata.backup*

**Checked:** confirmed. The project page names an own archive per container plus templates, optional volumes outside appdata, and exclusions per container and for all. Addition: it also backs up the flash drive. The page mentions no encryption of the archives.

</details>

<details>
<summary>3. Defaults of the plugin: allowed sources /mnt/user/appdata and /mnt/cache/appdata, external volumes 'no', exclusions empty. Containers are stopped for the backup, by default one after the other.</summary>

A secret on a host path outside appdata is left out by default, but then a restore alone is not enough: explain this and offer re-entering the API keys. Web must survive a stopped worker.

*Source: https://raw.githubusercontent.com/Commifreak/unraid-appdata.backup/master/src/include/ABSettings.php*

**Checked:** confirmed. ABSettings.php (master) has exactly these defaults: the two sources, backupExtVolumes 'no', empty exclude, dontStop 'no' and the method oneAfterTheOther.

</details>

<details>
<summary>3. The backup plugin skips named Docker volumes. A path mapped by two containers is written into both archives; the file read sets no permissions on the archives.</summary>

Data in named volumes is silently missing from such a backup. The shared socket folder should contain nothing of value.

*Source: https://raw.githubusercontent.com/Commifreak/unraid-appdata.backup/master/src/include/ABHelper.php*

**Checked:** confirmed. ABHelper.php skips host paths that do not start with '/' and logs the quoted text. Each container gets its own tar, duplicates are removed only within one container, and there is no chmod, chown or umask. The double copy applies only to paths inside the allowed appdata sources, or if external volumes are switched on. It follows from the code's per-container handling and is not stated in words. The skip of a named volume is logged only at debug level.

</details>

<details>
<summary>3. SQLite: a copy during a transaction can be corrupt; safe ways are VACUUM INTO, the backup API and sqlite3_rsync. Copying is also safe while no transaction runs, if a remaining -wal is copied too.</summary>

A cleanly stopped worker is fine for file backups: handle SIGTERM and close the database. Offer an own backup by VACUUM INTO for users who skip the stop.

*Source: https://www.sqlite.org/howtocorrupt.html*

**Checked:** confirmed. https://www.sqlite.org/howtocorrupt.html section 1.2 names sqlite3\_rsync, VACUUM INTO and the backup API, and allows copying while no transaction runs. Precisely: the page requires the -journal or -wal file to be copied too if the previous write transaction failed. Always copying an existing -wal is the safe reading.

</details>

<details>
<summary>4. SQLite's WAL mode needs shared memory through an mmapped file beside the database, unless exclusive locking mode is set before the first WAL access.</summary>

The file system must handle mmap and locks correctly. As only the worker opens the database, locking\_mode=EXCLUSIVE is an option that avoids the shared memory.

*Source: https://www.sqlite.org/wal.html*

**Checked:** confirmed. https://www.sqlite.org/wal.html sections 7 and 8 state both the mmapped wal-index file and the exception with EXCLUSIVE locking mode before the first WAL access. With EXCLUSIVE no other process can open the database alongside it.

</details>

<details>
<summary>4. In FUSE direct-io mode shared mmap is off by default unless the file system enables it by a flag.</summary>

A possible reason for WAL trouble on FUSE. Whether shfs uses direct-io was not found, so test WAL at start and report failure clearly.

*Source: https://docs.kernel.org/filesystems/fuse/fuse-io.html*

**Checked:** confirmed. The kernel documentation says shared mmap is disabled by default in direct-io mode and can be allowed with FUSE\_DIRECT\_IO\_ALLOW\_MMAP. The open point can be answered in part: Unraid has a tunable 'Direct IO' that mounts the user share file system with FUSE direct\_io; 'Auto selects No' (https://raw.githubusercontent.com/unraid/webgui/master/emhttp/languages/en\_US/helptext.txt). So it is off by default but may be on. A 2019 user report describes SQLite errors with it on Yes: https://forums.unraid.net/topic/82531-v670-direct-io-and-sqlite-corruption/. Whether shfs sets the mmap flag is open.

</details>

<details>
<summary>4. SQLite corruption was reported on Unraid in 2019 (6.7). Staff could not reproduce it at first and in September 2019 asked for tests of 6.7.3-rc3, with cautious wording. A single user report from July 2023 concerns 6.12.2 with /mnt/user/appdata and ZFS; no cause confirmed.</summary>

No proof of a general current defect, but reason enough to recommend a path without FUSE. The 2023 report: https://forums.unraid.net/bug-reports/stable-releases/sqlite-database-corruption-back-r2566/

*Source: https://forums.unraid.net/bug-reports/stable-releases/sqlite-db-corruption-testers-needed-r598/*

**Checked:** confirmed. limetech's post (July 2019, updated September 2019) and the July 2023 report by coldtech on 6.12.2 with ZFS read as described. The picture is incomplete. In October 2019 limetech was still testing for 6.8.0-rc2 and suspected a kernel I/O pattern with md/unraid, i.e. array disks rather than FUSE: https://forums.unraid.net/bug-reports/prereleases/sqlite-data-corruption-testing-r664/. 2023 is not the only later report: May 2020 (6.8.3, 'database locked'): https://forums.unraid.net/bug-reports/stable-releases/sqlite-database-corruption-issues-r949/, and August 2025, cause unconfirmed: https://forums.unraid.net/topic/192903-sqlite-database-corruption-again/. The final fix and official cause were not found (open).

</details>

<details>
<summary>4. The old Docker FAQ of the forum (from 2017) advises against /mnt/user/appdata and recommends /mnt/cache/appdata and a cache-only share.</summary>

Still useful as cautious advice, but it is old, and /mnt/cache exists only where the pool has that name. The path must stay editable.

*Source: https://forums.unraid.net/topic/57181-docker-faq/*

**Checked:** confirmed. Squid's FAQ entry of 26 May 2017 says this and advises a cache-only share. The reason given there is missing symlink support in FUSE, not SQLite. The current official documentation itself uses /mnt/user/appdata/myapp as its example (https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/managing-and-customizing-containers/), so the FAQ does not match today's official example.

</details>

<details>
<summary>4. Exclusive shares (since 6.12): the setting is off by default. If the share lies only on one pool with no secondary storage and is not exported by NFS, /mnt/user/&lt;share&gt; becomes a link to the pool directory.</summary>

Best advice: make appdata exclusive, or use the direct pool path. The program cannot rely on it, as it is off by default.

*Source: https://docs.unraid.net/unraid-os/release-notes/6.12.0/*

**Checked:** confirmed. The 6.12.0 release notes give default No, primary storage on a pool, secondary storage none, a symlink to the pool directory, and no exclusivity with NFS export. Addition: the share must also not exist on any other volume. Whether the default changed in 7.x was not found (open).

</details>

<details>
<summary>4. With exclusive shares, a user had trouble when all of /mnt/user was mounted into a container; mapping /mnt/user/appdata paths continued to work.</summary>

Map only the app's own folders.

*Source: https://forums.unraid.net/topic/197323-docker-mounts-for-shares-with-exclusive-access/*

**Checked:** confirmed. In the thread, mounting all of /mnt/user caused trouble, while /mnt/user/appdata/... worked for the poster and for moderator trurl. Kilrah's accepted answer is to pass only the needed paths. Kilrah's stated reason is safety (a container could wipe the whole server). The symlink explanation is the poster's assumption.

</details>

<details>
<summary>4. Unix sockets on Linux: connecting needs write permission on the socket file, and the permissions of the directory count. An existing socket file leads to EADDRINUSE.</summary>

Socket mode 0660 with the common group, and a directory that web may enter but not write. The worker must remove a stale socket at start.

*Source: https://man7.org/linux/man-pages/man7/unix.7.html*

**Checked:** confirmed. unix(7) states the write permission on the socket, that the directory's permissions count, and EADDRINUSE if the socket object already exists. The page also says portable programs should not rely on the socket file's permissions for security, so restrict the directory as well.

</details>

<details>
<summary>5. Docker keeps named volumes under /var/lib/docker/volumes/&lt;name&gt;/_data, and Unraid's start script uses /var/lib/docker as the Docker root on which docker.img or the directory is mounted.</summary>

Conclusion: named volumes lie in docker.img or the docker directory and are lost when it is deleted. Use them on Unraid at most for the socket, never for database or secret. Start script: https://raw.githubusercontent.com/unraid/webgui/master/etc/rc.d/rc.docker

*Source: https://docs.docker.com/engine/storage/volumes/*

**Checked:** confirmed. The Docker page shows the mountpoint /var/lib/docker/volumes/my-vol/\_data, and rc.docker sets DOCKER\_ROOT=/var/lib/docker. rc.docker does not mount anything itself; it only checks that something is mounted at DOCKER\_ROOT ('No image mounted at'). The loss of named volumes when docker.img is deleted remains a conclusion, not a quoted statement.

</details>

<details>
<summary>5. The Unraid documentation treats recreating the Docker image as harmless only when all changing data is mapped outside it. It does not mention named volumes.</summary>

Database and secret need host paths. Recreating docker.img is a normal repair step, so the design must survive it.

*Source: https://docs.unraid.net/unraid-os/troubleshooting/common-issues/docker-troubleshooting*

**Checked:** confirmed. The page contains the quoted condition in the section on reinstalling apps and does not mention named volumes.

</details>

<details>
<summary>5./6. Custom Docker networks are lost when the Docker image file is deleted and must be created again by hand.</summary>

Do not make a custom network a requirement. As web and worker talk through a socket file, they need no common network.

*Source: https://docs.unraid.net/unraid-os/troubleshooting/common-issues/docker-troubleshooting*

**Checked:** confirmed. The docker-troubleshooting page says this literally and has users recreate them with docker network create.

</details>

<details>
<summary>6. On the default bridge containers reach each other only by IP address; on user-defined networks also by name.</summary>

On Unraid's default bridge, http://radarr:7878 does not work. The help should name the server IP with the published port as the normal address; names only on a common custom network.

*Source: https://docs.docker.com/engine/network/drivers/bridge/*

**Checked:** confirmed. The Docker bridge page says so. Exception named there: the legacy --link option also allows names on the default bridge. Automatic resolution covers custom container names, not automatically generated ones.

</details>

<details>
<summary>6. The setting 'Preserve user defined networks' decides whether self-made networks survive stop and start of the Docker service; by default they are removed.</summary>

Whoever uses a custom network must turn this on; otherwise the container may lack its network after a restart.

*Source: https://raw.githubusercontent.com/unraid/webgui/master/emhttp/languages/en\_US/helptext.txt*

**Checked:** confirmed. The help text says user-created networks are removed by default. rc.docker removes networks unless DOCKER\_USER\_NETWORKS is 'preserve', and DockerSettings.page lists 'remove' (No) first.

</details>

<details>
<summary>6. With ipvlan in L2 mode containers cannot reach the host itself. Unraid uses ipvlan as default since 6.11.5 and has the setting 'Host access to custom networks', which is off by default.</summary>

If worker or Radarr/Sonarr sits on br0, access by server IP can fail. The connection test should name this cause. Unraid default: https://docs.unraid.net/unraid-os/release-notes/6.12.0/

*Source: https://docs.docker.com/engine/network/drivers/ipvlan/*

**Checked:** confirmed. The Docker ipvlan page confirms the isolation in L2 mode. The 6.12.0 notes name ipvlan as default since 6.11.5, and the help text says host access is disabled by default. Limits: the 6.12.4 notes say that switching off bridging on eth0 automatically enables macvlan (https://docs.unraid.net/unraid-os/release-notes/6.12.4/), so not every server uses ipvlan. The host access default comes from helptext.txt, not from the 6.12.0 notes.

</details>

<details>
<summary>6. In October 2026 (7.3.4) a container on an ipvlan VLAN could not get data from Radarr's published port although the TCP connection was set up; an iptables rule helped in that case.</summary>

The connection test needs a timeout for the answer, not only for the connection.

*Source: https://forums.unraid.net/topic/201101-docker-published-ports-on-host-unreachable-from-ipvlan-container-on-another-vlan-unraid-734/*

**Checked:** confirmed. The thread of 29/30 October 2026 (7.3.4) describes Seerr on ipvlan VLAN 30 and Radarr's port 7878: the TCP connection opens but no data arrives. An iptables raw/PREROUTING NOTRACK rule fixed it.

</details>

<details>
<summary>7. Unraid starts containers in the order of the Docker tab; a wait time in seconds can be set for each. The start script reads the list line by line and sleeps after a successful start; it does not check health.</summary>

Templates offer no dependency like depends\_on. If the worker starts later, web must keep running, show 'worker not reachable' and reconnect. Mount the socket's directory, not the socket file, since the worker creates it anew.

*Source: https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/managing-and-customizing-containers/*

**Checked:** confirmed. The documentation gives the order of the Docker tab and a wait time in seconds. rc.docker reads the list line by line, sleeps after a successful start if the wait is above 0, and has no container health check.

</details>

<details>
<summary>7. The start script skips containers whose host path is missing.</summary>

A shared socket directory on a volatile path such as /run would be missing after a reboot and could prevent autostart. Use a lasting folder, best on a pool path.

*Source: https://raw.githubusercontent.com/unraid/webgui/master/etc/rc.d/rc.docker*

**Checked:** confirmed. rc.docker, container\_paths\_exist: it reads the mount sources with docker inspect, logs a missing hostpath and returns 1, and the container is then not started. The /run consequence is a sound inference and was not tested.

</details>

<details>
<summary>8. Unraid's documentation describes the system as running on nearly any 64-bit x86_64 machine; no arm64 version is mentioned there.</summary>

For Unraid amd64 is enough; arm64 serves only other home servers. Old CPUs without AVX2 must be expected.

*Source: https://docs.unraid.net/unraid-os/getting-started/what-is-unraid*

**Checked:** confirmed. The page says 'nearly any 64-bit x86\_64 system' and does not mention arm64. A search found no official announcement of Unraid for ARM.

</details>

<details>
<summary>8. Bun's current documentation: one x64 build for Nehalem (SSE4.2) and newer, AVX2 is chosen at run time. SSE4.2 is mandatory. The notes for 1.4 (20 August 2026) say x64 releases ship only the baseline build.</summary>

From Bun 1.4 no separate image for old CPUs is needed; with an older Bun version use baseline explicitly. Release notes: https://bun.com/blog/bun-v1.4.md

*Source: https://bun.sh/docs/installation*

**Checked:** confirmed. The installation page names a single x64 binary for Nehalem/SSE4.2 with AVX2/AVX-512 chosen at run time. The 1.4 notes of 20 August 2026 say x64 releases ship only the baseline build. Addition: the -baseline names remain as aliases of the same binary. On AMD, Bulldozer or newer is required.

</details>

<details>
<summary>8. The official Bun Dockerfile (debian-slim) uses x64-baseline for amd64 and aarch64 for arm64.</summary>

The official image suits older Unraid machines and allows a multi-arch build without special effort.

*Source: https://raw.githubusercontent.com/oven-sh/bun/main/dockerhub/debian-slim/Dockerfile*

**Checked:** confirmed. The Dockerfile maps amd64 to x64-baseline and arm64 to aarch64. This was read on the main branch. Pin the image tag used and check that tag's Dockerfile.

</details>

<details>
<summary><b>Still open, and surprising</b></summary>

- Reading method: pages were read through WebFetch, which returns extracts from a small model. Check quotes and code lines at the source before relying on them literally. Unraid code was read on the master branch, not on the tags of 6.12 or 7.x.
- Not tested and no Unraid source found that shows the full set --user, --read-only, --cap-drop=ALL, --security-opt=no-new-privileges, --tmpfs, --group-add working in ExtraParams. It follows from the code and Docker's options. Whether the CA scan objects to any of them is unknown (only --cpuset-cpus and --restart=always were named).
- Whether CA accepts two templates from the same image for one program: no rule for or against it was found.
- Unix sockets on /mnt/user (shfs/FUSE): no reliable source found, neither for working nor for failing. Needs a test on a real server; until then recommend a direct pool path or an exclusive share.
- Whether shfs uses direct-io or permits shared mmap, and whether the SQLite corruption of 2019 was definitely fixed (and in which version): not confirmed. The 6.8.0 release notes could not be opened.
- The umask of the Unraid web interface when it creates folders, and so the real mode of a new appdata folder (0777 or 0755): not found. It decides whether a UID other than 99 can write there.
- The owner of folders that Docker itself creates for a bind mount (presumably root:root): the Docker pages read do not say so explicitly.
- How Fix Common Problems decides which shares count as appdata: the function getAppData() was not read.
- No source states outright that named volumes are lost with docker.img; this is concluded from the storage location. A forum thread (https://forums.unraid.net/topic/170666-extract-a-docker-volume-from-dockerimg/) only suggests it.
- Permissions and encryption of the archives of Appdata Backup: not documented; the file read sets no permissions.
- Which Unraid version is the newest stable today: release notes for 7.4.0 (10 November 2026) were read; 7.4.1 appeared only in search results. No date was found for Unraid 8. The CA help page on Compose packages returned 404.
- Unraid's exact minimum CPU (for example SSE4.2) was not found. An explicit statement that arm64 is unsupported was not found either; only x86\_64 is named.
- In which Bun version the run-time choice of AVX2 came was not verified; the 1.4 notes were read only in part.

</details>
