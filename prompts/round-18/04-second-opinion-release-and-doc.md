# Second opinion: Release and documents

[← All prompts](../README.md) · [Report](../../docs/reports/round-18.md)

|  |  |
|---|---|
| Part of | Round 18: corrections from round 17 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 10:09 (CET) |
| Runtime | 1 min |
| of which thinking | 1 min |
| Answers / tool calls | 4 / 8 |
| Output tokens | 5,249 |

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

Give a second opinion on these findings of another reviewer. Try to refute each one at the code, by an
experiment or at a source. Use the same titles, and improve the fix where a simpler or safer one exists.

[
 {
  "title": "The HTTPS instructions give a proxy address that never matches in a container",
  "severity": "medium",
  "place": "README.md, 'Access from other devices' (line 129 and the item 'Without HTTPS')",
  "what": "The section now covers containers too, but its recommended way still says to set
  RETRIEVARR_TRUSTED_PROXIES to 127.0.0.1 for a proxy on the same computer. In the container of the page, a
  proxy on the same server arrives from the Docker gateway (such as 172.17.0.1) or from the address of the
  proxy container, never from 127.0.0.1. HTTPS works, so nothing looks wrong. But X-Forwarded-For is ignored,
  and all visitors count as one address. Then five wrong passwords from anyone block new sign-ins for
  everyone, the owner included, and the event list shows only the gateway. This is the case that the security
  concept lists as a known limit for 'a proxy that is not listed', and here the instructions lead into it. The
  second way, 'Set RETRIEVARR_HOST to the IP address of the server', stops the container from starting.
  Neither way says that it applies only without containers.",
  "proof": "Experiment with src/web/net.ts: clientAddress('172.17.0.1', '203.0.113.5', ['127.0.0.1']) and the
  same with '192.168.1.20' both return 172.17.0.1. With ['172.17.0.1'] they return the two real addresses.
  webConfig({RETRIEVARR_HOST: '192.168.1.5'}) throws 'RETRIEVARR_HOST cannot be set in the container
  \"retrievarr\".' The sender address of the Docker gateway follows from how Docker bridge networks work and
  was not run here.",
  "fix": "Add a paragraph for containers: put the address from which the proxy reaches the container into
  RETRIEVARR_TRUSTED_PROXIES, that is the address of the proxy container on a shared network, or the gateway
  of the Docker network for a proxy on the server itself. Say how to find it: sign in once through the proxy
  and look at the address in the event list. Mark 127.0.0.1 and RETRIEVARR_HOST as 'only without containers'."
 },
 {
  "title": "compose.yaml pins the version, but the update instructions do not say that it has to be changed",
  "severity": "low",
  "place": "README.md, 'Updates and moving' (first item); compose.yaml, both image lines",
  "what": "The README only says 'Update both containers together'. With compose.yaml, both images are pinned
  to 0.3.0, so the usual 'docker compose pull' and 'docker compose up -d' change nothing and report no
  problem. Users stay on the old version, security fixes included. Nothing says that the number has to be
  changed in two places.",
  "proof": "compose.yaml has 'image: ghcr.io/k0lp4tzki/retrievarr:0.3.0' twice, and test/image.test.ts
  requires that exact version. The words 'pull' and 'image:' do not occur in the update section of the README.
  The templates for Unraid use ':latest', so only the Compose way is affected.",
  "fix": "Add to the update section: 'With compose.yaml, change the version in both image lines, then run
  docker compose up -d. On Unraid, update both containers on the Docker page.'"
 },
 {
  "title": "The image that the README tells you to build is not the one that the Unraid templates use",
  "severity": "low",
  "place": "README.md, note at the top of 'Docker and Unraid' (line 37); unraid/*.xml, Repository",
  "what": "Until the first release, the README says to build the image as ghcr.io/k0lp4tzki/retrievarr:0.3.0.
  The two templates name ':latest'. Unraid does not find that name locally, tries to download it, and stops,
  because nothing has been published yet. Whoever follows the note and then the Unraid steps cannot create the
  containers.",
  "proof": "Both templates contain <Repository>ghcr.io/k0lp4tzki/retrievarr:latest</Repository>. According to
  CreateDocker.php of Unraid (master, read through WebFetch), the image is pulled if
  doesImageExist($Repository) is false, and the page stops if that fails.",
  "fix": "Name both in the note: docker build -t ghcr.io/k0lp4tzki/retrievarr:0.3.0 -t
  ghcr.io/k0lp4tzki/retrievarr:latest . Or say that the note is only for compose.yaml."
 },
 {
  "title": "CONCEPT.md still promises quiet hours and loop protection for 0.3 and calls 0.2 the built
  version",
  "severity": "low",
  "place": "CONCEPT.md lines 3 and 53",
  "what": "The corrections moved these features to 0.4 in sections 5 and 8, but not in section 4. The document
  now contradicts itself, and also the README, which lists both as missing in 0.3.",
  "proof": "Line 53: '**From 0.3:** Adjustable quiet hours and loop protection'. Line 93: '| 0.4 | Tracking
  results, loop protection, quiet hours |'. Line 3: 'Version 0.2 is built.' package.json has version 0.3.0.",
  "fix": "Change line 53 to 'From 0.4' and line 3 to 'Version 0.3 is built'."
 },
 {
  "title": "Two sentences about the protections of the containers do not match the code",
  "severity": "low",
  "place": "SECURITY-CONCEPT.md section 8, item 'No root, read-only file system, ...'",
  "what": "(1) 'Only the own data folder and a small /tmp in memory can be written' is wrong for the worker.
  It can also write to /secret and /run/retrievarr. (2) 'If one of the first three is missing, the log says
  so' does not fit the list before it. The first three there are no root, the read-only file system and no
  capabilities. In fact a start as root is refused, and the three that the log reports are the read-only file
  system, the capabilities and no-new-privileges. A reader would conclude that a missing no-new-privileges
  goes unnoticed.",
  "proof": "compose.yaml mounts 'secret:/secret' and 'run:/run/retrievarr' in the worker without ':ro', and
  dev/check-image.ts expects '/secret rw' and '/run/retrievarr rw'. missingProtection() in src/container.ts
  checks --read-only, --cap-drop=ALL and --security-opt=no-new-privileges. In my run with NoNewPrivs 0 it
  returned exactly the last one.",
  "fix": "Write: 'Only the own data folder and a small /tmp can be written, and in the worker also the volumes
  for the secret and the socket.' And: 'As root it does not start. If the read-only file system, the dropped
  capabilities or no-new-privileges are missing, the log says so.'"
 },
 {
  "title": "The steps around the first publication are still not in the guide that the workflow points to",
  "severity": "low",
  "place": ".github/workflows/checks.yml line 2 (docs/ci.md), release.yml FIRST_IMAGE, daily.yml
  IMAGE_IS_PUBLIC",
  "what": "The error message now names FIRST_IMAGE, which is good. But docs/ci.md is not in this copy, and the
  public version of it mentions neither FIRST_IMAGE nor IMAGE_IS_PUBLIC. No file in this copy says that a
  package can be private after its first push and then has to be made public by hand. If it is private, the
  release looks complete, but nobody can download the image. If IMAGE_IS_PUBLIC is forgotten, the daily scan
  of the published image is skipped without a word.",
  "proof": "There is no docs folder in runde18.
  https://raw.githubusercontent.com/k0lp4tzki/retrievarr/main/docs/ci.md, read through WebFetch: it explains
  the environment 'release', but neither variable. docker-fakten.txt, supply 1: GitHub's documentation is
  contradictory on whether the first push is private or public, so the visibility has to be checked. A newer
  version of docs/ci.md that has not been pushed yet would settle this.",
  "fix": "Add to docs/ci.md, in this order: set FIRST_IMAGE to yes, release, delete it, check that the package
  is public and make it public if not, set IMAGE_IS_PUBLIC to yes."
 }
]
```
