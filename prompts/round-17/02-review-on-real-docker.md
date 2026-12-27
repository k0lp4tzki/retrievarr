# Review: On real Docker

[← All prompts](../README.md) · [Report](../../docs/reports/round-17.md)

|  |  |
|---|---|
| Part of | Round 17: version 0.3 with its containers |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:52 (CET) |
| Runtime | 9 min |
| of which thinking | 3 min |
| Answers / tool calls | 11 / 36 |
| Output tokens | 28,079 |

## Prompt

```text
Retrievarr is a self-hosted program that starts searches in Radarr and Sonarr. Version 0.3 can run as two
containers from one image, mainly on Unraid. The code is in <workspace>/runde17 (a copy, read only for you).
New or changed in 0.3: src/container.ts, src/shared/{guard,boot,config,protocol}.ts,
src/worker/{server,main}.ts, src/web/{worker-client,server,net,store}.ts, src/reset-login.ts, texts in
src/web/public, Dockerfile, .dockerignore, docker/, compose.yaml, unraid/, dev/check-image.ts,
dev/templates.ts, test/container.test.ts, test/image.test.ts, .github/. The design behind it, in German:
<workspace>/entwurf-docker.md is an old version, the present one is not needed. Checked facts about Docker,
Bun images and Unraid: <workspace>/docker-fakten.txt and <workspace>/unraid-fakten.json.
Docker and Linux are not available on this computer (Windows, Bun 1.4.5), so the Dockerfile, the compose file
and dev/check-image.ts have NEVER been run. For experiments copy the folder to a new one of your own under
<workspace>/pruefung17/ and run Bun there; keep commands short and do not start more than one test file at a
time. Never touch any other folder, never contact a real Radarr or Sonarr. You may read public documentation
and public source code with WebFetch or WebSearch (load through ToolSearch), without private details in the
requests.
Write in English. Report only real defects: something wrong, not working, weaker than claimed or missing.
Prove each with a line of code, an experiment or a source. No matters of taste. No findings is a good result.
Do not review the sign-in of the page. Severity: high = the separation or the emergency stop breaks, or it
does not start at all; medium = users stumble over it, lose data, or a check proves nothing; low = the rest.

Your part: does it run on real Docker? Go through Dockerfile, .dockerignore, compose.yaml, both templates and
dev/check-image.ts as if you were Docker 28 with Compose 2.38 on Ubuntu 24.04, and as Unraid 7 for the
templates. For every command ask: which exit code, which output, which owner and mode, which error code
(EACCES, EROFS, ENOENT, EPERM)? Particularly: RUN in exec form in the distroless Bun image (path of bun, user,
whether --no-install -e works), COPY --chown/--chmod for files and folders, owner and mode of a named volume
on first use when the image folder is empty, also when the page with :ro is the first user, health check
timing with --start-period, restart policy and docker kill/stop/start, what docker inspect returns for the
fields compared, tmpfs, bind mounts below a 0700 folder in /tmp of the runner, the shared network of the
stand-in app, sudo, regular expressions on logs. Find each claim in check-image.ts that would fail although
the image is fine, or pass although it is broken.
```
