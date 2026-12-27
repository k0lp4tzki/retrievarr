# Verify: Unraid

[← All prompts](../README.md) · [Report](../../docs/reports/research-unraid.md)

|  |  |
|---|---|
| Part of | Research: containers on Unraid |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:18 (CET) |
| Runtime | 3 min |
| of which thinking | 1 min |
| Answers / tool calls | 5 / 66 |
| Output tokens | 17,170 |

## Prompt

```text
Project: a small self-hosted open source program (Bun, SQLite in WAL mode) for home servers with two
processes: "web" (page on port 7387) and "worker" (holds encrypted API keys, talks to Radarr and Sonarr). They
talk through a unix socket file. Planned are two containers from the same image with two different users and
one common group, so that web can read neither the database nor the secret of the worker; read-only root file
system, cap_drop ALL, no-new-privileges. It is a design only: write no files, download no files, run nothing
that changes the computer. Read public documentation with WebFetch and WebSearch (load WebSearch through
ToolSearch if needed). Today is December 27, 2026. Give only facts that you have read at a source, with its
address, and quote at most 15 words from any page. Name what you could not find out under "open". Mention no
private details in requests.

Check these statements of another agent about Unraid at their sources, or at better ones. Try to refute them.
Number them from 1 in the given order and give one verdict for each.

[
 {
  "number": 1,
  "statement": "1. Community Applications (CA) field reference: Repository is the image with tag; ExtraParams
  holds extra docker options (ports, paths and variables belong in Config); PostArgs is placed after the image
  name and replaces the default command. --cpuset-cpus is not allowed in ExtraParams, --restart=always is
  changed to unless-stopped, and unquoted shell operators in PostArgs get the app blocked.",
  "source": "https://ca.unraid.net/submit/help/xml-field-reference",
  "quote_or_line": "Do not use `--cpuset-cpus`.",
  "consequence": "Hardening options go in ExtraParams, the role (web/worker) in PostArgs as a plain word
  without shell operators."
 },
 {
  "number": 2,
  "statement": "1. Each Config entry needs nine attributes: Name, Target, Default, Mode, Description, Type,
  Display, Required, Mask. Types are Path, Port, Variable, Label, Device. Mask=true only hides the value in
  the form like a password. A Variable is always passed, even when empty.",
  "source": "https://ca.unraid.net/submit/help/xml-field-reference",
  "quote_or_line": "Write all nine attributes on each entry.",
  "consequence": "Mask is a display feature, not secret storage. Do not pass the worker secret as a template
  variable; let the worker create a file. The program must treat empty variables as unset."
 },
 {
  "number": 3,
  "statement": "1. Network in a CA template: bridge for most apps, or host or none. A named network that is
  missing on the server leaves the container without a network.",
  "source": "https://ca.unraid.net/submit/help/xml-field-reference",
  "quote_or_line": "If it is missing or does not exist on the server, the container gets no network.",
  "consequence": "Ship templates with Network=bridge; offer a custom network only as documentation."
 },
 {
  "number": 4,
  "statement": "1. The Unraid web interface builds one single 'docker create' from a template: ExtraParams is
  inserted unfiltered directly before '--' and the image, PostArgs after it. The command is run as a string
  through popen. (Read on the master branch, not on a 6.12 or 7.x tag.)",
  "source":
  "https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix.docker.manager/include/Helpers.php",
  "quote_or_line": "$xml['ExtraParams'], '-- '.escapeshellarg($xml['Repository'])",
  "consequence": "One template yields one container, so two templates are needed. Any docker create option can
  technically be carried in ExtraParams."
 },
 {
  "number": 5,
  "statement": "1. docker create has --user, --read-only, --cap-drop, --security-opt, --tmpfs, --group-add and
  --init.",
  "source": "https://docs.docker.com/reference/cli/docker/container/create/",
  "quote_or_line": "Mount the container's root filesystem as read only",
  "consequence": "Together with the unfiltered insertion, all wanted options should work through ExtraParams.
  This is a conclusion from two sources, not a test on Unraid."
 },
 {
  "number": 6,
  "statement": "1. CA wants one XML file per app template, and Support or Project is required (an app with
  neither is removed). So a support link is needed only if Project is missing, and it may be a forum thread or
  an issue tracker.",
  "source": "https://ca.unraid.net/submit/help/repository-xml",
  "quote_or_line": "Use one XML file per app template.",
  "consequence": "Plan two XML files with clear names; GitHub issues are sufficient as Support, a forum thread
  is not mandatory by this text."
 },
 {
  "number": 7,
  "statement": "1. Submission needs a public, active repository with an OSI-approved LICENSE at the root,
  ca_profile.xml with a non-empty Profile, valid template XML, and the Validate and Scan steps. All templates
  should sit in one repository.",
  "source": "https://ca.unraid.net/submit/help",
  "quote_or_line": "Do not make a separate submission for each app.",
  "consequence": "One template repository holds both XML files, ca_profile.xml and the licence."
 },
 {
  "number": 8,
  "statement": "1. A user report of August 2022 says a mistake in Extra Parameters while editing removes the
  container from the list and loses its configuration. The page shows no staff answer.",
  "source":
  "https://forums.unraid.net/bug-reports/stable-releases/errors-in-docker-extra-parameters-cause-container-to-vanish-and-config-data-to-be-lost-r2042/",
  "quote_or_line": "Report by ElectricBadger, 1 August 2022 (paraphrased)",
  "consequence": "Prefill ExtraParams completely so that users need not edit it. Whether current versions
  still do this is unknown."
 },
 {
  "number": 9,
  "statement": "2. Compose is not built into the current Unraid according to the documentation.",
  "source": "https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/overview/",
  "quote_or_line": "Unraid does not natively support Docker Compose.",
  "consequence": "Templates are the main road for Unraid 6.12/7; compose.yaml is the second one."
 },
 {
  "number": 10,
  "statement": "2. Native Compose, integrated in Community Apps, is announced for Unraid 8 (announcement
  August 2026) without a release date. The CA field reference already lists Compose fields, with MinVer 8.0.0
  or higher for Compose apps.",
  "source": "https://unraid.net/blog/unraid-8-announced",
  "quote_or_line": "Integrated into the Community Apps templating system",
  "consequence": "A clean compose.yaml is worth keeping for later, but it does not help Unraid 7 users through
  CA today. The MinVer detail is from ca.unraid.net/submit/help/xml-field-reference."
 },
 {
  "number": 11,
  "statement": "2. The original Docker Compose Manager: its author primeval_god wrote on 25 March 2026 that he
  intends to deprecate it. The successor is the fork Compose Manager Plus by mstrhakr; both have the same
  internal name and cannot be installed together.",
  "source": "https://forums.unraid.net/topic/197334-plugin-compose-manager-plus",
  "quote_or_line": "I intend to deprecate my plugin",
  "consequence": "Name Compose Manager Plus in the instructions, not the old plugin."
 },
 {
  "number": 12,
  "statement": "2. Compose Manager Plus has its own update check (automatic on page load or manual per stack,
  by SHA-256 digest); images pinned with @sha256 are skipped. Stacks lie by default in
  /boot/config/plugins/compose.manager/projects. It is verified on 7.2.3 and later only.",
  "source": "https://raw.githubusercontent.com/mstrhakr/compose_plugin/main/README.md",
  "quote_or_line": "Verified on unRAID 7.2.3 and later; earlier versions are not currently verified.",
  "consequence": "With Compose the check runs through the plugin; a digest pin turns it off. No secret belongs
  in the .env in the project folder on the boot device. 6.12 is not verified."
 },
 {
  "number": 13,
  "statement": "2. The Docker page of Unraid itself gives template and update status only to containers with
  the label net.unraid.docker.managed=dockerman; for others the status is set to null and the page shows
  'Compose' or '3rd Party' (master branch).",
  "source":
  "https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix.docker.manager/include/DockerClient.php",
  "quote_or_line": "if ($ct['Manager'] !== 'dockerman') {",
  "consequence": "The built-in update check works for template containers, not for Compose. With two
  templates, web and worker are updated separately: the socket protocol must tolerate different versions or
  report the mismatch clearly."
 },
 {
  "number": 14,
  "statement": "3. When a template container is created and the host path does not exist, the Unraid web
  interface creates it itself with mode 0777 (reduced by the process umask) and sets owner 99 and group 100.
  Existing folders are left alone (master branch).",
  "source":
  "https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix.docker.manager/include/Helpers.php",
  "quote_or_line": "@chown($hostConfig, 99);",
  "consequence": "Through templates new folders belong to nobody:users, not root. A process running as 99 can
  write there at once; a worker with another UID can do so only if the resulting mode allows it, or after a
  chown by the user."
 },
 {
  "number": 15,
  "statement": "3. With plain docker or -v syntax, Docker itself creates a missing host directory for a bind
  mount. The page does not name the owner.",
  "source": "https://docs.docker.com/reference/cli/docker/container/run/",
  "quote_or_line": "Docker automatically creates this directory on the host for you.",
  "consequence": "With Compose, plan for a folder the non-root process cannot write to: have the user create
  and chown it first. The container without CHOWN cannot repair it and must stop with a message giving the
  exact command."
 },
 {
  "number": 16,
  "statement": "3. 'New Permissions' sets owner and group to nobody/users (99/100), directories to drwxrwxrwx
  and writable files to -rw-rw-rw-. The page warns about including appdata.",
  "source": "https://raw.githubusercontent.com/unraid/webgui/master/emhttp/plugins/dynamix/NewPerms.page",
  "quote_or_line": "changes file and directory ownership to nobody/users (i.e., uid/gid to 99/100)",
  "consequence": "If run on appdata, database and secret become readable for everyone who can reach the path,
  and file modes no longer separate the users. Therefore do not mount the worker folder into web at all, and
  let the worker check owner and mode at start."
 },
 {
  "number": 17,
  "statement": "3. 'Docker Safe New Perms' (plugin Fix Common Problems) leaves out appdata shares, according
  to the forum administrator Squid. The script takes the excluded shares from a function getAppData(), and
  more can be added in a setting.",
  "source": "https://forums.unraid.net/topic/59696-docker-safe-new-permissions-what-does-it-do/",
  "quote_or_line": "without touching any of the APPDATA shares for docker applications",
  "consequence": "Name only this tool in the help. Folders outside a detected appdata share are not safe from
  it. Script:
  https://raw.githubusercontent.com/Squidly271/fix.common.problems/master/source/fix.common.problems/usr/local/emhttp/plugins/fix.common.problems/scripts/newperms.php"
 },
 {
  "number": 18,
  "statement": "3. The oven/bun image (debian-slim) creates user and group bun with ID 1000, not 99/100.",
  "source": "https://raw.githubusercontent.com/oven-sh/bun/main/dockerhub/debian-slim/Dockerfile",
  "quote_or_line": "groupadd bun --gid 1000",
  "consequence": "On Unraid the UIDs must be set by --user. 99:100 is the common pair on Unraid, so using it
  for both processes would remove the separation; at least the worker needs its own UID and a private folder."
 },
 {
  "number": 19,
  "statement": "3. Appdata Backup (Commifreak) puts each container's appdata into its own archive, plus the
  container templates. Volumes outside appdata are optional; exclusions exist per container and globally.",
  "source": "https://github.com/Commifreak/unraid-appdata.backup",
  "quote_or_line": "Backs up each container's appdata into its own archive, plus the container templates",
  "consequence": "Database and secret in the same worker folder land in the same archive, so encryption of the
  API keys does not protect against a stolen backup. Values in template variables are saved too."
 },
 {
  "number": 20,
  "statement": "3. Defaults of the plugin: allowed sources /mnt/user/appdata and /mnt/cache/appdata, external
  volumes 'no', exclusions empty. Containers are stopped for the backup, by default one after the other.",
  "source":
  "https://raw.githubusercontent.com/Commifreak/unraid-appdata.backup/master/src/include/ABSettings.php",
  "quote_or_line": "backupExtVolumes: 'no'; backupMethod: oneAfterTheOther (values, paraphrased)",
  "consequence": "A secret on a host path outside appdata is left out by default, but then a restore alone is
  not enough: explain this and offer re-entering the API keys. Web must survive a stopped worker."
 },
 {
  "number": 21,
  "statement": "3. The backup plugin skips named Docker volumes. A path mapped by two containers is written
  into both archives; the file read sets no permissions on the archives.",
  "source":
  "https://raw.githubusercontent.com/Commifreak/unraid-appdata.backup/master/src/include/ABHelper.php",
  "quote_or_line": "is a Docker volume, not a folder on the host, so it is not backed up.",
  "consequence": "Data in named volumes is silently missing from such a backup. The shared socket folder
  should contain nothing of value."
 },
 {
  "number": 22,
  "statement": "3. SQLite: a copy during a transaction can be corrupt; safe ways are VACUUM INTO, the backup
  API and sqlite3_rsync. Copying is also safe while no transaction runs, if a remaining -wal is copied too.",
  "source": "https://www.sqlite.org/howtocorrupt.html",
  "quote_or_line": "The backup copy then might contain some old and some new content",
  "consequence": "A cleanly stopped worker is fine for file backups: handle SIGTERM and close the database.
  Offer an own backup by VACUUM INTO for users who skip the stop."
 },
 {
  "number": 23,
  "statement": "4. SQLite's WAL mode needs shared memory through an mmapped file beside the database, unless
  exclusive locking mode is set before the first WAL access.",
  "source": "https://www.sqlite.org/wal.html",
  "quote_or_line": "The wal-index is implemented using an ordinary file that is mmapped for robustness.",
  "consequence": "The file system must handle mmap and locks correctly. As only the worker opens the database,
  locking_mode=EXCLUSIVE is an option that avoids the shared memory."
 },
 {
  "number": 24,
  "statement": "4. In FUSE direct-io mode shared mmap is off by default unless the file system enables it by a
  flag.",
  "source": "https://docs.kernel.org/filesystems/fuse/fuse-io.html",
  "quote_or_line": "Shared mmap is disabled by default.",
  "consequence": "A possible reason for WAL trouble on FUSE. Whether shfs uses direct-io was not found, so
  test WAL at start and report failure clearly."
 },
 {
  "number": 25,
  "statement": "4. SQLite corruption was reported on Unraid in 2019 (6.7). Staff could not reproduce it at
  first and in September 2019 asked for tests of 6.7.3-rc3, with cautious wording. A single user report from
  July 2023 concerns 6.12.2 with /mnt/user/appdata and ZFS; no cause confirmed.",
  "source": "https://forums.unraid.net/bug-reports/stable-releases/sqlite-db-corruption-testers-needed-r598/",
  "quote_or_line": "may have got to the bottom of this",
  "consequence": "No proof of a general current defect, but reason enough to recommend a path without FUSE.
  The 2023 report:
  https://forums.unraid.net/bug-reports/stable-releases/sqlite-database-corruption-back-r2566/"
 },
 {
  "number": 26,
  "statement": "4. The old Docker FAQ of the forum (from 2017) advises against /mnt/user/appdata and
  recommends /mnt/cache/appdata and a cache-only share.",
  "source": "https://forums.unraid.net/topic/57181-docker-faq/",
  "quote_or_line": "Always reference your appdata via /mnt/cache/appdata/APP_NAME.",
  "consequence": "Still useful as cautious advice, but it is old, and /mnt/cache exists only where the pool
  has that name. The path must stay editable."
 },
 {
  "number": 27,
  "statement": "4. Exclusive shares (since 6.12): the setting is off by default. If the share lies only on one
  pool with no secondary storage and is not exported by NFS, /mnt/user/<share> becomes a link to the pool
  directory.",
  "source": "https://docs.unraid.net/unraid-os/release-notes/6.12.0/",
  "quote_or_line": "If a share is NFS-exported it cannot be exclusive",
  "consequence": "Best advice: make appdata exclusive, or use the direct pool path. The program cannot rely on
  it, as it is off by default."
 },
 {
  "number": 28,
  "statement": "4. With exclusive shares, a user had trouble when all of /mnt/user was mounted into a
  container; mapping /mnt/user/appdata paths continued to work.",
  "source": "https://forums.unraid.net/topic/197323-docker-mounts-for-shares-with-exclusive-access/",
  "quote_or_line": "Accepted solution by Kilrah: mount only what is needed (paraphrased)",
  "consequence": "Map only the app's own folders."
 },
 {
  "number": 29,
  "statement": "4. Unix sockets on Linux: connecting needs write permission on the socket file, and the
  permissions of the directory count. An existing socket file leads to EADDRINUSE.",
  "source": "https://man7.org/linux/man-pages/man7/unix.7.html",
  "quote_or_line": "On Linux, connecting to a stream socket object requires write permission on that socket.",
  "consequence": "Socket mode 0660 with the common group, and a directory that web may enter but not write.
  The worker must remove a stale socket at start."
 },
 {
  "number": 30,
  "statement": "5. Docker keeps named volumes under /var/lib/docker/volumes/<name>/_data, and Unraid's start
  script uses /var/lib/docker as the Docker root on which docker.img or the directory is mounted.",
  "source": "https://docs.docker.com/engine/storage/volumes/",
  "quote_or_line": "/var/lib/docker/volumes/my-vol/_data",
  "consequence": "Conclusion: named volumes lie in docker.img or the docker directory and are lost when it is
  deleted. Use them on Unraid at most for the socket, never for database or secret. Start script:
  https://raw.githubusercontent.com/unraid/webgui/master/etc/rc.d/rc.docker"
 },
 {
  "number": 31,
  "statement": "5. The Unraid documentation treats recreating the Docker image as harmless only when all
  changing data is mapped outside it. It does not mention named volumes.",
  "source": "https://docs.unraid.net/unraid-os/troubleshooting/common-issues/docker-troubleshooting",
  "quote_or_line": "provided all variable data was mapped outside the Docker image file",
  "consequence": "Database and secret need host paths. Recreating docker.img is a normal repair step, so the
  design must survive it."
 },
 {
  "number": 32,
  "statement": "5./6. Custom Docker networks are lost when the Docker image file is deleted and must be
  created again by hand.",
  "source": "https://docs.unraid.net/unraid-os/troubleshooting/common-issues/docker-troubleshooting",
  "quote_or_line": "Custom Docker networks do not persist if the Docker image file is deleted.",
  "consequence": "Do not make a custom network a requirement. As web and worker talk through a socket file,
  they need no common network."
 },
 {
  "number": 33,
  "statement": "6. On the default bridge containers reach each other only by IP address; on user-defined
  networks also by name.",
  "source": "https://docs.docker.com/engine/network/drivers/bridge/",
  "quote_or_line": "User-defined bridges provide automatic DNS resolution between containers.",
  "consequence": "On Unraid's default bridge, http://radarr:7878 does not work. The help should name the
  server IP with the published port as the normal address; names only on a common custom network."
 },
 {
  "number": 34,
  "statement": "6. The setting 'Preserve user defined networks' decides whether self-made networks survive
  stop and start of the Docker service; by default they are removed.",
  "source": "https://raw.githubusercontent.com/unraid/webgui/master/emhttp/languages/en_US/helptext.txt",
  "quote_or_line": "User created networks are networks created by the user outside of the GUI.",
  "consequence": "Whoever uses a custom network must turn this on; otherwise the container may lack its
  network after a restart."
 },
 {
  "number": 35,
  "statement": "6. With ipvlan in L2 mode containers cannot reach the host itself. Unraid uses ipvlan as
  default since 6.11.5 and has the setting 'Host access to custom networks', which is off by default.",
  "source": "https://docs.docker.com/engine/network/drivers/ipvlan/",
  "quote_or_line": "the containers can NOT ping the underlying host interfaces",
  "consequence": "If worker or Radarr/Sonarr sits on br0, access by server IP can fail. The connection test
  should name this cause. Unraid default: https://docs.unraid.net/unraid-os/release-notes/6.12.0/"
 },
 {
  "number": 36,
  "statement": "6. In October 2026 (7.3.4) a container on an ipvlan VLAN could not get data from Radarr's
  published port although the TCP connection was set up; an iptables rule helped in that case.",
  "source":
  "https://forums.unraid.net/topic/201101-docker-published-ports-on-host-unreachable-from-ipvlan-container-on-another-vlan-unraid-734/",
  "quote_or_line": "The TCP handshake completes, but no data is ever accepted afterward.",
  "consequence": "The connection test needs a timeout for the answer, not only for the connection."
 },
 {
  "number": 37,
  "statement": "7. Unraid starts containers in the order of the Docker tab; a wait time in seconds can be set
  for each. The start script reads the list line by line and sleeps after a successful start; it does not
  check health.",
  "source":
  "https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/managing-and-customizing-containers/",
  "quote_or_line": "Use trial and error to determine the best wait times for your setup.",
  "consequence": "Templates offer no dependency like depends_on. If the worker starts later, web must keep
  running, show 'worker not reachable' and reconnect. Mount the socket's directory, not the socket file, since
  the worker creates it anew."
 },
 {
  "number": 38,
  "statement": "7. The start script skips containers whose host path is missing.",
  "source": "https://raw.githubusercontent.com/unraid/webgui/master/etc/rc.d/rc.docker",
  "quote_or_line": "Skipped if missing, already running, or host path missing (paraphrased)",
  "consequence": "A shared socket directory on a volatile path such as /run would be missing after a reboot
  and could prevent autostart. Use a lasting folder, best on a pool path."
 },
 {
  "number": 39,
  "statement": "8. Unraid's documentation describes the system as running on nearly any 64-bit x86_64 machine;
  no arm64 version is mentioned there.",
  "source": "https://docs.unraid.net/unraid-os/getting-started/what-is-unraid",
  "quote_or_line": "nearly any 64-bit x86_64 system",
  "consequence": "For Unraid amd64 is enough; arm64 serves only other home servers. Old CPUs without AVX2 must
  be expected."
 },
 {
  "number": 40,
  "statement": "8. Bun's current documentation: one x64 build for Nehalem (SSE4.2) and newer, AVX2 is chosen
  at run time. SSE4.2 is mandatory. The notes for 1.4 (20 August 2026) say x64 releases ship only the baseline
  build.",
  "source": "https://bun.sh/docs/installation",
  "quote_or_line": "Bun does not support x64 CPUs without the SSE4.2 extension.",
  "consequence": "From Bun 1.4 no separate image for old CPUs is needed; with an older Bun version use
  baseline explicitly. Release notes: https://bun.com/blog/bun-v1.4.md"
 },
 {
  "number": 41,
  "statement": "8. The official Bun Dockerfile (debian-slim) uses x64-baseline for amd64 and aarch64 for
  arm64.",
  "source": "https://raw.githubusercontent.com/oven-sh/bun/main/dockerhub/debian-slim/Dockerfile",
  "quote_or_line": "amd64 maps to x64-baseline, arm64 to aarch64 (paraphrased)",
  "consequence": "The official image suits older Unraid machines and allows a multi-arch build without special
  effort."
 }
]
```
