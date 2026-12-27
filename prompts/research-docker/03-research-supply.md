# research:supply

[← All prompts](../README.md) · [Report](../../docs/reports/research-docker.md)

|  |  |
|---|---|
| Part of | Research: images, containers and publishing |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:14 (CET) |
| Runtime | 3 min |
| of which thinking | 1 min |
| Answers / tool calls | 7 / 68 |
| Output tokens | 17,863 |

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

Topic: building, publishing and signing on GitHub. ghcr.io for a public repository of a personal account:
rights needed (packages: write), whether a new package is private at first and how it is linked to the
repository, limits or costs for public packages. Building for amd64 and arm64 (free arm64 runners for public
repositories, QEMU), docker/build-push-action with provenance and sbom, actions/attest-build-provenance and
attest-sbom for images including push-to-registry, checking with "gh attestation verify oci://...", cosign
keyless signing and whether it is needed in addition to attestations. Reproducible builds with
SOURCE_DATE_EPOCH. Vulnerability scanning of images in CI (Trivy, Grype, Docker Scout): current state, any
security incidents of those actions in 2025 or 2026 that speak against using one of them, and how to pin them.
Tags: immutable tags or releases on GitHub and ghcr, and which tags (latest, 0.3, 0.3.0) are common. How can a
draft or approval step (environment with required reviewer) stand before publishing?
```
