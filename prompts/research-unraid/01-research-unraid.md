# research:unraid

[← All prompts](../README.md) · [Report](../../docs/reports/research-unraid.md)

|  |  |
|---|---|
| Part of | Research: containers on Unraid |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:14 (CET) |
| Runtime | 4 min |
| of which thinking | 1 min |
| Answers / tool calls | 9 / 90 |
| Output tokens | 21,264 |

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

Topic: Unraid 7 (and 6.12). Find out:
1. Container templates (XML, Community Applications): which fields exist (ExtraParams, PostArgs, Repository,
   Network, Config with Mask), can one template start two containers, what is asked of templates by Community
   Applications (support thread, repository of templates), and whether ExtraParams can carry --user,
   --read-only, --cap-drop=ALL, --security-opt=no-new-privileges, --tmpfs, --group-add.
2. Compose on Unraid: is it built in by now or only through the plugin "Docker Compose Manager", who maintains
   it, and does an update check in the web interface work for such containers.
3. Rights: usual user nobody (99) and group users (100), umask, the tool "New Permissions" / "Docker Safe New
   Perms" and whether it skips appdata, owner of folders under /mnt/user/appdata that Docker creates itself
   (root?), and what a container without root and without CHOWN then needs. Backup plugins of appdata (Appdata
   Backup): what they copy, so whether the database and a secret beside it end up in the same backup.
4. SQLite in WAL mode and unix sockets on /mnt/user (shfs/FUSE) compared with /mnt/cache or exclusive shares:
   known problems with locks, mmap, corruption, sockets on FUSE.
5. Named volumes: where they lie (docker.img or docker directory), and what happens to them when the user
   deletes or recreates docker.img.
6. Networks: how containers reach each other on the default bridge, on custom networks and on br0/ipvlan,
   whether custom networks survive a restart ("Preserve user defined networks"), and how a container reaches
   Radarr and Sonarr on the same host.
7. The order of start of containers, and what happens if the worker starts after web.
8. Whether arm64 matters on Unraid, and what the CPU needs are of older machines (AVX2, Bun baseline).
```
