# Round 1: first security review

[← All review rounds](../review-rounds.md)

An agent that did not write the program attacks it while it runs: login, keys, storage, network.

|  |  |
|---|---|
| Start | Dec 25, 22:43 (CET) |
| Duration | 23 min |
| Findings | 12, of which 12 were justified |
| Agents | 1, 0:23 h in total |
| Reasoning | level max, 0:11 h of pure thinking time |
| Tool calls | 59 |
| Prompts | [prompts/round-01](../../prompts/round-01/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Everything

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | accepted input makes the program permanently unusable | medium | none in this round |
| 2 | one crafted media file takes down the start page for all apps | medium | none in this round |
| 3 | a hostile app disables the worker for everyone and cannot be removed in the browser | medium | none in this round |
| 4 | deleting or moving a connection does not stop its scan, and the old key keeps being sent | medium | none in this round |
| 5 | a stranger can keep the owner locked out, including the documented recovery | medium | none in this round |
| 6 | the event list can be emptied | medium | none in this round |
| 7 | a hijacked session can explore the network | medium | none in this round |
| 8 | the address check and the request resolve the name separately | low | none in this round |
| 9 | a running change revives a deleted connection, even after "sign out everywhere" | low | none in this round |
| 10 | a stranger can flood the log | low | none in this round |
| 11 | planted cookies lock a browser out | low | none in this round |
| 12 | the default key file lies next to the databases | low | none in this round |

<details>
<summary><b>1.</b> accepted input makes the program permanently unusable</summary>

**Place:** src/shared/protocol.ts:91 vs 105 and 224; protocol.ts:93 vs 107; src/worker/connections.ts:53 vs protocol.ts:136 and 215; src/worker/server.ts:26

**What happens:**

- Main case: a hijacked session sends one `connections.update` with the same url, no key, and a name of 21 emoji.
  - The input check counts code points (max 40), the output check counts UTF-16 units (max 40).
  - From then on `overview` and `connections.list` answer 503 worker\_gone, also after a restart.
  - Every page that shows connections needs one of these two, so the owner can neither see nor delete the connection.
  - The page says "the log says more", but the worker logs nothing for a refused output.
  - Deleting by id through the API works, but also answers 503 and writes no `connection_deleted` event.
- Same effect, too many connections: 60 parallel `connections.create` were all saved. The maximum of 20 is only checked before the probe, and the output allows 50.
- Same effect, long address: 196 typed characters with U+3347 in the host name were stored as 344. The output allows 300.
- The last two also need a server that answers like Radarr. The emoji case can happen to an honest owner.

**Evidence:** CONFIRMED (t1.ts, t14.ts)

**Suggestion:** use one shared check for input and output. Refuse cleaned addresses over 300. Repeat the count check after the probe. Log refused outputs (command and field name).

</details>

<details>
<summary><b>2.</b> one crafted media file takes down the start page for all apps</summary>

**Place:** src/worker/hints.ts:33 with protocol.ts:206; hints.ts:19 with protocol.ts:199; src/web/public/app.js:155

**What happens:**

- One movie with 101 different three-letter audio tags, none matching the stored language, makes `hints` answer 503 for all connections.
- The start page waits for `overview` and `hints` together, so it fails too.
- 201 profiles with upgrades switched off do the same.
- Smaller case: more than 2000 wanted episodes in one season break the plan page of that app (protocol.ts:176).
- Not tested: whether a real Radarr passes 101 tags through unchanged.

**Evidence:** CONFIRMED (t6.ts)

**Suggestion:** cut these lists to the allowed length in hints.ts and plan.ts. Let the start page survive a failing `hints`.

</details>

<details>
<summary><b>3.</b> a hostile app disables the worker for everyone and cannot be removed in the browser</summary>

**Place:** src/worker/library.ts:50 and 195-223; src/worker/arr.ts:47; src/worker/plan.ts:77; src/worker/handlers.ts:67; app.js:155, 255, 312, 439

**What happens:**

- Stack overflow: a Sonarr listed the same series id 24 times with 50,000 episodes each (7 MB per answer).
  - `Math.min(...)` then overflowed the stack, and `overview` failed for every connection.
  - The connections page uses `overview`, so the owner cannot delete the app there.
  - The worker reads the app again right after a restart.
  - The limit here was between 500,000 and 1,000,000 entries. Linux may differ.
- Memory per answer: one 99 MB answer made of `{}` objects drove the worker from 30 MB to 2.7 GB before it was refused.
- No total limit: 1.2 million entries took 451 MB, 3 million took 954 MB. Allowed are 500,000 series with 50,000 episodes each.
- By reasoning only: a memory-limited container would be killed, restart, scan and be killed again. With start.ts, a dead worker ends the whole program.

**Evidence:** CONFIRMED except the out-of-memory kill (t9.ts, t10.ts)

**Suggestion:** a budget per scan (entries, bytes, time) and a smaller limit per answer. Use a loop instead of the spread. Handle errors per connection in `overview`. Build the connections page on `connections.list`.

</details>

<details>
<summary><b>4.</b> deleting or moving a connection does not stop its scan, and the old key keeps being sent</summary>

**Place:** src/worker/scanner.ts:73-75; library.ts:254-265

**What happens:**

- Deleted during a scan: 920 more requests with the old key in the next 5 s, still going.
- Moved to a new address with a new key: the old address got 920 more requests with the old key.
- After a scan was reported as failed, the remaining lanes sent 688 more requests in 5 s. By reading, each new check adds lanes on top.
- The other side decides how long this lasts. Only a restart ends it.
- The page promises that address and key are forgotten (words.js:205-207).

**Evidence:** CONFIRMED (t17.ts)

**Suggestion:** one AbortController per scan, aborted by `forget()` and by the first error, combined with the time limit in `read()`.

</details>

<details>
<summary><b>5.</b> a stranger can keep the owner locked out, including the documented recovery</summary>

**Place:** src/web/auth.ts:41-42, 68, 100, 159-163

**What happens:**

- 30 wrong logins from six source addresses are enough. Extra addresses are easy to take in a home network.
- Afterwards all of these got 429 for about 890 s:
  - the right password from the owner's own address
  - a password change by the signed-in owner
  - the new setup code after `reset-login`
- 30 requests per 15 minutes keep this up forever. A restart clears the counter, but it is refilled in seconds.
- If all clients share one address (proxy not in RETRIEVARR\_TRUSTED\_PROXIES, or NAT), 5 requests suffice.

**Evidence:** CONFIRMED (t11.ts)

**Suggestion:** no account-wide limit for setup (the code has 80 random bits) or for password changes with a valid session. For logins, exempt addresses that recently signed in successfully from the account-wide limit and keep the per-address limit.

</details>

<details>
<summary><b>6.</b> the event list can be emptied</summary>

**Place:** src/web/store.ts:41 and 147-152; src/web/server.ts:221 and 230-232

**What happens:**

- CONFIRMED (t11.ts): with a valid session, 5100 unchanged `settings.set` calls in 26 s removed every older event, including the attacker's own login.
- Calculated: a stranger can cause up to 36 events per 15 minutes. The 200 visible rows are pure noise after about 85 minutes, all 5000 after about 35 hours.
- Events are written only after a good answer from the worker, so some changes leave none (see the deletion in finding 1).

**Suggestion:** no event if nothing changed. Limit the number kept per event type. Also write events to the log. Record changes with an unknown outcome.

</details>

<details>
<summary><b>7.</b> a hijacked session can explore the network</summary>

**Place:** connections.ts:99-109; protocol.ts:30-39

**What happens:**

- CONFIRMED on localhost (t12.ts): 256 targets tested at once in 267 ms, with no limit, no event and no log line.
- The text is always the same, but the time is not: 1-2 ms if something answers or refuses, 10 s if it stays silent. That shows which hosts are alive. Open and closed ports looked the same.
- CONFIRMED (t20.ts): a saved connection names the exact reason. After I swapped the service behind it, `overview` said key\_rejected, unexpected\_answer, wrong\_app, unreachable and timeout.
- PLAUSIBLE: an attacker saves a name from their own domain, then points it to an internal address and starts a scan. I did not test the DNS switch.

**Suggestion:** limit failed connection attempts (for example 10 per 15 minutes) and record them as events.

</details>

<details>
<summary><b>8.</b> the address check and the request resolve the name separately</summary>

**Place:** src/shared/address.ts:46-53; arr.ts:59-60

**What happens:**

- CONFIRMED (t13.ts): the check does not fill the DNS cache that fetch uses, and fetch resolves again.
- PLAUSIBLE: a name that answers harmlessly first and with 169.254.169.254 second passes the check. The gain is small, because the path always ends in /api/v3/... and no content comes back.
- CONFIRMED as not blocked (addr.ts): fd20:ce::254, fd00:c1::a9fe:a9fe, 168.63.129.16 (from memory: metadata or platform addresses of Google, Oracle and Azure) and 64:ff9b:1::/48.

**Suggestion:** connect to the checked IP and send the original name as Host (test this with HTTPS in Bun). Add the missing addresses.

</details>

<details>
<summary><b>9.</b> a running change revives a deleted connection, even after "sign out everywhere"</summary>

**Place:** connections.ts:63-80; src/worker/store.ts:44-51

**What happens:**

- A hijacker starts `connections.update` with their own address and key and lets their server wait (up to 10 s).
- The owner deletes the connection and signs out everywhere. The late answer inserts it again, with the attacker's address. No stored key is lost, and the change is in the event list.

**Evidence:** CONFIRMED (t3.ts)

**Suggestion:** update only if id, url and sealedKey are unchanged, otherwise `not_found`. `setPassword` already works this way.

</details>

<details>
<summary><b>10.</b> a stranger can flood the log</summary>

**Place:** src/web/server.ts:243 and 288

**What happens:**

- `Host: [` makes `new URL` throw before the host check, and each request writes a line: 10,000 lines in 0.75 s. Without log rotation this fills the disk.

**Evidence:** CONFIRMED (t18.ts)

**Suggestion:** check Host first and answer 400 without a log line.

</details>

<details>
<summary><b>11.</b> planted cookies lock a browser out</summary>

**Place:** auth.ts:119

**What happens:**

- With four planted `retrievarr` cookies in front of the real one the answer is 200, with five it is 401. Signing in again should not help, because browsers send longer paths first (not tested in a browser).
- By my count of matching paths, this needs plain HTTP with a host name. A bare IP allows only three, and HTTPS is protected by the `__Host-` prefix.

**Evidence:** server side CONFIRMED (t14.ts)

**Suggestion:** try about 50 cookies instead of 5.

</details>

<details>
<summary><b>12.</b> the default key file lies next to the databases</summary>

**Place:** src/shared/config.ts:73; SICHERHEITSKONZEPT.md:78-79

**What happens:**

- The default is &lt;data&gt;/key/master.key. A backup of the data folder therefore contains both, although the document says a backup is protected.

**Evidence:** documentation, from reading

**Suggestion:** state this in the document and require a separate location for containers.

</details>

## What was checked, even without a finding

<details>
<summary>Everything</summary>

- Key in answers, errors, log or files: no command returns it, unlisted fields are dropped (reading, existing tests).
- Redirecting a stored key: a new address needs the key, and a changed database row no longer decrypts (reading, existing tests).
- System proxy variables: the key never reached the proxy; a control run without the guard did use it.
- Endless body, headers, 1xx answers, chunk extensions, trailers: cut off by size or time, memory flat.
- Slow targets against the worker socket's idle timeout: 18 staggered requests, consistent answers, no missing events.
- Endless uploads without a login: cut off or 401, memory flat.
- 1500 slowly dripping connections: page still answered within 4 ms, all closed within 38 s.
- Request smuggling (length/encoding conflicts, double length): 400. Double Host: 421.
- 38 malformed requests: process alive, session intact, no bypass.
- Path, method and header tricks against the route table: exact match only (reading, existing tests).
- Repeating setup, setup races, client flags, login and password races: decided in the database (reading, existing tests).
- CSRF and DNS rebinding against the page: refused before a login attempt is counted, so a website cannot lock the owner out (reading).
- Cookie without token: only pages without data (reading, existing tests).
- Hostile titles in the page: always text nodes, no links built from foreign text, strict CSP (reading).
- Disguised blocked addresses (decimal, hex, octal, IPv4-mapped, trailing dot): refused.
- Database copy without the key file: keys sealed, sessions and setup code only as hashes (reading).
- Stray .env: ignored if the working directory contains bunfig.toml, but read from any other one. The container image must set its working directory accordingly.

</details>

## Not checked

Linux file and socket rights, user separation, the container setup, a real browser, a real DNS switch, an actual out-of-memory kill.
