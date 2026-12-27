# Research: images, containers and publishing

[← All review rounds](../review-rounds.md)

Three agents read documentation and source code about the Bun images, about Docker at runtime and about publishing safely. Three others check every statement.

|  |  |
|---|---|
| Start | Dec 27, 09:13 (CET) |
| Duration | 5 min |
| Agents | 6, 0:16 h in total |
| Reasoning | level medium, 0:01 h of pure thinking time |
| Tool calls | 375 |
| Prompts | [prompts/research-docker](../../prompts/research-docker/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

The basis is public documentation and source code. Under every statement stands what follows from it for Retrievarr.

## The image

42 statements, each checked against the source code by a second agent.

<details>
<summary>oven/bun has five variants for 1.4.5: 1.4.5 (default), -debian, -slim, -alpine, -distroless. Each is listed for amd64 and arm64. On the day of reading, the 1.4 tags had the same digests as the 1.4.5 tags.</summary>

Only amd64 and arm64 can be offered; 32-bit ARM is not possible with the official images. The 1.4 tag moves, so use the full version plus digest.

*Source: https://hub.docker.com/v2/repositories/oven/bun/tags?page\_size=100&amp;name=1.4*

**Checked:** confirmed. Docker Hub tag list: 1.4.5, -debian, -slim, -alpine, -distroless, each amd64 and arm64; every 1.4\* tag has the same index digest as its 1.4.5\* counterpart. Context the statement omits: 1.4.5 is no longer the newest version. Tags 1.5.0, 1.5, 1 and latest were pushed 2026-12-18 (https://hub.docker.com/v2/repositories/oven/bun/tags?page\_size=100&amp;ordering=last\_updated).

</details>

<details>
<summary>Index digests for 1.4.5: slim sha256:b780593f3e10918cbdaec3d5a08d52224b9198069a65eb47812085c2ec007643; distroless sha256:3a210956422ad81cf7532e1fc1f2eb9275d6ef4c2337a9d25d530f798e80726a; alpine sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b.</summary>

Pin the index digest, not a per-architecture digest, so one FROM line serves amd64 and arm64. Check again when implementing.

*Source: https://hub.docker.com/v2/repositories/oven/bun/tags?page\_size=100&amp;name=1.4*

**Checked:** confirmed. All three digests match character for character in the tag list; slim and distroless also match on their single-tag API pages, where they are the index digests, distinct from the per-architecture digests.

</details>

<details>
<summary>The 1.4.5 tags were last updated on 2026-11-19, the release day, and still showed that date on 2026-12-27.</summary>

Debian or Alpine fixes since then are not in this image. Fewer packages (distroless), or copying the bun binary onto a fresher pinned base, reduces that exposure.

*Source: https://hub.docker.com/v2/repositories/oven/bun/tags?page\_size=100&amp;name=1.4*

**Checked:** confirmed. All 1.4.5\* tags show last\_updated 2026-11-19 (08:49 to 08:51 UTC); https://bun.com/blog/bun-v1.4.5 gives November 19, 2026 as release date. Newer base images may exist under 1.5.0 (pushed 2026-12-18), so waiting for a 1.4.5 rebuild is not the only route. That a specific Debian or Alpine fix is missing was not checked.

</details>

<details>
<summary>Compressed amd64 size of 1.4.5-distroless is about 58.4 MB.</summary>

Smallest of the two sizes checked; slim is about 25 MB larger.

*Source: https://hub.docker.com/v2/repositories/oven/bun/tags/1.4.5-distroless*

**Checked:** confirmed. API shows amd64 58,417,500 bytes. Consequence is right for the two sizes compared, but distroless is not the smallest variant: 1.4.5-alpine is 57,318,689 bytes on amd64 (tag list).

</details>

<details>
<summary>Compressed amd64 size of 1.4.5-slim is about 83.6 MB.</summary>

Size alone hardly decides the choice; shell and package count matter more.

*Source: https://hub.docker.com/v2/repositories/oven/bun/tags/1.4.5-slim*

**Checked:** confirmed. API shows amd64 83,556,441 bytes for 1.4.5-slim, about 25.1 MB more than distroless.

</details>

<details>
<summary>The 1.4.5 slim image is built on debian:trixie-slim. It creates group and user bun with gid/uid 1000 and a home directory, but has no USER instruction.</summary>

Without USER in our Dockerfile or user: in compose it runs as root. Uid 1000 is often a real host user, so choose two other numeric ids for web and worker.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/dockerhub/debian-slim/Dockerfile*

**Checked:** confirmed. Dockerfile at tag bun-v1.4.5: FROM debian:trixie-slim, groupadd gid 1000, useradd uid 1000 with --create-home, no USER. WORKDIR is /home/bun/app, so set our own WORKDIR.

</details>

<details>
<summary>The 1.4.5 debian image has debian:trixie as its runtime base, the same bun user with uid/gid 1000, and no USER instruction.</summary>

Full Debian brings more packages without benefit for a program with no dependencies.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/dockerhub/debian/Dockerfile*

**Checked:** confirmed. Final stage FROM debian:trixie (build stage is trixie-slim), same user bun 1000/1000, no USER.

</details>

<details>
<summary>The 1.4.5 alpine image uses alpine:3.24 and the musl builds, adds libgcc and libstdc++, creates bun with uid/gid 1000, and sets no USER.</summary>

Usable, but a different libc build than on a glibc development machine, so it would need its own test run.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/dockerhub/alpine/Dockerfile*

**Checked:** confirmed. Both stages FROM alpine:3.24, builds x64-musl-baseline and aarch64-musl, apk add libgcc libstdc++, user 1000, no USER.

</details>

<details>
<summary>The 1.4.5 distroless image is based on gcr.io/distroless/base-nossl-debian13, uses bun itself as ENTRYPOINT, and creates no user and sets no USER.</summary>

No bun user exists here. Set numeric users explicitly. command: in compose is appended to bun, so it holds only flags and the script path.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/dockerhub/distroless/Dockerfile*

**Checked:** confirmed. Final stage FROM gcr.io/distroless/base-nossl-debian13, ENTRYPOINT \["/usr/local/bin/bun"\], no user creation, USER, WORKDIR or CMD. The base is referenced without a digest or explicit tag, and WORKDIR must be set by us.

</details>

<details>
<summary>Distroless images contain no shell or package manager, and ENTRYPOINT must be written in vector form. Tags nonroot and debug exist for base-nossl-debian13.</summary>

Less for an attacker to use, but docker exec with a shell does not work, and RUN steps such as mkdir or chown need a build stage plus COPY --chown.

*Source: https://raw.githubusercontent.com/GoogleContainerTools/distroless/main/README.md*

**Checked:** confirmed. README says so on shells and package managers, requires vector form for ENTRYPOINT, and lists latest, nonroot, debug and debug-nonroot for base-nossl-debian13.

</details>

<details>
<summary>The distroless project defines its nonroot user id as 65532.</summary>

One shared nonroot user is not enough for our separation; assign two different numeric ids. Avoid 65532 for either so it is not confused with other distroless containers.

*Source: https://raw.githubusercontent.com/GoogleContainerTools/distroless/main/common/variables.bzl*

**Checked:** confirmed. variables.bzl contains NONROOT = 65532 (also NOBODY = 65534, ROOT = 0). 65534 should be avoided for the same reason.

</details>

<details>
<summary>base-nossl contains the contents of static (ca-certificates, tzdata, /tmp, a root passwd entry) plus glibc.</summary>

CA certificates and time zones are present for HTTPS connections and TZ. Libraries beyond glibc should not be assumed.

*Source: https://raw.githubusercontent.com/GoogleContainerTools/distroless/main/base/README.md*

**Checked:** confirmed. base/README.md: static has ca-certificates, a root passwd entry, /tmp and tzdata; base-nossl is that plus glibc. Whether Bun uses the system CA store or its own bundled roots by default was not checked, so do not take the HTTPS consequence from this source.

</details>

<details>
<summary>The slim entrypoint script puts bun in front when the first argument is a flag, not a command, or a non-executable file, and then uses exec.</summary>

Even in slim, bun becomes PID 1 (without an init) and receives the signals. Setting our own exec-form ENTRYPOINT avoids the script.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/dockerhub/debian-slim/docker-entrypoint.sh*

**Checked:** confirmed. Script prepends /usr/local/bin/bun in exactly these three cases and always ends with exec "$@".

</details>

<details>
<summary>In 1.4.5 there is one x64 binary for Nehalem (SSE4.2), which picks AVX2/AVX-512 code at run time. The baseline names are aliases. Minimum is Intel Nehalem or AMD Bulldozer; CPUs without SSE4.2 are not supported.</summary>

No separate baseline image is needed. According to the documentation, Celerons and old Xeons without AVX are covered if they have SSE4.2.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/installation.mdx*

**Checked:** confirmed. installation.mdx at bun-v1.4.5: one x64 binary per platform targeting Nehalem (SSE4.2), run-time selection of AVX2/AVX-512, Nehalem or Bulldozer minimum, baseline names are aliases, no support without SSE4.2.

</details>

<details>
<summary>The 1.4.0 release notes confirm that the separate Haswell build was dropped and the baseline download names contain the same binary.</summary>

Advice from the 1.3 era to choose baseline is outdated for 1.4.x.

*Source: https://bun.com/blog/bun-v1.4.0*

**Checked:** confirmed. Later part of the 1.4.0 post: the separate -march=haswell build is gone and the -baseline URLs and npm packages contain the same binary.

</details>

<details>
<summary>All 1.4.5 Dockerfiles checked download the x64-baseline asset on amd64 and stop the build on any architecture other than amd64/arm64.</summary>

The official images already use the build for older home servers.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/dockerhub/debian-slim/Dockerfile*

**Checked:** confirmed. Checked in all four Dockerfiles (debian, slim, alpine, distroless): x64-baseline, or x64-musl-baseline on alpine; any other architecture exits with status 1. Since 1.4 this is the same binary as the normal build, so it is no special build for old servers.

</details>

<details>
<summary>Issue 30613 reports crashes on older CPUs and VMs. One analysed case was a QEMU virtual CPU without SSE4.1/SSE4.2/POPCNT; passing the host CPU through was suggested. A reporter said 1.4.2 worked. Closed 2026-10-20.</summary>

Document for users with Proxmox or other VMs: set the CPU type to host, because the default virtual CPU can lack SSE4.2 even on good hardware.

*Source: https://github.com/oven-sh/bun/issues/30613*

**Checked:** confirmed. Issue page: QEMU vCPU exposing only SSE3, a startup diagnostic suggesting '-cpu host', one reporter (Celeron J1900) said 1.4.2 worked, closed as completed 2026-10-20 via PR 46021. The page does not show that a reporter confirmed host passthrough as a fix. The Proxmox advice is an inference.

</details>

<details>
<summary>Bun links its own SQLite build statically on Linux. The page does not name musl, Alpine or distroless.</summary>

No libsqlite3 package is needed, so bun:sqlite should work in distroless and alpine. That is an inference: confirm it with a test in the built image.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/runtime/sqlite.mdx*

**Checked:** confirmed. sqlite.mdx says Bun links its own SQLite statically on Linux and Windows; musl, Alpine and distroless are not mentioned. The inference is correctly marked as needing a test.

</details>

<details>
<summary>Bun 1.4.5 is a security release and raised the bundled SQLite from 3.53.4 to 3.54.1.</summary>

SQLite fixes arrive only with a new Bun version, not through OS packages. Bun image updates therefore need to be prompt.

*Source: https://bun.com/blog/bun-v1.4.5*

**Checked:** confirmed. Release post calls it a security release and lists SQLite 3.53.4 to 3.54.1. Bun 1.5.0 (December 18, 2026) also lists SQLite 3.54.1 (https://bun.com/blog/bun-v1.5.0).

</details>

<details>
<summary>SQLite places the -wal and -shm files in the same folder as the database.</summary>

The worker needs a writable folder, not only a writable file. Mount that volume in the worker only, separate from the socket volume.

*Source: https://sqlite.org/tempfiles.html*

**Checked:** confirmed. tempfiles.html: both files are in the database's directory with suffixes -wal and -shm. Exception: with exclusive locking mode the -shm file is never created.

</details>

<details>
<summary>On Unix, SQLite looks for its temporary folder in this order: pragma/global variable, SQLITE_TMPDIR, TMPDIR, /var/tmp, /usr/tmp, /tmp, current folder. WAL and journals always go to disk; other temporary data depends on temp_store.</summary>

With a read-only root, give the worker a small tmpfs at /tmp (or set TMPDIR). PRAGMA temp\_store=MEMORY is an additional option.

*Source: https://sqlite.org/tempfiles.html*

**Checked:** confirmed. Search order matches the page, and rollback journal, super-journal, statement journals, WAL and shm are always on disk. SQLite takes the first directory that exists and is writable, so on a read-only root with tmpfs at /tmp it should fall through /var/tmp to /tmp; setting SQLITE\_TMPDIR or TMPDIR makes it explicit.

</details>

<details>
<summary>WAL does not work over a network file system; all processes using the database must be on one host.</summary>

State in the installation guide that the data volume must be local, not NFS or SMB from a NAS.

*Source: https://www.sqlite.org/wal.html*

**Checked:** confirmed. wal.html, first disadvantage: all processes on the same host, does not work over a network filesystem.

</details>

<details>
<summary>The transpiler cache stores output for source files over 4 KB in the platform cache folder. BUN_RUNTIME_TRANSPILER_CACHE_PATH set to 0 or empty disables it, and Bun's Docker images do this already.</summary>

No writable cache folder is needed. Set the variable to 0 explicitly anyway, so it survives a change of base image.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/runtime/environment-variables.mdx*

**Checked:** confirmed. environment-variables.mdx states the 4 KB threshold, disabling by empty string or 0, and that Bun's Docker images do it. All four 1.4.5 Dockerfiles default the variable to 0.

</details>

<details>
<summary>TMPDIR sets the folder for intermediate files; the default on Linux is /tmp. DO_NOT_TRACK=1 disables crash report uploads and telemetry. BUN_OPTIONS adds command-line arguments to every Bun start.</summary>

Plan a tmpfs at /tmp and set DO\_NOT\_TRACK=1. Whoever controls the environment can change Bun's behaviour via BUN\_OPTIONS, so pass only named variables.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/runtime/environment-variables.mdx*

**Checked:** confirmed. All three settings match. Nuance: the page says crash report uploads are on by default on macOS and Windows, and that no other telemetry is sent at present, so on Linux DO\_NOT\_TRACK=1 is mainly a precaution.

</details>

<details>
<summary>Bun loads .env files automatically. --no-env-file switches this off, and env = false in bunfig.toml has the same effect. Files named with --env-file still load.</summary>

Put --no-env-file in the ENTRYPOINT and keep .env out of the image through .dockerignore.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/runtime/environment-variables.mdx*

**Checked:** confirmed. Page documents --no-env-file, env = false in bunfig.toml, and that explicit --env-file files still load.

</details>

<details>
<summary>bun run reads only the local bunfig.toml; the global .bunfig.toml is read only by package manager commands. A local file can set preload scripts that run before the program.</summary>

A writable working directory would let someone inject code at the next start. WORKDIR must be a root-owned, read-only app folder, never the data volume.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/runtime/bunfig.mdx*

**Checked:** confirmed. bunfig.mdx: bun run loads only the local bunfig.toml, only package manager commands read the global file, preload runs before the file or script. The injection consequence is a sound inference.

</details>

<details>
<summary>--config (-c) names the config file; the default is bunfig.toml in the current folder. --no-install disables auto-install. No switch for ignoring bunfig.toml entirely was seen on this page.</summary>

Ship our own minimal bunfig.toml (env = false, install.auto = "disable") in the app folder and name it with --config.

*Source: https://bun.com/docs/runtime.md*

**Checked:** confirmed. Same wording for --config and --no-install in the 1.4.5 source (docs/snippets/cli/run.mdx); no flag that ignores bunfig.toml is listed. The cited bun.com page is the current documentation, not fixed to 1.4.5, so cite the tagged file instead. Whether --config fully replaces a bunfig.toml in the working directory is not stated: open, needs a test.

</details>

<details>
<summary>If there is no node_modules folder in the importing file's folder or any parent, Bun installs imported packages from the network while running.</summary>

Important here: a program with no dependencies has no node\_modules, so a mistyped import could fetch foreign code. Use --no-install and install.auto = "disable".

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/runtime/auto-install.mdx*

**Checked:** confirmed. auto-install.mdx: no node\_modules in the importing file's directory or higher triggers on-the-fly installation. bunfig.mdx documents install.auto = "disable" as never auto-install. Exception on the page: auto-install is off if a security scanner is configured or the relevant bunfig.toml or package.json cannot be parsed.

</details>

<details>
<summary>Compiled executables do not load tsconfig.json and package.json by default, but do load .env and bunfig.toml. --no-compile-autoload-dotenv and --no-compile-autoload-bunfig switch those off.</summary>

bun build --compile is the alternative with a documented complete switch-off, at the cost of a build step. BUN\_BE\_BUN=1 still turns such a file into the full bun.

*Source: https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/bundler/executables.mdx*

**Checked:** confirmed. Correct for 1.4.5: executables.mdx gives exactly these defaults, flags and BUN\_BE\_BUN=1. It changes with 1.5.0: that post says compiled executables no longer read .env or bunfig.toml by default. Pass the flags explicitly to be safe in both versions.

</details>

<details>
<summary>HEALTHCHECK accepts an exec array. Exit code 0 is healthy, 1 unhealthy, 2 reserved. Defaults: interval 30s, timeout 30s, start-period 0s, retries 3.</summary>

Without a shell, call bun in exec form with a small check script from the image, and let it return only 0 or 1.

*Source: https://docs.docker.com/reference/dockerfile/*

**Checked:** confirmed. Dockerfile reference: shell command or exec array; codes 0, 1, 2 (reserved); interval 30s, timeout 30s, start-period 0s, retries 3. Also start-interval 5s, from Docker Engine 25.0.

</details>

<details>
<summary>In compose, a healthcheck test list starting with CMD runs without a shell. CMD-SHELL and the plain string form use /bin/sh.</summary>

In distroless only the CMD list works. Give web and worker separate checks in compose: web requests port 7387 locally, the worker checks its socket.

*Source: https://docs.docker.com/reference/compose-file/workload-spec/*

**Checked:** confirmed. Page: list must start with NONE, CMD or CMD-SHELL; CMD-SHELL uses the container's default shell (/bin/sh on Linux); a string equals CMD-SHELL. That CMD runs without a shell is implied by this contrast and not stated outright in the text I got.

</details>

<details>
<summary>Inside a PID namespace, PID 1 receives only signals for which it has installed a handler; SIGKILL and SIGSTOP from outside are always enforced.</summary>

Without a SIGTERM handler or an init, docker stop waits and then kills the process. Install SIGTERM and SIGINT handlers in both processes.

*Source: https://man7.org/linux/man-pages/man7/pid\_namespaces.7.html*

**Checked:** confirmed. pid\_namespaces(7): init gets only signals it has a handler for, also when sent from an ancestor namespace, except SIGKILL and SIGSTOP from an ancestor, which are forced. Inside the namespace even those do not reach init.

</details>

<details>
<summary>A Bun proposal to make PID 1 react to SIGINT, SIGTERM and SIGHUP describes them as ignored today. It was closed for inactivity on 2026-11-14 without being merged.</summary>

Do not rely on Bun for this. The later proposal 47717 is also shown as closed, not merged.

*Source: https://github.com/oven-sh/bun/issues/38843*

**Checked:** confirmed. 38843 is a pull request (the /issues/ address leads to it), opened 2026-08-15, closed unmerged by a bot on 2026-11-14 after more than 90 days of inactivity; it says Bun as PID 1 ignores SIGINT, SIGTERM and SIGHUP. PR 47717 was closed unmerged as stale on 2026-11-17. Its main subject is O\_NONBLOCK on stdio; PID 1 behaviour is only a side effect. Open: whether 1.5.0 changed this; I found no mention in the parts of its post I read (the last roughly 15,000 characters were not read).

</details>

<details>
<summary>Bun's guide uses process.on for signals. Exit handlers do not run if a signal without a listener ends the process.</summary>

The handler must close the server and database itself and then call process.exit().

*Source: https://bun.com/docs/guides/process/os-signals*

**Checked:** confirmed. Guide shows process.on("SIGINT") and says neither exit nor beforeExit fires when a signal without a listener kills the process; it recommends calling process.exit() inside the listener. The guide is current documentation, not fixed to 1.4.5.

</details>

<details>
<summary>Compose init: true runs an init as PID 1 that forwards signals and cleans up processes. The default stop signal is SIGTERM, with 10 seconds before SIGKILL. user, read_only and tmpfs (with mode, uid, gid) are supported.</summary>

Set init: true as well as own handlers, and give tmpfs per container its own uid and strict mode. No init program is needed in the image.

*Source: https://docs.docker.com/reference/compose-file/container-spec/*

**Checked:** confirmed. container-spec: init forwards signals and reaps processes, stop\_signal defaults to SIGTERM, stop\_grace\_period to 10 seconds; user, read\_only and tmpfs with mode, uid, gid are documented. The init binary is platform specific.

</details>

<details>
<summary>Docker recommends the form name:tag@sha256:digest. The digest decides what is used; the price is that security fixes no longer arrive by themselves. Dependabot is named as a way to keep tag and digest current.</summary>

Write FROM oven/bun:1.4.5-&lt;variant&gt;@sha256:&lt;index digest&gt;, with the tag kept for people and for Dependabot.

*Source: https://docs.docker.com/build/building/best-practices/*

**Checked:** confirmed. Best practices page shows alpine:3.21@sha256:..., says the digest wins over a moved tag, names the loss of automated security fixes, and names Dependabot (also Docker Scout) for updates.

</details>

<details>
<summary>Dependabot supports docker and docker-compose for version updates, but not for security updates.</summary>

There is no automatic security alert for the base image. The regular update schedule must be frequent enough, for example daily or weekly.

*Source: https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories*

**Checked:** confirmed. Table rows Docker (docker) and Docker Compose (docker-compose): version updates yes, security updates no.

</details>

<details>
<summary>The configuration values are docker and docker-compose. For both, cooldown supports only default-days.</summary>

Plan one entry for the Dockerfile and one for the compose file.

*Source: https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference*

**Checked:** confirmed. Options reference: values docker and docker-compose; cooldown table supports default-days and not the semver options for both.

</details>

<details>
<summary>Dependabot's Docker checker compares the pinned digest with the tag's current one and updates tag and digest. A changed digest under the same version tag can be suppressed by the docker_digest_only_update_suppression experiment. Pins without a tag follow latest.</summary>

Never pin a digest without a tag. New Bun versions are updated with their digest; a rebuild under the same version tag may not be reported.

*Source: https://raw.githubusercontent.com/dependabot/dependabot-core/main/docker/lib/dependabot/docker/update\_checker.rb*

**Checked:** confirmed. update\_checker.rb matches: digest compared with that of the latest matching tag, suppression only if the experiment is on, the tag is a comparable version and unchanged, tagless pins use latest. A cooldown can also delay digest-only updates. Whether the experiment is switched on at GitHub is open.

</details>

<details>
<summary>For compose files Dependabot registers the same Docker checker.</summary>

A digest in a compose file is evaluated by the same rules as in a Dockerfile.

*Source: https://raw.githubusercontent.com/dependabot/dependabot-core/main/docker/lib/dependabot/docker\_compose.rb*

**Checked:** confirmed. docker\_compose.rb contains Dependabot::UpdateCheckers.register("docker\_compose", Dependabot::Docker::UpdateChecker).

</details>

<details>
<summary>The compose parser reads image: strings with tag and sha256 digest, and FROM lines in dockerfile_inline. Images whose tag is a variable are skipped.</summary>

Write the image reference in compose literally, not as ${VERSION}, if Dependabot is to maintain it.

*Source: https://raw.githubusercontent.com/dependabot/dependabot-core/main/docker/lib/dependabot/docker\_compose/file\_parser.rb*

**Checked:** confirmed. file\_parser.rb reads image strings with tag and sha256 digest and the first FROM line of dockerfile\_inline, and skips tags containing a variable. Exception: a value that starts with ${VAR:-default} is parsed using its default; ${VAR} without a default is skipped. A literal reference stays the simplest choice.

</details>

<details>
<summary>The shared updater replaces the old digest with the new one and the old tag with the new one; a digest-only change works because the tag is then rewritten unchanged.</summary>

Tag and digest stay in step in one pull request; no separate script is needed.

*Source: https://raw.githubusercontent.com/dependabot/dependabot-core/main/docker/lib/dependabot/shared/shared\_file\_updater.rb*

**Checked:** confirmed. update\_digest\_and\_tag in shared\_file\_updater.rb replaces the old digest and then the old tag with the new values, so an unchanged tag is rewritten as is. The compose updater is a subclass of the same SharedFileUpdater with its own regex for image: lines. Dockerfile and compose file have separate ecosystem entries, so they may arrive as separate pull requests; keeping both in step is only guaranteed within one file.

</details>

<details>
<summary><b>Still open, and surprising</b></summary>

- Method: pages were read through a fetch tool that returns summaries, not the raw text. Digests, flag names and code details should be checked at the source before they go into a Dockerfile. Nothing was run or tested.
- bun:sqlite in distroless and alpine: no source states this explicitly. It follows only from the static linking; test it in the built image on amd64 and arm64.
- Read-only root file system: no Bun page was found that lists every write path at run time. Whether plain bun file.ts (no install, no bundling, no native add-ons) needs /tmp at all is unproven. Test with read\_only: true and a small tmpfs. BUN\_TMPDIR appears in third-party reports but not on the Bun variables page.
- bunfig.toml: no documented switch to ignore it completely for a normal bun start was found. Whether --config fully replaces the local file, and whether --config=/dev/null works, is unknown.
- package.json and tsconfig.json: no documented switch was found to stop a normal bun start from reading them. The documentation only says that compiled executables do not load them by default.
- --no-env-file is documented on the variables page for 1.4.5 but was not found in the flag list of the runtime page. Whether it works before the file name in an ENTRYPOINT (bun --no-env-file file.ts) needs a test.
- PID 1: proposal 47717 is shown as closed, not merged; the date of closing and whether the change landed another way were not established. Behaviour of 1.4.5 as PID 1 without a handler was not tested.
- Older CPUs: the documentation promises SSE4.2 as the minimum for 1.4.x, but no confirmed report was found for 1.4.5 on a specific Celeron or old Xeon. Earlier 1.2 and 1.3 baseline builds had crash reports on CPUs without AVX.
- Dependabot: whether the experiments docker\_digest\_only\_update\_suppression and docker\_pin\_digests are active on GitHub.com is not known. The GitHub pages read do not describe digest behaviour; those statements come from the source code on the main branch.
- Whether oven/bun rebuilds existing version tags when Debian, Alpine or distroless receive fixes is not documented in what was read; only the unchanged date of 2026-11-19 was observed.
- Whether the oven/bun images carry signatures or provenance attestations was not checked.
- Bun's documentation starts its container with --ulimit memlock=-1:-1. Why, and whether this program needs it, was not established.

</details>

## Containers at runtime

41 statements, each checked against the source code by a second agent.

<details>
<summary>Docker Engine copies image content into a volume only if the mount is of type volume, copying is not switched off, and the path exists in the image. Bind mounts are never populated.</summary>

The image must contain the data and socket folders with the final owner and mode. Named volumes then work without a root start step; bind mounts do not.

*Source: https://raw.githubusercontent.com/moby/moby/v28.5.0/daemon/create\_unix.go*

**Checked:** confirmed. Read in moby v28.5.0 daemon/create\_unix.go: populateVolumes skips everything that is not TypeVolume or has CopyData off; populateVolume returns without error if the path is missing in the image. It runs only when a container is created, not at each start. Later engine versions (29.x) were not checked.

</details>

<details>
<summary>The copy happens only while the volume is empty. If it holds anything, nothing is copied and therefore no owner or mode is set by this path.</summary>

A later image with another uid or mode does not repair an existing volume. Keep uid and gid numbers fixed for good and have the program check the folder rights at start with a clear message.

*Source: https://raw.githubusercontent.com/moby/moby/v28.5.0/container/container\_unix.go*

**Checked:** confirmed. Read in container\_unix.go v28.5.0: copyExistingContents returns early if the destination has any entry. Addition: a volume that is still (or again) empty is copied to, including owner and mode, each time a container using it is created. So an empty socket volume can be corrected by a new image, a filled data volume cannot.

</details>

<details>
<summary>The copy also covers the root folder of the volume: the library sets the mode of the existing destination folder to that of the source and then calls copyFileInfo for it.</summary>

Even an empty folder in the image passes its mode (for example 0700 or 2750) to a new, empty named volume.

*Source: https://raw.githubusercontent.com/containerd/continuity/main/fs/copy.go*

**Checked:** confirmed. Read in containerd/continuity main and also in the copy vendored in moby v28.5.0 (vendor/github.com/containerd/continuity/fs/copy.go): chmod of the existing destination, then copyFileInfo for it.

</details>

<details>
<summary>On Linux copyFileInfo sets numeric uid and gid of the source on the destination, and then the mode.</summary>

Owner and mode both arrive in the volume. This is source code behaviour; the volumes page of the Docker documentation does not mention ownership.

*Source: https://raw.githubusercontent.com/containerd/continuity/main/fs/copy\_linux.go*

**Checked:** confirmed. Read in copy\_linux.go: Lchown with numeric uid and gid, then Chmod (except for symlinks), so the mode is set after the owner. Note: a chown that fails with a permission error is accepted only if the owner already matches (the code comment names NFS); otherwise the copy fails. The volumes page says nothing about ownership.

</details>

<details>
<summary>Without a matching folder in the image, a new local volume has a data folder with mode 0755 owned by root (or the remapped root).</summary>

If the mount path is not in the image, or nocopy is set, an unprivileged worker cannot write there.

*Source: https://raw.githubusercontent.com/moby/moby/v28.5.0/volume/local/local.go*

**Checked:** confirmed. Read in local.go v28.5.0: the data folder is created 0755 with rootUID and rootGID. The parent folder of the volume is 0701. Volumes with their own driver options (for example tmpfs) take owner and mode from those mount options once mounted; that last point is a conclusion.

</details>

<details>
<summary>The documentation confirms copying of existing files into an empty volume as the default, volume-nocopy to switch it off, and simultaneous mounting of a volume in several containers.</summary>

Two containers sharing one small socket volume is a supported pattern. The database gets a second volume that web does not mount at all.

*Source: https://docs.docker.com/engine/storage/volumes/*

**Checked:** confirmed. All three points are on https://docs.docker.com/engine/storage/volumes/. The page also says that existing files in the container are hidden when a non-empty volume is mounted.

</details>

<details>
<summary>A bind mount hides what the image has at that path. With -v Docker creates a missing host folder; the page says nothing about adapting the owner.</summary>

For bind mounts the instructions must tell the user to create the folder and set the uid beforehand. Prefer named volumes as the default.

*Source: https://docs.docker.com/engine/storage/bind-mounts/*

**Checked:** confirmed. Confirmed on the bind mounts page, which gives no guidance on adapting the owner. Addition: --mount does not create a missing folder by default and reports an error; the option bind-create-src enables creation.

</details>

<details>
<summary>connect() on a stream unix socket needs write permission on the socket file, and the permissions of the containing folder also count. Creating a socket needs write and search permission on the folder.</summary>

The worker owns the folder; web needs only search permission (x) on the folder and write on the socket through the common group. Example: folder 2750 or 2710, socket 0660. Web then cannot delete or replace the socket.

*Source: https://man7.org/linux/man-pages/man7/unix.7.html*

**Checked:** confirmed. unix(7) says all of this for Linux. It also warns that portable programs should not rely on socket file permissions for security, since POSIX does not define them. Fine for Linux containers. The result for 2750 or 2710 (web cannot delete or replace) follows from the missing write right on the folder.

</details>

<details>
<summary>The mode of a new socket file results from the socket mode minus the umask of the process; the kernel checks MAY_WRITE on connect.</summary>

With the usual umask 022 the group lacks write permission and web cannot connect. The worker must set umask 0117 or 0007 before bind, or chmod 0660 afterwards.

*Source: https://raw.githubusercontent.com/torvalds/linux/master/net/unix/af\_unix.c*

**Checked:** confirmed. Read in af\_unix.c (master): the mode is computed with \~current\_umask(), and connect checks path\_permission with MAY\_WRITE. Note for the design: umask is process-wide, so 0117 would also remove the execute bit from folders created later; 0007, or chmod afterwards, is safer. How Bun itself creates the socket was not checked.

</details>

<details>
<summary>In a folder with the setgid bit, new files take the group of the folder, and new subfolders inherit the bit.</summary>

The setgid socket folder gives the socket the common group even if the primary group of the worker is another one. The worker needs no chown.

*Source: https://man7.org/linux/man-pages/man7/inode.7.html*

**Checked:** confirmed. inode(7) describes this: new files take the folder's group and new subfolders also get the setgid bit.

</details>

<details>
<summary>The kernel's file system wide read-only check refuses writing only for regular files, folders and symbolic links; sockets are not in that list.</summary>

Indication that web can mount the socket volume read-only and still connect. The per-mount read-only flag was not separately checked, so confirm with a test.

*Source: https://raw.githubusercontent.com/torvalds/linux/master/fs/namei.c*

**Checked:** confirmed. Read in fs/namei.c (master): sb\_permission returns EROFS only for regular files, folders and symlinks. The open point is largely answered: path\_permission in include/linux/fs.h only calls inode\_permission and does not check a per-mount read-only flag, and connect uses that function. A read-only mount should therefore not block connect. This is from current master, so still test it on a real host.

</details>

<details>
<summary>group_add gives the container user additional groups by name or number. read_only, cap_drop, pids_limit, mem_limit, user and network_mode none are all available as service attributes, and security_opt knows no-new-privileges.</summary>

All planned hardening can be written directly in the Compose file. Use a number for the common group so that no name lookup is needed.

*Source: https://docs.docker.com/reference/compose-file/container-spec/*

**Checked:** confirmed. All attributes named are documented on the page, including group\_add by name or number, network\_mode none and no-new-privileges under security\_opt.

</details>

<details>
<summary>The container's root file system becomes read-only with read_only. The tmpfs attribute of Compose knows mode, uid and gid.</summary>

Use read\_only: true for both, plus a small tmpfs with the matching uid, gid and mode 0700 if Bun or SQLite needs a temporary folder.

*Source: https://docs.docker.com/reference/compose-file/container-spec/*

**Checked:** confirmed. The page documents read\_only and the tmpfs options mode, uid and gid. Whether Bun or SQLite needs a temporary folder here is open.

</details>

<details>
<summary>A normal tmpfs mount cannot be shared between containers. Its options include uid, gid, mode and size; with --mount the default mode is 1777. The page warns that permissions may reset after a restart.</summary>

tmpfs: is unsuitable for the socket. State the mode explicitly and check it after a restart.

*Source: https://docs.docker.com/engine/storage/tmpfs/*

**Checked:** confirmed. Confirmed on the tmpfs page. Precision: uid and gid exist only for --tmpfs; --mount knows only tmpfs-size and tmpfs-mode (default 1777). The page names setting uid and gid as a possible workaround for the permission reset.

</details>

<details>
<summary>The local volume driver can create a named volume of type tmpfs with options such as size and uid, and the same page says several containers can use one volume.</summary>

A shareable socket folder in memory is possible with driver\_opts (type tmpfs, o uid, gid, mode). It is an option; an ordinary named volume is simpler and more portable. Combination of sharing and tmpfs is a conclusion from two sections of the page.

*Source: https://docs.docker.com/reference/cli/docker/volume/create/*

**Checked:** confirmed. The page shows the tmpfs example with size and uid, and says separately that several containers can use one volume. The combination remains a conclusion. gid and mode are not in the example; the page only says the options are similar to those of the Linux mount command.

</details>

<details>
<summary>A published port on a network with --internal is not reachable; the issue reports this for a binding to 127.0.0.1, and a project member calls it by design. The issue was open when read.</summary>

web needs an ordinary (not internal) network for port 7387. internal: true cannot be used as the only network of web.

*Source: https://github.com/moby/moby/issues/36174*

**Checked:** confirmed. Issue 36174 is shown as open, reports 127.0.0.1:80:80 as unreachable, and a project member wrote in 2018 that this is by design as far as he is aware. That is a cautious remark, not a formal decision; no maintainer revised it in the comments up to August 2025.

</details>

<details>
<summary>On an internal network there is no default route and traffic to other networks is dropped, but the host can still reach container addresses directly and containers can reach the gateway address.</summary>

internal does not isolate from the host. The worker needs a normal network anyway for Radarr on the host or LAN; it simply publishes no port.

*Source: https://docs.docker.com/reference/cli/docker/network/create/*

**Checked:** confirmed. The network create page says this: no default route, firewall rules drop traffic to and from other networks, the gateway address is reachable, and the host can reach container addresses. Addition: the port publishing page describes a gateway mode 'isolated' for internal networks, where the bridge gets no host address.

</details>

<details>
<summary>With the none driver only the loopback device exists in the container.</summary>

none suits neither web (published port) nor worker (Radarr and Sonarr). The unix socket itself needs no common network, so web and worker can sit on separate networks.

*Source: https://docs.docker.com/engine/network/drivers/none/*

**Checked:** confirmed. Confirmed on the none driver page. The consequence for web and worker follows from it.

</details>

<details>
<summary>Published ports are bound to all host addresses by default; with 127.0.0.1 in front only the Docker host can reach them.</summary>

Decide deliberately: 7387:7387 is open to the home network; 127.0.0.1:7387:7387 suits a reverse proxy on the host.

*Source: https://docs.docker.com/engine/network/port-publishing/*

**Checked:** confirmed. Confirmed on the port publishing page. Important addition: in releases before 28.0.0, hosts on the same L2 segment could reach ports published to 127.0.0.1 (moby issue 45610). The instructions should name that for older engines, for example on NAS systems.

</details>

<details>
<summary>depends_on with service_healthy waits until the health check of the dependency reports healthy. restart: true restarts the dependent service after Compose updates the dependency.</summary>

web can wait for a health check of the worker. That governs starting through Compose only, so web must also cope with a missing socket and reconnect.

*Source: https://docs.docker.com/reference/compose-file/workload-spec/*

**Checked:** confirmed. Both are in the workload spec page. It says explicitly that restart applies to Compose operations and not to automatic restarts by the container runtime after a container dies, which supports the consequence that web must reconnect by itself.

</details>

<details>
<summary>For secrets from a file Compose uses a bind mount; uid, gid and mode are silently ignored. They take effect in Compose only when the source is environment. The nominal default mode is 0444.</summary>

Do not rely on mode: 0400 in the Compose file. The host file keeps its own owner and mode and must be readable by the worker uid. A key generated by the worker in its own private volume avoids this problem.

*Source: https://docs.docker.com/reference/compose-file/container-spec/*

**Checked:** confirmed. The page says uid, gid and mode are implemented in Compose only for the source environment and are otherwise silently ignored; the default mode given is 0444.

</details>

<details>
<summary>Each service gets only the secrets that it names; they are mounted as single files under /run/secrets.</summary>

Name the secret only under worker. web then has no such file, independent of file permissions.

*Source: https://docs.docker.com/compose/how-tos/use-secrets/*

**Checked:** confirmed. The secrets page says access is per service and only when listed there; files are under /run/secrets/&lt;name&gt;.

</details>

<details>
<summary>With userns-remap container uids map to a subordinate range on the host, so folders mounted from the host need prepared ownership. Switching it on hides existing images, containers and other objects.</summary>

Named volumes remain the easier path; the same mapping applies to both containers. Document the shifted uid for bind mounts and file secrets.

*Source: https://docs.docker.com/engine/security/userns-remap/*

**Checked:** confirmed. Confirmed on the userns-remap page. Addition: it does not work together with --network=host or --pid=host, and turning it off again hides the objects created meanwhile.

</details>

<details>
<summary>Rootless Docker runs daemon and containers as an ordinary user and needs newuidmap, newgidmap and at least 65,536 subordinate ids.</summary>

Keep the fixed uids and gids below 65,536. Port 7387 is not a privileged port.

*Source: https://docs.docker.com/engine/security/rootless/*

**Checked:** confirmed. Confirmed on the rootless page: daemon and containers run without root, newuidmap and newgidmap are needed, and at least 65,536 subordinate uids and gids. The rule for ids below 65,536 is a sensible conclusion.

</details>

<details>
<summary>In rootless mode resource limits work only with cgroup v2 and systemd; otherwise memory and pids limits are ignored.</summary>

mem\_limit and pids\_limit are extra protection, not something the program may depend on.

*Source: https://docs.docker.com/engine/security/rootless/troubleshoot/*

**Checked:** confirmed. The page says cgroup is supported only with cgroup v2 and systemd, and that --cpus, --memory and --pids-limit are ignored on cgroup v1.

</details>

<details>
<summary>In Podman, z marks a volume as shared by several containers and Z as private to one. Named volumes are filled from the image on first creation only, bind mounts are not. U changes the owner recursively on the host.</summary>

With SELinux use z for a shared bind mount of the socket folder, never Z. Z fits the worker's private data folder. Do not recommend U for the shared folder, as the uids differ.

*Source: https://docs.podman.io/en/latest/markdown/podman-run.1.html*

**Checked:** confirmed. Read in the --volume section: z is shared, Z is private, copying happens only when the volume is first created and has no effect on bind mounts, U changes owner and group recursively in the source. Addition: Podman also adjusts the ownership of a named volume on first mount while it is unused and empty, so the result can differ from Docker and needs a test with two uids.

</details>

<details>
<summary>podman compose is only a wrapper around an external program such as docker-compose or podman-compose.</summary>

Behaviour of the Compose file under Podman depends on the provider. Call it untested until tried.

*Source: https://docs.podman.io/en/latest/markdown/podman-compose.1.html*

**Checked:** confirmed. Confirmed on the podman-compose page. The provider can be chosen in containers.conf or with PODMAN\_COMPOSE\_PROVIDER.

</details>

<details>
<summary>Services on the same external network, also from different projects, reach each other by service name. The network must exist before docker compose up.</summary>

Recommended way to Radarr in another project: attach only the worker to that external network and use http://radarr:7878 or the actual name.

*Source: https://docs.docker.com/compose/how-tos/networking/*

**Checked:** confirmed. Both points are on the Compose networking page; if the network is missing, Compose stops with an error. Port 7878 for Radarr is not from this page.

</details>

<details>
<summary>User-defined bridge networks resolve container names automatically; on the default bridge this works only through the old --link option.</summary>

If Radarr runs on the default bridge, users must use the host address and published port, or move it to a custom network.

*Source: https://docs.docker.com/engine/network/drivers/bridge/*

**Checked:** confirmed. The bridge page says so; on the default bridge containers reach each other only by IP address unless the legacy --link option is used.

</details>

<details>
<summary>--add-host accepts the special value host-gateway, which resolves to an internal address of the host.</summary>

Offer extra\_hosts host.docker.internal:host-gateway for the worker as an option. The LAN address of the server with the published port is the most portable alternative.

*Source: https://docs.docker.com/reference/cli/docker/container/run/*

**Checked:** confirmed. Confirmed on the container run page, which also names host.docker.internal as the usual name. The Compose key extra\_hosts was not checked separately.

</details>

<details>
<summary>By default host-gateway is the address of the default bridge; it can be changed in the daemon.</summary>

A Radarr bound only to 127.0.0.1 on the host is not reachable this way; it must listen on the bridge address or on all addresses. This last point is a conclusion.

*Source: https://docs.docker.com/reference/cli/dockerd/*

**Checked:** confirmed. The dockerd page gives the default bridge address as the default (IPv6 too, if present), changeable with --host-gateway-ip or host-gateway-ips in the configuration file. The point on Radarr bound to 127.0.0.1 is a plausible conclusion, not in the source.

</details>

<details>
<summary>Unraid officially has no built-in Compose support. Its configuration is stored as an XML template per container.</summary>

A Compose-only offer excludes plain Unraid. Either point to the Compose plugin or provide two templates, or accept a single-container mode with weaker separation.

*Source: https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/overview/*

**Checked:** confirmed. The overview page says Compose is not natively supported and that the configuration is saved as an XML template on the boot device, from which containers can be rebuilt.

</details>

<details>
<summary>The Unraid documentation uses PUID=99 and PGID=100 as the example for file rights and tells users to start dependent containers after their prerequisites.</summary>

If both containers ran as 99:100, the uid separation would be lost. Only the mounts would then separate them, so web must never mount the data folder. Two templates have no service\_healthy, so web has to wait on its own.

*Source: https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/managing-and-customizing-containers/*

**Checked:** confirmed. Both points are on the page. Addition: Unraid offers a start order and a wait field in seconds for auto-start. This is only a fixed delay, not a health check, so web must still wait by itself.

</details>

<details>
<summary>The community plugin Compose Manager Plus installs the Compose CLI, version 5 by default, and manages stacks in the Unraid interface. It states it is verified on Unraid 7.2.3 and later.</summary>

The two-container project can run on Unraid with this third-party plugin.

*Source: https://raw.githubusercontent.com/mstrhakr/compose\_plugin/HEAD/README.md*

**Checked:** confirmed. The README says both. It is stated by the project itself; earlier Unraid versions are explicitly not currently verified.

</details>

<details>
<summary>The older Unraid plugin Docker Compose Manager is deprecated and names Compose Manager Plus as its replacement.</summary>

The instructions should name only Compose Manager Plus.

*Source: https://forums.unraid.net/topic/114415-plugin-docker-compose-manager/*

**Checked:** confirmed. The first forum post calls the old plugin deprecated and names Compose Manager Plus as replacement. The new plugin's README adds that both cannot be installed at the same time.

</details>

<details>
<summary>Synology Container Manager supports projects with several containers from Compose files.</summary>

The two-container Compose file fits in principle. The Compose version there is unknown, so avoid very new syntax.

*Source: https://www.synology.com/en-us/dsm/feature/container-manager*

**Checked:** confirmed. Confirmed on the Synology product page. The Compose version included remains open.

</details>

<details>
<summary>Synology's developer guide shows a project with two services (database and WordPress) from one compose file.</summary>

Second confirmation for several services per project. A shared volume between them is not shown there explicitly.

*Source: https://help.synology.com/developer-guide/resource\_acquisition/docker-project.html*

**Checked:** confirmed. The guide shows the services db and wordpress. Only db uses the named volume, so a shared volume is indeed not shown. The page requires ContainerManager 1432 or newer, since DSM 7.2.1; this concerns the package worker described there.

</details>

<details>
<summary>TrueNAS installs apps from Compose YAML through Install via YAML. The page shows an example with several containers (Nextcloud, redis, postgres) and one with two apps on a shared custom Docker network.</summary>

The two-container project can be pasted there. Shared networks can be defined in the YAML.

*Source: https://apps.truenas.com/managing-apps/installing-custom-apps*

**Checked:** confirmed. Confirmed on the page: Nextcloud with redis and postgres (also cron and permissions services), and Plex plus Tautulli on a shared network. There they are two separate apps: the first creates the network, the second joins it as external.

</details>

<details>
<summary>The TrueNAS wizard defaults to uid and gid 568 (apps), and attaches both of its storage types, host path and ixVolume, as bind mounts.</summary>

Storage from the wizard gets no owner or mode from the image. Recommend YAML with named volumes; for host paths, set rights for the worker uid first.

*Source: https://www.truenas.com/docs/scale/25.10/scaleuireference/apps/installcustomappscreens/*

**Checked:** wrong. 568 as default and bind mounts for Host Path and ixVolume are correct, but these are not the only storage types. The page describes four, also SMB/CIFS Share and Tmpfs. The wizard defaults to uid and gid 568 (apps). It offers four storage types: Host Path, ixVolume, SMB/CIFS Share (through a Docker volume) and Tmpfs. Only Host Path and ixVolume are described as bind mounts. The recommendation (YAML with named volumes, or set host path rights first) still stands.

</details>

<details>
<summary>According to users in the TrueNAS forum, each app has its own network and apps do not reach each other by name by default; published ports or a shared network are used instead.</summary>

On TrueNAS recommend the server address with Radarr's port first; an external network in the YAML for advanced users. Forum reports, not documentation.

*Source: https://forums.truenas.com/t/how-to-use-inter-container-communication-in-truenas-25-4-2-1/51553*

**Checked:** unclear. The thread supports the first part: each app has its own isolated network, and containers talk only if they share one. I found no reply there that clearly recommends server address plus published port. The replies name a shared or external network, the third-party tool Dragonify, container IPs on a custom network, host network mode, and a port mode for inter-container communication. According to forum users each app has its own isolated network; a shared external network in the YAML of a custom app is one named solution. Using the server address with Radarr's published port is a reasonable own recommendation, but not supported by this thread.

</details>

<details>
<summary>Portainer deploys stacks in Compose format through web editor, upload, Git repository or template. Support for relative paths is limited to the Business Edition.</summary>

The example must not need files next to it: no ./secret.txt and no ./data, but named volumes and a ready-made image instead of build.

*Source: https://docs.portainer.io/user/docker/stacks/add*

**Checked:** confirmed. The page lists web editor, upload, Git repository and custom template, and marks relative path volumes as Business Edition only. The advice to avoid files next to the Compose file is a sensible conclusion.

</details>

<details>
<summary><b>Still open, and surprising</b></summary>

- All pages were read through WebFetch, which returns excerpts produced by a small model. Exact wording and code lines should be checked again before they are cited in the design.
- Moby source was read at v28.5.0. Unchanged behaviour in newer releases (29.x) was not verified, nor whether the containerd image store changes the copying into volumes.
- Not found in the Docker documentation: an explicit statement that owner and mode are carried into an empty named volume. The evidence is source code; a short test on the target server should confirm it, including the setgid bit.
- Published port on an internal network: evidence is an issue comment, not documentation. The bridge driver source at v28.5.0 showed no obvious check for it, so behaviour may vary by version. Not tested.
- Whether connect() works on a socket in a volume mounted read-only (ro per mount) was not confirmed directly; only the kernel's file system wide check was read.
- When two containers first use the same empty volume at the same time, the order or a possible race of the copy was not documented anywhere I read. Same folder with the same rights in the shared image avoids different results.
- Whether service\_healthy is respected after a server reboot, when Docker's restart policy starts the containers, was not looked up. web should not rely on it.
- The effect of cap\_drop ALL and no-new-privileges on Bun 1.4.5 was not checked, and neither was the memory need for a sensible mem\_limit.
- Synology: the help page on projects and the release notes delivered no content. Compose and Docker versions, support for group\_add, tmpfs options and extra\_hosts, and memory or pids limits in its kernel are open.
- Portainer: the bundled Compose version, and support for depends\_on service\_healthy and for secrets, are not confirmed by its documentation. That two containers share a named volume there follows from the Compose format, but no page states it.
- TrueNAS: whether named volumes in the YAML survive app updates and deletion was not found. host.docker.internal is the subject of a forum feature request, which was not read.
- Unraid: no official statement found on two templates sharing a volume. Whether --group-add, --user and --tmpfs work through the Extra Parameters field of a template was not checked. Names on custom networks and the option to preserve such networks are known only from search summaries of forum posts.
- userns-remap and rootless: how host-gateway behaves in rootless mode and how file secrets map there was not found.
- SELinux with Docker instead of Podman for named volumes: only an indication in the source (mode z set for named volumes without a mode); not examined further.

</details>

## Supply chain

43 statements, each checked against the source code by a second agent.

<details>
<summary>A package first published from a personal account to ghcr.io is private. Once made public it can never be made private again.</summary>

The owner must switch the package to public by hand once after the first push. Inspect the first image while it is still private, because the switch is final.

*Source: https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility*

**Checked:** unclear. The finality of 'public' is confirmed. 'First published is private' is stated on the cited page, but another current GitHub page says a package created by a workflow with GITHUB\_TOKEN inherits the visibility and permissions of the repository (https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions). The two GitHub pages conflict for exactly the planned route. Public is final. Whether a first push by workflow from a public repository starts private or public is contradictory in GitHub's documentation (open). Do not rely on a private inspection phase: inspect the image before any push, and check visibility after the first push. A manual switch may or may not be needed.

</details>

<details>
<summary>A package is linked to its repository through the label org.opencontainers.image.source, or through the web page or command line. A linked package inherits the repository's access permissions but not its visibility. A push with GITHUB_TOKEN fails if the same package name was pushed earlier without a link to the repository.</summary>

Set the source label in the image and make the very first push from the workflow, not from a personal computer.

*Source: https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry and https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility*

**Checked:** confirmed. Label linking, inherited access permissions but not visibility, and the GITHUB\_TOKEN failure for an earlier unlinked package are all on the cited pages. The container registry page adds that a push from a workflow with GITHUB\_TOKEN links the repository automatically. Limits: access is inherited automatically only if the link exists before publishing. For packages created by a workflow with GITHUB\_TOKEN, another GitHub page says visibility is inherited too (see 1).

</details>

<details>
<summary>GitHub's own example for ghcr.io gives the publishing job contents: read, packages: write, attestations: write and id-token: write.</summary>

No personal access token is needed. Give these rights only to the publishing job; build, test and scan jobs get contents: read.

*Source: https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images*

**Checked:** confirmed. The example's permissions block has exactly contents: read, packages: write, attestations: write, id-token: write, and it uses actions/attest@v4.

</details>

<details>
<summary>In personal repositories, GITHUB_TOKEN by default has only read access to contents and packages.</summary>

Write rights must be named explicitly in the workflow; leave the repository default restricted.

*Source: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository*

**Checked:** confirmed. The settings page says that in a new repository in a personal account the token has only read access for contents and packages.

</details>

<details>
<summary>Public packages are free. Storage and bandwidth of the container registry are currently free too, with at least one month's notice before a change.</summary>

No cost to plan for.

*Source: https://docs.github.com/en/billing/concepts/product-billing/github-packages*

**Checked:** confirmed. The billing page says packages are free for public packages, container image storage and bandwidth are currently free, and changes are announced at least one month ahead.

</details>

<details>
<summary>ghcr.io limits each layer to 10 GB and each upload to 10 minutes. Public images can be pulled anonymously.</summary>

The limits should not matter for a small image, and users need no GitHub login to pull it.

*Source: https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry*

**Checked:** confirmed. The container registry page gives 10 GB per layer, a 10 minute upload timeout and anonymous access to public images.

</details>

<details>
<summary>For a multi-platform image, the description shown on GitHub comes from the annotations field of the manifest, not only from an image label. docker/metadata-action writes annotations at manifest level by default and can also write them to the index.</summary>

Include the index level (manifest,index), otherwise the package page may lack a description.

*Source: https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry and https://github.com/docker/metadata-action*

**Checked:** confirmed. GitHub says to set the description key in the annotations field of the manifest for multi-arch images. The metadata-action README gives DOCKER\_METADATA\_ANNOTATIONS\_LEVELS default manifest, with manifest,index possible. That the package page lacks a description without the index level is an inference; GitHub's page says only 'manifest'.

</details>

<details>
<summary>A public package version with more than 5,000 downloads cannot be deleted by the owner; that needs GitHub Support. Deleted packages can be restored within 30 days if the name is still free.</summary>

A faulty release should be followed by a new version. Do not rely on withdrawing it.

*Source: https://docs.github.com/en/packages/learn-github-packages/deleting-and-restoring-a-package*

**Checked:** confirmed. The page allows deleting a public version only at 5,000 downloads or fewer, otherwise GitHub Support. Restore is possible within 30 days if the namespace is not reused. Addition: the entire public package cannot be deleted either once any one version has more than 5,000 downloads.

</details>

<details>
<summary>GitHub offers standard arm64 Linux runners for public repositories: ubuntu-22.04-arm, ubuntu-24.04-arm and ubuntu-26.04-arm, each with 4 CPUs, 16 GB RAM and 14 GB disk. Standard runners are free and unlimited for public repositories.</summary>

Build and test arm64 natively, including a real start of both containers. QEMU is not required.

*Source: https://docs.github.com/en/actions/reference/runners/github-hosted-runners*

**Checked:** confirmed. The runner table for public repositories lists the three arm64 labels with 4 CPU, 16 GB RAM, 14 GB SSD, and says standard runners are free and unlimited there.

</details>

<details>
<summary>Docker warns that QEMU emulation can be much slower than native builds, especially for compute-heavy work, but it needs no Dockerfile change.</summary>

QEMU is a workable fallback for an image that mostly copies files, but native runners give the better test.

*Source: https://docs.docker.com/build/building/multi-platform/*

**Checked:** confirmed. Docker's page says emulation can be much slower than native builds, especially for compute-heavy work, and requires no Dockerfile changes.

</details>

<details>
<summary>Docker provides a reusable workflow, docker/github-builder build.yml@v1. It runs each platform on its own runner, assembles the final manifest and signs attestation manifests through GitHub OIDC. SBOM is off by default. It also has a verify workflow and outputs cosign verify commands.</summary>

It saves writing a matrix and merge job. The price is more reliance on foreign code, and the signer is then Docker's workflow, not your own.

*Source: https://github.com/docker/github-builder and https://docs.docker.com/build/ci/github-actions/multi-platform/*

**Checked:** confirmed. The README and Docker's multi-platform page confirm distribute: true (one platform per runner), a finalize phase for the combined manifest, sign: auto, sbom: false, verify.yml, the output cosign-verify-commands, and signing through GitHub OIDC. sign: auto signs image attestations only when push is on. Also see 34: the 'Require lockfile' policy can block this reusable workflow.

</details>

<details>
<summary>docker/build-push-action (v4 and later) adds provenance automatically: mode=max for public repositories. SBOM must be enabled with sbom: true. Attestations need a direct push; load: true and the docker exporter do not carry them.</summary>

Set provenance: mode=max and sbom: true explicitly. A locally loaded test image will not contain them.

*Source: https://docs.docker.com/build/ci/github-actions/attestations/*

**Checked:** confirmed. Docker's page confirms automatic provenance from v4 on, mode=max for public repositories, sbom: true needed, push required, and no attestations with load: true or the docker exporter.

</details>

<details>
<summary>Provenance with mode=max exposes the values of build arguments and embeds the full Dockerfile.</summary>

Never pass a secret as a build argument. This image should need no build secret at all.

*Source: https://docs.docker.com/build/metadata/attestations/slsa-provenance/*

**Checked:** confirmed. The page says max mode exposes build argument values and includes a full base64-encoded copy of the Dockerfile. It recommends secret mounts instead of build arguments.

</details>

<details>
<summary>BuildKit stores attestations in the image index as extra manifests with platform unknown/unknown.</summary>

An extra unknown/unknown entry in the registry view is expected, not a fault.

*Source: https://docs.docker.com/build/metadata/attestations/attestation-storage/*

**Checked:** confirmed. The storage page says attestation manifests are listed in the index after the image manifests, with platform architecture and os 'unknown'.

</details>

<details>
<summary>actions/attest-build-provenance has been only a wrapper around actions/attest since version 4, and new projects should use actions/attest. actions/attest-sbom is being deprecated in favour of actions/attest.</summary>

Plan with actions/attest for both: provenance by default, SBOM through sbom-path.

*Source: https://github.com/actions/attest-build-provenance and https://github.com/actions/attest-sbom*

**Checked:** confirmed. Both READMEs carry the notices: version 4 is a wrapper and new implementations should use actions/attest; attest-sbom is being deprecated in favour of actions/attest.

</details>

<details>
<summary>The newest actions/attest release shown is v4.2.2 (4 August), marked immutable. For images it needs subject-name without a tag, subject-digest and optionally push-to-registry: true (default false). SBOM files must be SPDX or CycloneDX JSON, at most 16 MB.</summary>

Feed it the digest of the final multi-platform index. Attesting an SBOM needs a separate SBOM file, not only sbom: true at build time.

*Source: https://github.com/actions/attest and https://github.com/actions/attest/releases*

**Checked:** confirmed. The release list shows v4.2.2 (4 August), Latest and Immutable. The README confirms subject-name without tag, sha256 digest, push-to-registry default false, and SPDX or CycloneDX JSON of at most 16 MB.

</details>

<details>
<summary>Artifact attestations are available in public repositories on all current GitHub plans. Storage records (create-storage-record, artifact-metadata: write) work only for organization-owned repositories.</summary>

Attestations work for a personal public repository. Set create-storage-record: false and omit artifact-metadata: write.

*Source: https://raw.githubusercontent.com/actions/attest/main/README.md*

**Checked:** confirmed. The README says attestations are available in public repositories on all current plans, and storage records only for artifacts from organization-owned repositories, with artifact-metadata: write. create-storage-record defaults to true, so setting it to false must be explicit when push-to-registry is true. What happens in a personal repository without that is open.

</details>

<details>
<summary>For public repositories, attestations use Sigstore's public instance and are written to a public, immutable transparency log. On their own they give SLSA v1.0 Build Level 2; Level 3 needs more isolation, for example a reusable build workflow. They do not prove that an image is secure.</summary>

Repository name, workflow and commit become permanently public. Describe the attestation as proof of origin, not of safety.

*Source: https://docs.github.com/en/actions/concepts/security/artifact-attestations*

**Checked:** confirmed. The page confirms the Sigstore public instance, the public unalterable transparency log, Build Level 2 alone, Level 3 with shared reusable workflows, and that attestations do not guarantee security.

</details>

<details>
<summary>Images are checked with gh attestation verify oci://ghcr.io/OWNER/IMAGE:TAG -R OWNER/REPO. The user must be logged in to the registry. The default predicate is SLSA provenance v1, so an SBOM check needs --predicate-type, e.g. https://spdx.dev/Document/v2.3.</summary>

Document both commands and the login step, although the image itself can be pulled anonymously.

*Source: https://cli.github.com/manual/gh\_attestation\_verify and https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations*

**Checked:** confirmed. The gh manual requires prior authentication with the registry for an OCI URL and gives slsa.dev/provenance/v1 as default. GitHub's how-to shows docker login, the oci:// command and --predicate-type https://spdx.dev/Document/v2.3. CycloneDX SBOMs need a different predicate type. Whether verifying a public image works in practice without login was not tested (open).

</details>

<details>
<summary>gh attestation verify can be narrowed with --signer-workflow, --source-ref and --deny-self-hosted-runners. --bundle-from-oci reads the attestation from the registry. If a reusable workflow signed, --signer-workflow or --signer-repo is required.</summary>

Recommend --signer-workflow with the release workflow, so an attestation from another workflow in the repository is not accepted. --bundle-from-oci requires push-to-registry: true.

*Source: https://cli.github.com/manual/gh\_attestation\_verify*

**Checked:** confirmed. All options are in the gh manual, which also says --signer-workflow or --signer-repo must be used when a reusable workflow signed.

</details>

<details>
<summary>cosign can sign images keyless with short-lived keys through OIDC, GitHub included. Checking uses --certificate-identity and --certificate-oidc-issuer.</summary>

Inference, not stated by a source: since GitHub attestations already use Sigstore and bind the digest to the workflow, an extra cosign signature is optional. It mainly helps users whose tools check only cosign signatures.

*Source: https://docs.sigstore.dev/cosign/signing/signing\_with\_containers/ and https://docs.sigstore.dev/cosign/verifying/verify/*

**Checked:** confirmed. The Sigstore pages describe signing with ephemeral keys through OIDC with Google, GitHub or Microsoft, and identity-based verification with both options. The optional nature of an extra signature is correctly labelled as inference.

</details>

<details>
<summary>SOURCE_DATE_EPOCH can be set as env on the build step, for example from the commit time (git log -1 --pretty=%ct). It sets the timestamps in the image config, history and index annotation.</summary>

Use the commit time of the release tag; it is simple and also gives a sensible creation date.

*Source: https://docs.docker.com/build/ci/github-actions/reproducible-builds/ and https://raw.githubusercontent.com/moby/buildkit/master/docs/build-repro.md*

**Checked:** confirmed. Docker's page shows it as env on the build step with git log -1 --pretty=%ct. The BuildKit document lists config created, history created and the index annotation.

</details>

<details>
<summary>File timestamps inside the image layers are changed only with the additional output option rewrite-timestamp=true, which needs BuildKit 0.13 or later. Base images can be fixed by digest.</summary>

SOURCE\_DATE\_EPOCH alone is not enough. Also pin the base image by digest and avoid unpinned package installs.

*Source: https://raw.githubusercontent.com/moby/buildkit/master/docs/build-repro.md*

**Checked:** confirmed. The BuildKit document says file timestamps inside the image are unchanged by default, and rewrite-timestamp=true needs BuildKit 0.13 or later. It also describes pinning base images by digest. Docker's own reproducible-builds page loosely says file metadata timestamps are changed too. The BuildKit document is more exact: by default only for local and tar exports.

</details>

<details>
<summary>Docker notes that the digest of the final index can still differ between builds, because provenance contains data of the particular run.</summary>

Promise reproducibility only for the image manifest per platform, not for the index digest, and compare at that level.

*Source: https://github.com/docker/github-builder*

**Checked:** confirmed. The README says provenance has execution-specific data, so final index digests can still differ. The README also says a fixed timestamp does not guarantee identical output. Equality per platform must therefore be proven by a second build before it is promised.

</details>

<details>
<summary>In March 2026 Trivy was compromised (GHSA-69fq-xp46-6x23, CVE-2026-33634). On 19 March, 76 of 77 tags of trivy-action and all 7 tags of setup-trivy were moved to credential-stealing commits, and a malicious Trivy v0.69.4 was published. On 22 March, malicious Docker Hub images 0.69.5 and 0.69.6 followed. It continued an attack that began in late February, after credentials were not fully rotated.</summary>

This speaks against Trivy as first choice. If used, only pinned, and never in a job with write rights or secrets.

*Source: https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23*

**Checked:** confirmed. The advisory matches on CVE, dates, 76 of 77 trivy-action tags, all 7 setup-trivy tags, v0.69.4, Docker Hub images 0.69.5 and 0.69.6 on 22 March, the late February origin and the non-atomic credential rotation.

</details>

<details>
<summary>According to the advisory, pinning trivy-action to a commit from before 9 April 2025 could still have pulled in a malicious setup-trivy.</summary>

A commit pin protects only the first level. Nested actions must be locked as well.

*Source: https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23*

**Checked:** confirmed. The advisory says a commit before 2025-04-09 gives a safe trivy-action, but it fetches setup-trivy, which could run the malicious version during the exposure window. Later commits are considered safe.

</details>

<details>
<summary>Trivy-action releases shown since then are marked immutable; the newest is v0.36.0 (22 April).</summary>

The project has hardened its releases, so Trivy is not ruled out, but the history of two linked incidents remains.

*Source: https://github.com/aquasecurity/trivy-action/releases*

**Checked:** confirmed. The first page of releases shows v0.36.0 (22 April) as Latest, and every entry shown is marked Immutable. Older pages were not checked.

</details>

<details>
<summary>anchore/scan-action (Grype) has no published security advisories. Its newest release is v7.4.3 (23 November), and all releases shown are marked immutable.</summary>

Grype through scan-action is the most suitable candidate of the three on the evidence read.

*Source: https://github.com/anchore/scan-action/security/advisories and https://github.com/anchore/scan-action/releases*

**Checked:** confirmed. The advisories page says there are none. v7.4.3 (23 November) is Latest, and all ten releases on the first page are Immutable. No published advisory is not proof of no flaws.

</details>

<details>
<summary>Grype itself has one published advisory: disclosure of credentials in its JSON output, rated high, 24 November 2025 (GHSA-6gxw-85q2-q646).</summary>

This is a flaw, not a takeover of the project. Use a current version and give the scan job no registry credentials.

*Source: https://github.com/anchore/grype/security/advisories*

**Checked:** confirmed. The page lists exactly one advisory, GHSA-6gxw-85q2-q646, credential disclosure in JSON output, High, 24 November 2025.

</details>

<details>
<summary>scan-action accepts an image, a path or an SBOM. By default it fails the build from severity medium; severity-cutoff and only-fixed can change this. The default output is SARIF.</summary>

A sensible gate is severity-cutoff: high with only-fixed: true, so unfixable base image findings do not block every release. Scan each platform separately.

*Source: https://github.com/anchore/scan-action*

**Checked:** confirmed. The README table gives fail-build true, severity-cutoff medium, only-fixed false, output-format sarif. image, path and sbom are mutually exclusive. The input table lists no platform input. To scan each platform, pass that platform's image digest or SBOM, or scan on the matching native runner.

</details>

<details>
<summary>Docker Scout's action requires a Docker Hub login, and the Scout CLI it runs is governed by the Docker Subscription Service Agreement.</summary>

It needs an additional account and secret and is not open source tooling, so it fits this project poorly.

*Source: https://github.com/docker/scout-action*

**Checked:** confirmed. The README requires authentication against Docker Hub to use Scout features and places the Scout CLI under the Docker Subscription Service Agreement.

</details>

<details>
<summary>Moved tags are a recurring attack: tj-actions/changed-files and reviewdog/action-setup in March 2025, and actions-cool/issues-helper in May 2026. In the latter, only workflows pinned to a known-good full commit were unaffected.</summary>

No action in the release workflow may be referenced by tag alone, and as few third-party actions as possible should be used.

*Source: https://www.cisa.gov/news-events/alerts/2025/03/18/supply-chain-compromise-third-party-github-action-cve-2025-30066 and https://thehackernews.com/2026/05/github-actions-supply-chain-attack.html*

**Checked:** confirmed. CISA confirms both March 2025 cases and CVEs. The Hacker News report of 19 May 2026 confirms all issues-helper tags were moved and that workflows pinned to a known-good full SHA were unaffected. Addition: 15 tags of actions-cool/maintain-one-comment were also compromised in May 2026.

</details>

<details>
<summary>Workflow lockfiles have been generally available since 28 October 2026, on the Free plan too. gh actions-lock creates .github/workflows/actions.lock, which fixes the commits of actions including nested ones. GitHub's security guide ranks it above commit pinning. Dependabot updates it in the same pull request.</summary>

Plan a lockfile for the release workflow and switch on the "Require lockfile" policy. It does not judge whether an action is safe, so review before locking.

*Source: https://blog.github.com/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/ and https://docs.github.com/en/actions/reference/security/secure-use*

**Checked:** confirmed. The changelog of 28 October 2026 confirms general availability, the Free plan, gh actions-lock, .github/workflows/actions.lock, transitive dependencies and Dependabot updates in the same pull request. The secure-use guide says a lockfile supersedes SHA pinning. Before switching 'Require lockfile' to Active, create the lockfile and try Evaluate mode. The policy also affects called reusable workflows (see 34).

</details>

<details>
<summary>The lockfile does not cover calls to reusable workflows; those must be pinned by full commit SHA. The repository setting that requires SHA pinning still permits reusable workflows by tag.</summary>

If docker/github-builder is used, write the full commit SHA instead of @v1; no setting enforces this.

*Source: https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles and https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository*

**Checked:** confirmed. The lockfile page excludes reusable workflow calls and says to pin them by full commit SHA. The settings page says reusable workflows can still be referenced by tag under the SHA pinning setting. The consequence misses a conflict: with 'Require lockfile' active, a run is blocked if the called reusable workflow is not onboarded to a lockfile in its own repository (https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution). The visible listing of docker/github-builder's .github/workflows shows no actions.lock. So docker/github-builder and 'Require lockfile' probably cannot be combined at present; choose one.

</details>

<details>
<summary>docker/build-push-action is at v7.4.0 (15 September); releases from v7.0.0 on are marked immutable.</summary>

Use the v7 line, locked to its commit.

*Source: https://github.com/docker/build-push-action/releases*

**Checked:** confirmed. The release page shows v7.4.0 (15 September) as Latest and Immutable. v7.0.0 to v7.4.0 are Immutable, v6.19.2 and older entries shown are not.

</details>

<details>
<summary>No immutable tags for ghcr.io were found. The feature request is unanswered, and a user confirmed on 4 September 2026 that the function is still missing.</summary>

Even 0.3.0 can technically be overwritten. Print the digest in the release notes, recommend image:0.3.0@sha256:..., and let the workflow stop if the version tag already exists.

*Source: https://github.com/orgs/community/discussions/181783*

**Checked:** confirmed. The discussion is Unanswered with no GitHub staff reply, and a comment of 4 September 2026 says any pushed GHCR tag can be retargeted. A search found no GitHub announcement of such a feature. Absence after September is not fully provable.

</details>

<details>
<summary>GitHub's immutable releases lock the git tag to its commit and protect the release files, and create a release attestation automatically. Title and notes stay editable. GitHub recommends making a draft, attaching all files and then publishing.</summary>

Switch it on for the repository. The page does not mention container images, so the digest must be written in the release to connect the two.

*Source: https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases*

**Checked:** confirmed. The page confirms locked tag and assets, an automatic release attestation, editable title and notes, and the draft-first advice. It does not mention container images. Because the notes stay editable, a digest written only there is not protected. Put the digest also in an attached release file.

</details>

<details>
<summary>Tag rulesets offer "Restrict updates" and "Restrict deletions" for tags that match a pattern.</summary>

Protects v\* git tags even before the release is published, as a supplement to immutable releases.

*Source: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets*

**Checked:** confirmed. Both rules exist and apply to branches or tags matching the pattern. Users with bypass permission can still update or delete, so keep the bypass list empty.

</details>

<details>
<summary>docker/metadata-action generates 0.3.0, 0.3 and latest from a git tag such as v0.3.0. Pre-releases get only their full version. It advises against a bare major tag 0 while the version is 0.y.z.</summary>

Publish 0.3.0, 0.3 and latest, but no tag 0. Use the exact version in the compose example.

*Source: https://github.com/docker/metadata-action*

**Checked:** confirmed. The README confirms the semver patterns, that pre-releases extend only the full version, and that tag 0 should not be generated for 0.y.z. This is not the default: without a tags input, v0.3.0 gives v0.3.0 and latest. type=semver with {{version}} and {{major}}.{{minor}} must be set explicitly.

</details>

<details>
<summary>An environment can require reviewers: up to six users or teams, one approval suffices. On the Free plan this works in public repositories. Self-review can be forbidden, and admin bypass can be switched off. Deployment can be limited to chosen branches and tags.</summary>

Create an environment such as release with the owner as reviewer, allow only v\* tags and disable admin bypass. With a single maintainer, self-review must stay allowed, or nobody can approve.

*Source: https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments*

**Checked:** confirmed. The page confirms up to six reviewers, one approval sufficient, public repositories only on Free, optional prevention of self-review, admin bypass that can be disabled, and limits on branches and tags.

</details>

<details>
<summary>A job may wait up to 30 days for environment approval; the whole run may last at most 35 days including waiting. Rejecting makes the workflow fail.</summary>

Order: build, test and scan without write rights, then approval, then a publish job holding the write rights that pushes, attests and tags.

*Source: https://docs.github.com/en/actions/reference/limits and https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments*

**Checked:** confirmed. The limits page gives 30 days gate approval time and 35 days per run including waiting and approval. The review page says rejecting makes the workflow fail.

</details>

<details>
<summary>Draft releases do not trigger workflows through created, edited or deleted; published does trigger. Apart from workflow_dispatch and repository_dispatch, events caused by GITHUB_TOKEN generally start no new workflow run.</summary>

Publishing a draft by hand can serve as the approval step by itself. If the workflow publishes the release with GITHUB\_TOKEN, do not expect a second workflow to start from it.

*Source: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows*

**Checked:** confirmed. The events page says created, edited and deleted do not trigger for drafts, while published does. The GITHUB\_TOKEN rule and the two dispatch exceptions are confirmed. There is a third exception: pull\_request events opened, synchronize and reopened create runs that wait for approval. It does not affect the release conclusion.

</details>

<details>
<summary>docker buildx imagetools create can put a new tag on an existing digest without rebuilding. With a single index as source it makes an exact copy.</summary>

Alternative flow: push a candidate, scan and attest that digest, and add 0.3.0, 0.3 and latest only after approval. The candidate is already publicly visible once the package is public.

*Source: https://docs.docker.com/reference/cli/docker/buildx/imagetools/create/*

**Checked:** confirmed. The page says a single source that is a manifest list or index is carbon copied, -t sets the new name, and --prefer-index defaults to true. Do not add --annotation when promoting: it is meant for creating a new image and would presumably change the digest (inference).

</details>

<details>
<summary><b>Still open, and surprising</b></summary>

- Method: pages were read through WebFetch, which returns a summary by a small model, not the raw text. Settle exact wording and input names against the original page before writing the workflow.
- Whether gh attestation verify works for a public ghcr.io image without any login was not confirmed. The manual requires registry authentication; a search summary suggested that --bundle skips the GitHub login check. Not tested.
- Whether cosign can directly check the attestations that actions/attest pushes to ghcr.io was not confirmed at a primary source.
- Whether tag rulesets are available for a public personal repository on the Free plan was not stated on the pages read.
- Whether GitHub plans immutable tags for ghcr.io is unknown; no staff answer or roadmap entry was found.
- No reports of a compromise of anchore/scan-action, Grype, docker/scout-action or the docker/\* build actions were found. This rests on a few searches plus the advisory pages of scan-action and Grype only, so it is not proof. The advisory pages of the docker/\* actions were not opened, and the search for incidents in the second half of 2026 returned nothing newer than May 2026.
- Release pages showed dates without years; 2026 is assumed for the newest releases.
- Whether Grype or scan-action scans all platforms of a multi-platform image, and which option selects the platform, was not found on the pages read.
- Whether Grype recognises the Bun binary inside the image and reports flaws in Bun itself was not checked.
- The hand-written pattern for native runners (push each platform by digest, then merge with imagetools) was not found on the current Docker page, which now points to docker/github-builder. How to combine it with provenance and SBOM needs checking.
- The stated SLSA level and maturity status of docker/github-builder were not found.
- Whether rewrite-timestamp=true combines cleanly with push and attestations in build-push-action v7 was not confirmed; it needs a trial build done twice.
- Commit SHAs of the recommended action versions were not looked up; they must be taken from the original repositories when the workflow is written.

</details>
