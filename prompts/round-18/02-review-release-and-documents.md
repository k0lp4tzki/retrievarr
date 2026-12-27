# Review: Release and documents

[← All prompts](../README.md) · [Report](../../docs/reports/round-18.md)

|  |  |
|---|---|
| Part of | Round 18: corrections from round 17 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 10:04 (CET) |
| Runtime | 4 min |
| of which thinking | 2 min |
| Answers / tool calls | 9 / 35 |
| Output tokens | 22,636 |

## Prompt

```text
Retrievarr is a self-hosted program that starts searches in Radarr and Sonarr. Version 0.3 can run as two
containers from one image, mainly on Unraid. The code is in <workspace>/runde18 (a copy, read only for you).
The state before the corrections is in <workspace>/runde17, so compare the two with diff. The findings that
led to the corrections, with their second opinions: <workspace>/container-funde.txt. Checked facts about
Docker, Bun images and Unraid: <workspace>/docker-fakten.txt and <workspace>/unraid-fakten.json.
Docker and Linux are not available on this computer (Windows, Bun 1.4.5), so the Dockerfile, the compose file
and dev/check-image.ts have NEVER been run. For experiments copy the folder to a new one of your own under
<workspace>/pruefung18/ and run Bun there; keep commands short and do not start more than one test file at a
time. Never touch any other folder, never contact a real Radarr or Sonarr. You may read public documentation
and public source code with WebFetch or WebSearch (load through ToolSearch), without private details in the
requests.
Write in English. Report only real defects: something wrong, not working, weaker than claimed or missing.
Prove each with a line of code, an experiment or a source. No matters of taste. No findings is a good result.
Do not review the sign-in of the page. Severity: high = the separation or the emergency stop breaks, or it
does not start at all; medium = users stumble over it, lose data, or a check proves nothing; low = the rest.

Your part: .github/workflows/release.yml and checks.yml after the corrections, and the documents README.md,
SECURITY-CONCEPT.md, CONCEPT.md, compose.yaml and unraid/. Run the shell parts of the release in Git Bash with
small stand-ins for jq, docker and curl where that helps: set -e -o pipefail, empty arrays, the function ask
with a here-string, answers 200, 403, 404 and 500, version sorting, tags with a hyphen, first release and
repeated release. Then compare the documents with the code sentence by sentence: is every claim about
containers, rights, backups, updates, moving, messages, ports and what a taken-over page can do true? Would
someone with Unraid 7 succeed with these instructions? Check the place and names of user templates
(/boot/config/plugins/dockerMan/templates-user) in the public source code of Unraid.
```
