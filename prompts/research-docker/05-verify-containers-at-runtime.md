# Verify: Containers at runtime

[← All prompts](../README.md) · [Report](../../docs/reports/research-docker.md)

|  |  |
|---|---|
| Part of | Research: images, containers and publishing |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:17 (CET) |
| Runtime | 2 min |
| of which thinking | 1 min |
| Answers / tool calls | 4 / 50 |
| Output tokens | 12,577 |

## Prompt

```text
Project: a small self-hosted open source program (TypeScript, runs directly with Bun 1.4.5, no runtime
dependencies, SQLite through bun:sqlite, AGPL-3.0) for home servers. It has two processes: "web" (page on port
7387) and "worker" (holds the encrypted API keys, talks to Radarr and Sonarr). They talk through a unix socket
file. A Docker image is being designed: two containers from the same image, each with its own user, so that
web can read neither the database nor the secret of the worker. It is a design only: write no files, download
no files, run nothing that changes the computer. Read public documentation with WebFetch and WebSearch (load
WebSearch through ToolSearch if needed). Today is December 27, 2026. Give only facts that you have read at a
source, with its address, and quote at most 15 words from any page. Name what you could not find out under
"open". Mention no private details in requests.

Check these statements of another agent about the topic "runtime" at their sources, or at better ones. Try to
refute them. Number them from 1 in the given order and give one verdict for each.

[
 {
  "number": 1,
  "statement": "Docker Engine copies image content into a volume only if the mount is of type volume, copying
  is not switched off, and the path exists in the image. Bind mounts are never populated.",
  "source": "https://raw.githubusercontent.com/moby/moby/v28.5.0/daemon/create_unix.go",
  "quote_or_line": "populateVolumes: if mnt.Type != mounttypes.TypeVolume || !mnt.CopyData { continue }",
  "consequence": "The image must contain the data and socket folders with the final owner and mode. Named
  volumes then work without a root start step; bind mounts do not."
 },
 {
  "number": 2,
  "statement": "The copy happens only while the volume is empty. If it holds anything, nothing is copied and
  therefore no owner or mode is set by this path.",
  "source": "https://raw.githubusercontent.com/moby/moby/v28.5.0/container/container_unix.go",
  "quote_or_line": "copyExistingContents: ReadDir(destination), copy only if len(dstList) is 0",
  "consequence": "A later image with another uid or mode does not repair an existing volume. Keep uid and gid
  numbers fixed for good and have the program check the folder rights at start with a clear message."
 },
 {
  "number": 3,
  "statement": "The copy also covers the root folder of the volume: the library sets the mode of the existing
  destination folder to that of the source and then calls copyFileInfo for it.",
  "source": "https://raw.githubusercontent.com/containerd/continuity/main/fs/copy.go",
  "quote_or_line": "copyDirectory: os.Chmod(dst, stat.Mode()), then copyFileInfo(stat, src, dst)",
  "consequence": "Even an empty folder in the image passes its mode (for example 0700 or 2750) to a new, empty
  named volume."
 },
 {
  "number": 4,
  "statement": "On Linux copyFileInfo sets numeric uid and gid of the source on the destination, and then the
  mode.",
  "source": "https://raw.githubusercontent.com/containerd/continuity/main/fs/copy_linux.go",
  "quote_or_line": "copyFileInfo: os.Lchown(name, int(st.Uid), int(st.Gid)), then os.Chmod",
  "consequence": "Owner and mode both arrive in the volume. This is source code behaviour; the volumes page of
  the Docker documentation does not mention ownership."
 },
 {
  "number": 5,
  "statement": "Without a matching folder in the image, a new local volume has a data folder with mode 0755
  owned by root (or the remapped root).",
  "source": "https://raw.githubusercontent.com/moby/moby/v28.5.0/volume/local/local.go",
  "quote_or_line": "Create: MkdirAllAndChown(v.path, 0o755, r.rootUID, r.rootGID)",
  "consequence": "If the mount path is not in the image, or nocopy is set, an unprivileged worker cannot write
  there."
 },
 {
  "number": 6,
  "statement": "The documentation confirms copying of existing files into an empty volume as the default,
  volume-nocopy to switch it off, and simultaneous mounting of a volume in several containers.",
  "source": "https://docs.docker.com/engine/storage/volumes/",
  "quote_or_line": "A given volume can be mounted into multiple containers simultaneously.",
  "consequence": "Two containers sharing one small socket volume is a supported pattern. The database gets a
  second volume that web does not mount at all."
 },
 {
  "number": 7,
  "statement": "A bind mount hides what the image has at that path. With -v Docker creates a missing host
  folder; the page says nothing about adapting the owner.",
  "source": "https://docs.docker.com/engine/storage/bind-mounts/",
  "quote_or_line": "the directory's existing contents are obscured by the bind mount",
  "consequence": "For bind mounts the instructions must tell the user to create the folder and set the uid
  beforehand. Prefer named volumes as the default."
 },
 {
  "number": 8,
  "statement": "connect() on a stream unix socket needs write permission on the socket file, and the
  permissions of the containing folder also count. Creating a socket needs write and search permission on the
  folder.",
  "source": "https://man7.org/linux/man-pages/man7/unix.7.html",
  "quote_or_line": "connecting to a stream socket object requires write permission on that socket",
  "consequence": "The worker owns the folder; web needs only search permission (x) on the folder and write on
  the socket through the common group. Example: folder 2750 or 2710, socket 0660. Web then cannot delete or
  replace the socket."
 },
 {
  "number": 9,
  "statement": "The mode of a new socket file results from the socket mode minus the umask of the process; the
  kernel checks MAY_WRITE on connect.",
  "source": "https://raw.githubusercontent.com/torvalds/linux/master/net/unix/af_unix.c",
  "quote_or_line": "unix_bind_bsd: i_mode & ~current_umask(); unix_find_bsd: path_permission(&path,
  MAY_WRITE)",
  "consequence": "With the usual umask 022 the group lacks write permission and web cannot connect. The worker
  must set umask 0117 or 0007 before bind, or chmod 0660 afterwards."
 },
 {
  "number": 10,
  "statement": "In a folder with the setgid bit, new files take the group of the folder, and new subfolders
  inherit the bit.",
  "source": "https://man7.org/linux/man-pages/man7/inode.7.html",
  "quote_or_line": "files created there inherit their group ID from the directory",
  "consequence": "The setgid socket folder gives the socket the common group even if the primary group of the
  worker is another one. The worker needs no chown."
 },
 {
  "number": 11,
  "statement": "The kernel's file system wide read-only check refuses writing only for regular files, folders
  and symbolic links; sockets are not in that list.",
  "source": "https://raw.githubusercontent.com/torvalds/linux/master/fs/namei.c",
  "quote_or_line": "sb_permission: S_ISREG || S_ISDIR || S_ISLNK gives -EROFS",
  "consequence": "Indication that web can mount the socket volume read-only and still connect. The per-mount
  read-only flag was not separately checked, so confirm with a test."
 },
 {
  "number": 12,
  "statement": "group_add gives the container user additional groups by name or number. read_only, cap_drop,
  pids_limit, mem_limit, user and network_mode none are all available as service attributes, and security_opt
  knows no-new-privileges.",
  "source": "https://docs.docker.com/reference/compose-file/container-spec/",
  "quote_or_line": "none: Turns off all container networking.",
  "consequence": "All planned hardening can be written directly in the Compose file. Use a number for the
  common group so that no name lookup is needed."
 },
 {
  "number": 13,
  "statement": "The container's root file system becomes read-only with read_only. The tmpfs attribute of
  Compose knows mode, uid and gid.",
  "source": "https://docs.docker.com/reference/compose-file/container-spec/",
  "quote_or_line": "Sections read_only and tmpfs",
  "consequence": "Use read_only: true for both, plus a small tmpfs with the matching uid, gid and mode 0700 if
  Bun or SQLite needs a temporary folder."
 },
 {
  "number": 14,
  "statement": "A normal tmpfs mount cannot be shared between containers. Its options include uid, gid, mode
  and size; with --mount the default mode is 1777. The page warns that permissions may reset after a
  restart.",
  "source": "https://docs.docker.com/engine/storage/tmpfs/",
  "quote_or_line": "you can't share tmpfs mounts between containers",
  "consequence": "tmpfs: is unsuitable for the socket. State the mode explicitly and check it after a
  restart."
 },
 {
  "number": 15,
  "statement": "The local volume driver can create a named volume of type tmpfs with options such as size and
  uid, and the same page says several containers can use one volume.",
  "source": "https://docs.docker.com/reference/cli/docker/volume/create/",
  "quote_or_line": "--opt type=tmpfs with o=size=100m,uid=1000",
  "consequence": "A shareable socket folder in memory is possible with driver_opts (type tmpfs, o uid, gid,
  mode). It is an option; an ordinary named volume is simpler and more portable. Combination of sharing and
  tmpfs is a conclusion from two sections of the page."
 },
 {
  "number": 16,
  "statement": "A published port on a network with --internal is not reachable; the issue reports this for a
  binding to 127.0.0.1, and a project member calls it by design. The issue was open when read.",
  "source": "https://github.com/moby/moby/issues/36174",
  "quote_or_line": "networks should not be reachable, even with -p being used",
  "consequence": "web needs an ordinary (not internal) network for port 7387. internal: true cannot be used as
  the only network of web."
 },
 {
  "number": 17,
  "statement": "On an internal network there is no default route and traffic to other networks is dropped, but
  the host can still reach container addresses directly and containers can reach the gateway address.",
  "source": "https://docs.docker.com/reference/cli/docker/network/create/",
  "quote_or_line": "the host may communicate with any container IP directly",
  "consequence": "internal does not isolate from the host. The worker needs a normal network anyway for Radarr
  on the host or LAN; it simply publishes no port."
 },
 {
  "number": 18,
  "statement": "With the none driver only the loopback device exists in the container.",
  "source": "https://docs.docker.com/engine/network/drivers/none/",
  "quote_or_line": "Within the container, only the loopback device is created.",
  "consequence": "none suits neither web (published port) nor worker (Radarr and Sonarr). The unix socket
  itself needs no common network, so web and worker can sit on separate networks."
 },
 {
  "number": 19,
  "statement": "Published ports are bound to all host addresses by default; with 127.0.0.1 in front only the
  Docker host can reach them.",
  "source": "https://docs.docker.com/engine/network/port-publishing/",
  "quote_or_line": "the Docker daemon publishes ports to all host addresses",
  "consequence": "Decide deliberately: 7387:7387 is open to the home network; 127.0.0.1:7387:7387 suits a
  reverse proxy on the host."
 },
 {
  "number": 20,
  "statement": "depends_on with service_healthy waits until the health check of the dependency reports
  healthy. restart: true restarts the dependent service after Compose updates the dependency.",
  "source": "https://docs.docker.com/reference/compose-file/workload-spec/",
  "quote_or_line": "Specifies that a dependency is expected to be \"healthy\"",
  "consequence": "web can wait for a health check of the worker. That governs starting through Compose only,
  so web must also cope with a missing socket and reconnect."
 },
 {
  "number": 21,
  "statement": "For secrets from a file Compose uses a bind mount; uid, gid and mode are silently ignored.
  They take effect in Compose only when the source is environment. The nominal default mode is 0444.",
  "source": "https://docs.docker.com/reference/compose-file/container-spec/",
  "quote_or_line": "Section secrets, long syntax, note on uid, gid and mode",
  "consequence": "Do not rely on mode: 0400 in the Compose file. The host file keeps its own owner and mode
  and must be readable by the worker uid. A key generated by the worker in its own private volume avoids this
  problem."
 },
 {
  "number": 22,
  "statement": "Each service gets only the secrets that it names; they are mounted as single files under
  /run/secrets.",
  "source": "https://docs.docker.com/compose/how-tos/use-secrets/",
  "quote_or_line": "Compose grants access to secrets on a per-service basis.",
  "consequence": "Name the secret only under worker. web then has no such file, independent of file
  permissions."
 },
 {
  "number": 23,
  "statement": "With userns-remap container uids map to a subordinate range on the host, so folders mounted
  from the host need prepared ownership. Switching it on hides existing images, containers and other
  objects.",
  "source": "https://docs.docker.com/engine/security/userns-remap/",
  "quote_or_line": "file ownership must be pre-arranged if you need read or write access",
  "consequence": "Named volumes remain the easier path; the same mapping applies to both containers. Document
  the shifted uid for bind mounts and file secrets."
 },
 {
  "number": 24,
  "statement": "Rootless Docker runs daemon and containers as an ordinary user and needs newuidmap, newgidmap
  and at least 65,536 subordinate ids.",
  "source": "https://docs.docker.com/engine/security/rootless/",
  "quote_or_line": "You must install newuidmap and newgidmap on the host.",
  "consequence": "Keep the fixed uids and gids below 65,536. Port 7387 is not a privileged port."
 },
 {
  "number": 25,
  "statement": "In rootless mode resource limits work only with cgroup v2 and systemd; otherwise memory and
  pids limits are ignored.",
  "source": "https://docs.docker.com/engine/security/rootless/troubleshoot/",
  "quote_or_line": "cgroup is supported only when running with cgroup v2 and systemd.",
  "consequence": "mem_limit and pids_limit are extra protection, not something the program may depend on."
 },
 {
  "number": 26,
  "statement": "In Podman, z marks a volume as shared by several containers and Z as private to one. Named
  volumes are filled from the image on first creation only, bind mounts are not. U changes the owner
  recursively on the host.",
  "source": "https://docs.podman.io/en/latest/markdown/podman-run.1.html",
  "quote_or_line": "two or more containers share the volume content",
  "consequence": "With SELinux use z for a shared bind mount of the socket folder, never Z. Z fits the
  worker's private data folder. Do not recommend U for the shared folder, as the uids differ."
 },
 {
  "number": 27,
  "statement": "podman compose is only a wrapper around an external program such as docker-compose or
  podman-compose.",
  "source": "https://docs.podman.io/en/latest/markdown/podman-compose.1.html",
  "quote_or_line": "thin wrapper around an external compose provider",
  "consequence": "Behaviour of the Compose file under Podman depends on the provider. Call it untested until
  tried."
 },
 {
  "number": 28,
  "statement": "Services on the same external network, also from different projects, reach each other by
  service name. The network must exist before docker compose up.",
  "source": "https://docs.docker.com/compose/how-tos/networking/",
  "quote_or_line": "The external network must exist before you run docker compose up.",
  "consequence": "Recommended way to Radarr in another project: attach only the worker to that external
  network and use http://radarr:7878 or the actual name."
 },
 {
  "number": 29,
  "statement": "User-defined bridge networks resolve container names automatically; on the default bridge this
  works only through the old --link option.",
  "source": "https://docs.docker.com/engine/network/drivers/bridge/",
  "quote_or_line": "User-defined bridges provide automatic DNS resolution between containers.",
  "consequence": "If Radarr runs on the default bridge, users must use the host address and published port, or
  move it to a custom network."
 },
 {
  "number": 30,
  "statement": "--add-host accepts the special value host-gateway, which resolves to an internal address of
  the host.",
  "source": "https://docs.docker.com/reference/cli/docker/container/run/",
  "quote_or_line": "resolves to the internal IP address of the host",
  "consequence": "Offer extra_hosts host.docker.internal:host-gateway for the worker as an option. The LAN
  address of the server with the published port is the most portable alternative."
 },
 {
  "number": 31,
  "statement": "By default host-gateway is the address of the default bridge; it can be changed in the
  daemon.",
  "source": "https://docs.docker.com/reference/cli/dockerd/",
  "quote_or_line": "Section on host-gateway-ip",
  "consequence": "A Radarr bound only to 127.0.0.1 on the host is not reachable this way; it must listen on
  the bridge address or on all addresses. This last point is a conclusion."
 },
 {
  "number": 32,
  "statement": "Unraid officially has no built-in Compose support. Its configuration is stored as an XML
  template per container.",
  "source": "https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/overview/",
  "quote_or_line": "Unraid does not natively support Docker Compose.",
  "consequence": "A Compose-only offer excludes plain Unraid. Either point to the Compose plugin or provide
  two templates, or accept a single-container mode with weaker separation."
 },
 {
  "number": 33,
  "statement": "The Unraid documentation uses PUID=99 and PGID=100 as the example for file rights and tells
  users to start dependent containers after their prerequisites.",
  "source":
  "https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/managing-and-customizing-containers/",
  "quote_or_line": "PUID=99 and PGID=100, environment variable examples",
  "consequence": "If both containers ran as 99:100, the uid separation would be lost. Only the mounts would
  then separate them, so web must never mount the data folder. Two templates have no service_healthy, so web
  has to wait on its own."
 },
 {
  "number": 34,
  "statement": "The community plugin Compose Manager Plus installs the Compose CLI, version 5 by default, and
  manages stacks in the Unraid interface. It states it is verified on Unraid 7.2.3 and later.",
  "source": "https://raw.githubusercontent.com/mstrhakr/compose_plugin/HEAD/README.md",
  "quote_or_line": "Installs the Docker Compose CLI plugin (v5 by default)",
  "consequence": "The two-container project can run on Unraid with this third-party plugin."
 },
 {
  "number": 35,
  "statement": "The older Unraid plugin Docker Compose Manager is deprecated and names Compose Manager Plus as
  its replacement.",
  "source": "https://forums.unraid.net/topic/114415-plugin-docker-compose-manager/",
  "quote_or_line": "First post: now deprecated",
  "consequence": "The instructions should name only Compose Manager Plus."
 },
 {
  "number": 36,
  "statement": "Synology Container Manager supports projects with several containers from Compose files.",
  "source": "https://www.synology.com/en-us/dsm/feature/container-manager",
  "quote_or_line": "create, operate, and manage multi-container Docker projects using Compose files",
  "consequence": "The two-container Compose file fits in principle. The Compose version there is unknown, so
  avoid very new syntax."
 },
 {
  "number": 37,
  "statement": "Synology's developer guide shows a project with two services (database and WordPress) from one
  compose file.",
  "source": "https://help.synology.com/developer-guide/resource_acquisition/docker-project.html",
  "quote_or_line": "Example compose.yml with services db and wordpress",
  "consequence": "Second confirmation for several services per project. A shared volume between them is not
  shown there explicitly."
 },
 {
  "number": 38,
  "statement": "TrueNAS installs apps from Compose YAML through Install via YAML. The page shows an example
  with several containers (Nextcloud, redis, postgres) and one with two apps on a shared custom Docker
  network.",
  "source": "https://apps.truenas.com/managing-apps/installing-custom-apps",
  "quote_or_line": "Begin the Compose file with a top-level element, such as name:, services:, or include:",
  "consequence": "The two-container project can be pasted there. Shared networks can be defined in the YAML."
 },
 {
  "number": 39,
  "statement": "The TrueNAS wizard defaults to uid and gid 568 (apps), and attaches both of its storage types,
  host path and ixVolume, as bind mounts.",
  "source": "https://www.truenas.com/docs/scale/25.10/scaleuireference/apps/installcustomappscreens/",
  "quote_or_line": "Both Host Path and ixVolume attach container storage as a bind mount.",
  "consequence": "Storage from the wizard gets no owner or mode from the image. Recommend YAML with named
  volumes; for host paths, set rights for the worker uid first."
 },
 {
  "number": 40,
  "statement": "According to users in the TrueNAS forum, each app has its own network and apps do not reach
  each other by name by default; published ports or a shared network are used instead.",
  "source": "https://forums.truenas.com/t/how-to-use-inter-container-communication-in-truenas-25-4-2-1/51553",
  "quote_or_line": "Forum thread, several replies",
  "consequence": "On TrueNAS recommend the server address with Radarr's port first; an external network in the
  YAML for advanced users. Forum reports, not documentation."
 },
 {
  "number": 41,
  "statement": "Portainer deploys stacks in Compose format through web editor, upload, Git repository or
  template. Support for relative paths is limited to the Business Edition.",
  "source": "https://docs.portainer.io/user/docker/stacks/add",
  "quote_or_line": "only available in Portainer Business Edition",
  "consequence": "The example must not need files next to it: no ./secret.txt and no ./data, but named volumes
  and a ready-made image instead of build."
 }
]
```
