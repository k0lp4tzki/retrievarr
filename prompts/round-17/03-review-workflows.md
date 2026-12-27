# Review: Workflows

[← All prompts](../README.md) · [Report](../../docs/reports/round-17.md)

|  |  |
|---|---|
| Part of | Round 17: version 0.3 with its containers |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:52 (CET) |
| Runtime | 5 min |
| of which thinking | 2 min |
| Answers / tool calls | 10 / 47 |
| Output tokens | 24,041 |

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

Your part: .github (checks, daily, release, the two composite actions, dependabot), and test/image.test.ts. Go
through a pull request from a stranger, a push to main, the daily run and a release with the tags v0.3.0 and
v0.4.0-beta.1, the very first publication, a repeated run and a run that was interrupted. Check expressions,
outputs through workflow_call, the rights of each job, shell code under GitHub's bash options (-e -o
pipefail), docker save/load/push/manifest inspect on Docker 28 with the classic image store and with the
containerd one, jq filters, the answer of the API for environments with a GITHUB_TOKEN, attestation inputs,
and whether the published image is really the tested one. Would actionlint 1.7.12 or zizmor complain? Is there
any way to publish without the approval?
```
