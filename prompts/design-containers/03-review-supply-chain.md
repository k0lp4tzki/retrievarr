# Review: Supply chain

[← All prompts](../README.md) · [Report](../../docs/reports/design-containers.md)

|  |  |
|---|---|
| Part of | Criticism of the design of the containers |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:23 (CET) |
| Runtime | 3 min |
| of which thinking | 1 min |
| Answers / tool calls | 7 / 25 |
| Output tokens | 13,485 |

## Prompt

```text
Retrievarr is a self-hosted program that starts searches in Radarr and Sonarr. A Docker image is being
designed, mainly for Unraid 7. It is a design, no code exists yet. Read:
- <workspace>/entwurf-docker.md, the design, in German
- <workspace>/docker-fakten.txt and <workspace>/unraid-fakten.json, facts checked at their sources, with open
  points
- <workspace>/r2, the source of the program (src/, SECURITY-CONCEPT.md, CONCEPT.md, .github/)
Change none of these files and run nothing against the network, except reading public documentation with
WebFetch or WebSearch (through ToolSearch) if a point needs it. Put no private details in requests. You may
write small experiments in a new folder of your own under <workspace>/entwurf-pruefung/ and run them with Bun.
Docker is not available here.
Write in English. Report only what matters for the design: something that is wrong, would not work, is weaker
than claimed, or is missing. Prove it with a line of the code, a checked fact or a source. Matters of taste do
not count, and no finding is a good result as well. Do not review the sign-in of the page. Severity: high =
the separation or a promise of security breaks, or it cannot work as described; medium = users will stumble
over it or lose data; low = the rest.

Your question: are building, testing and publishing sound? Compare section 3, 4 and 9 with the facts and with
the present workflows in <workspace>/r2/.github and the merge rule (only "All checks passed" is required).
Look at rights of the jobs, pull requests from strangers, what a compromised action or base image could do,
whether the image that was tested is the one that is published, updates of the base image, tags, attestations,
and whether the planned tests can prove the claims of section 2 and 4. Also say what of it is too much for a
project with one maintainer.
```
