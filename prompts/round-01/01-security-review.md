# Security review

[← All prompts](../README.md) · [Report](../../docs/reports/round-01.md)

|  |  |
|---|---|
| Part of | Round 1: first security review |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 22:43 (CET) |
| Runtime | 23 min |
| of which thinking | 11 min |
| Answers / tool calls | 27 / 59 |
| Output tokens | 107,804 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You are an experienced application security reviewer. Review a small self-hosted web program for exploitable
weaknesses. This is defensive work on the owner's own project before anyone uses it. Be adversarial and
concrete.

Code (your own copy, work only here): <workspace>/review
Runtime: Bun 1.4.5 on Windows 10 (Git Bash available, no node, no Docker, no WSL). node_modules is already
there. The program will later run on Linux in containers.

What it is: "Retrievarr" 0.1 reads Radarr and Sonarr (home media managers) and shows which movies/episodes the
user's quality profiles would still want searched. Version 0.1 is strictly read-only towards Radarr/Sonarr.
Two processes: `src/web` (browser page, one account, sessions, event list) and `src/worker` (connections,
encrypted API keys, reads Radarr/Sonarr). They talk through a Unix socket file with a fixed command list in
`src/shared/protocol.ts`. `src/start.ts` starts both for trying out; later they become two containers with
different users.

It replaces a program that was abandoned after severe security holes: endpoints without authentication that
returned API keys of all connected apps, setup that could be re-run by anyone, bypass of the login by a
client-controlled flag, address-prefix whitelists for unauthenticated paths, trust in X-Forwarded-For, path
traversal and zip upload, plain-text secrets, fast password hashes, and a container running as root.

Assets, most important first: the API keys of Radarr/Sonarr; the login (password, sessions); control over
which addresses the worker contacts; integrity of the event list; availability.

Attackers to assume:
1. Anyone in the same network without an account, sending arbitrary HTTP to the web port (raw sockets, odd
   encodings, slow requests, many connections).
2. A malicious website open in the browser of the signed-in user (CSRF, DNS rebinding, framing, XSSI, same
   host on another port).
3. Another service on the same host/IP but a different port, which receives the browser's cookies and can set
   cookies.
4. A hostile or compromised Radarr/Sonarr, or anything else that answers at that address (huge, slow,
   malformed, redirecting, script-bearing answers).
5. Someone who hijacked a valid session: must not be able to get API keys out or use the program to explore
   the network comfortably.
6. A compromised web process: must not be able to get API keys from the worker.
7. Someone who obtains a copy of the database files but not the key file.

Read all of `src/` (about 3000 lines) including `src/web/public/*.js`, plus `package.json`, `bunfig.toml`,
`tsconfig.json`. SICHERHEITSKONZEPT.md (German) states what the program promises: check whether the code
really keeps those promises. The tests in `test/` show what is already covered; look for what they miss, and
do not take a passing test as proof. Pay special attention to: route table and access decision in
`src/web/server.ts`; setup/login/session/password-change logic including races between concurrent requests and
between processes; throttling and lockout abuse; Host/Origin/Sec-Fetch-Site/proxy handling; how untrusted text
reaches the DOM; input/output validation at the socket; the outgoing client in `src/worker/arr.ts` and address
checks in `src/shared/address.ts` (redirects, DNS, IPv6 forms, proxies, timeouts, size limits, decompression,
header handling of Bun's fetch); key storage in `src/worker/vault.ts` and `connections.ts` (including changes
while a request is still running); file permissions and environment handling; what ends up in logs; ways to
crash or permanently break either process with crafted data, including data that passes input checks but fails
output checks.

Verify suspicions by experiment where you can: write small scripts into <workspace>/review/scratch/ and run
them with `bun`. `test/app.ts` starts the real program in a temporary folder, `dev/fake-arr.ts` provides fake
Radarr/Sonarr servers on localhost. Rules for experiments: only localhost and only programs you started
yourself; no other hosts on the network and no internet; do not change anything outside the review folder;
stop what you start; keep single commands under about one minute and use at most 4 processes at once, because
other tests run on this computer at the same time.

Report back (in English, plain text, no files):
- Findings, most severe first. For each: severity (critical/high/medium/low), file:line, what an attacker does
  step by step, what they gain, whether you CONFIRMED it by experiment or it is only PLAUSIBLE from reading,
  and the smallest sensible fix.
- Only real weaknesses with a concrete scenario. No generic advice, no style remarks, nothing that is already
  prevented elsewhere in the code. If something is a deliberate and documented limit, mention it only if the
  documentation is wrong or missing.
- At the end one short list of the attack ideas you tried or traced that did NOT work, one line each, so it is
  clear what was covered.
Aim to finish within about 15 minutes.
```
