# Round 3: attacks on login, keys and read access

[← All review rounds](../review-rounds.md)

Three attackers, three doubters.

|  |  |
|---|---|
| Start | Dec 25, 23:23 (CET) |
| Duration | 49 min |
| Findings | 33, of which 30 were justified |
| Agents | 6, 2:13 h in total |
| Reasoning | level max, 0:49 h of pure thinking time |
| Tool calls | 337 |
| Prompts | [prompts/round-03](../../prompts/round-03/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Login

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Requests from other addresses wipe out the lock on a known address, so guessing there is no longer limited to 5 | medium | confirmed |
| 2 | A stranger can fill the log without any limit by breaking off login requests | medium | confirmed |
| 3 | After reset-login, the sign-in that belongs to the new setup is refused for up to 15 minutes | medium | confirmed as **low** |
| 4 | 'busy' answers count as attempts: strangers can lock out a known address although the owner types the right password | medium | confirmed as **low** |
| 5 | A stolen copy of the session survives the password change, while the page says all other devices were signed out | medium | confirmed |
| 6 | An intruder's addresses stay 'known' after a reset, and 500 sign-ins push the owner's own address out | medium | confirmed as **low** |
| 7 | Attempts refused because of the strangers' total use up the owner's own five | low | confirmed |
| 8 | A planted cookie from an older, still valid session locks the user out of this browser | low | confirmed |
| 9 | Guessing the old password with a stolen session is shown as a failed and blocked sign-in | low | confirmed |
| 10 | login\_blocked is recorded several times for one lock, and the strangers' total is blamed on one address | low | confirmed |
| 11 | Locks follow the system clock: after a correction, 15 minutes can become a day | low | confirmed |
| 12 | reset-login never appears in the log | low | confirmed |
| 13 | The accepted limit in section 11 describes the lock as weaker than it is | low | confirmed |

<details>
<summary><b>1.</b> Requests from other addresses wipe out the lock on a known address, so guessing there is no longer limited to 5</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:186

**What happens:** The guesser shares a known address with the owner (same public IPv4 at home, in an office or at a mobile carrier) and also has many other sender addresses, for example an IPv6 /48 with 65,536 different /64. He guesses five passwords and is locked. Then he sends 10,000 login requests from different /64. They are all refused, but #take counts each one in #bySender before it asks the strangers' total, so every request adds a key. The throttle keeps 10,000 keys, the locked one is the oldest and is dropped. He gets five new guesses, as often as he likes, and the total of 30 does not apply to known addresses. Expected: 5 per 15 minutes, whatever other addresses send.

**Evidence:** confirmed\_by\_experiment

scratch/d-drop.ts against the real web process with a trusted proxy. Known address: 403 403 403 403 403 429. Then 10,000 foreign requests (1.2 to 2.8 s, nearly all 429), known address again: 403 403 403 403 403 429, the same in all 4 rounds. Result: 'wrong passwords checked for 198.51.100.7: 25 within 11.7 s (promised: 5 in 900 s)'.

**Suggestion:** In #take, first check without counting whether the queue has room and whether every throttle would allow the attempt (a wait(key, now) next to take). Count only if all agree. Strangers can then add at most 30 keys per 15 minutes through logins. Tried in scratch/fixed: exactly 5 checked guesses after 40,000 foreign requests, and the tests guessing, sessions, login, races and routes still pass. Giving attempts back with release() is not enough: it leaves an empty key in the map, and my first attempt that way still allowed 15 guesses.

**Second opinion (confirmed):** The written limit in section 5 (at most five attempts per network address in 15 minutes) disappears completely for a known address. #take counts the attempt in #bySender before it asks the strangers' total, so even refused foreign logins add keys and push out the locked one. Dropping old keys is intended as memory protection and has a test, but that only considers strangers, who are still held by the total of 30. It is not listed as an accepted limit. It stays at medium and not higher because the guesser must share the owner's known address and also control about 10,000 other networks, which in practice means a page reachable from the Internet over IPv6. Every wrong guess also shows up in the log. The proposed fix works, and the same change also resolves the 'busy' finding and the finding about the owner's own five.

**How it was checked:** Own script scratch/v/v1-evict.ts against the real web process behind a trusted proxy, with controls. The lock still held after 3 s and after 9,900 foreign addresses. After 10,100 it was gone: 403 403 403 403 403 429, and the same in two more rounds. v1b-rate.ts: 75 checked guesses in 32 s, about 204,000 per day instead of 480. With the proposed fix there were exactly 5 checked guesses after 30,100 foreign requests, and the tests guessing, sessions, login, races and routes pass in that copy.

</details>

<details>
<summary><b>2.</b> A stranger can fill the log without any limit by breaking off login requests</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/server.ts:308

**What happens:** Any device that can reach the page sends POST /api/login with a Content-Length and closes the connection before the body is complete, or sends a chunked body over 16 KB. request.text() throws, and explain() writes request\_crashed. No limit applies, because the throttle is only asked after the body has been read. The disk of a small server fills up and the sign-in entries drown in the noise. The lines do not name the sender, and the event list shows nothing. Expected: a broken off request is refused without a log line.

**Evidence:** confirmed\_by\_experiment

scratch/b-abort.ts: 2000 broken off logins -&gt; 2000 lines 'web request\_crashed error="AbortError: The connection was closed."'. scratch/b2-rate.ts, one client with 30 connections: 16236 lines, 1493712 bytes in 5 s, which is 25.8 GB per day. Oversized chunked bodies: 4933 lines in 5 s ('Request body exceeded maxRequestBodySize').

**Suggestion:** In readJson, catch the error of request.text() and throw new HttpError(400, 'invalid\_request'), which is not logged. Tried in scratch/fixed: 205 broken off requests gave 0 log lines.

**Second opinion (confirmed):** No login, no special knowledge and no throttle is involved, only access to the port. It contradicts the project's own intention: test/sessions.test.ts names the log as something 'nobody can fill or empty through the page', and dev/prove-tests.ts treats 'malformed requests fill the log' as a mistake. If the log is kept without rotation, the disk fills up. If it is kept with a size limit, a stranger can push out older entries, although section 5 calls the log the record that nobody can change through the page. By default only this computer can reach the port, so it matters once the page is opened to the network. A proxy that buffers whole requests would probably stop it, but I did not test that.

**How it was checked:** Own script scratch/v/v2-log.ts against the real web process. Half a login body, no body, and 17 KB in chunks gave 10 log lines for 10 requests each. Controls gave 0 lines: Content-Length over the limit, wrong origin, text/plain, protected route without a session, setup after the account exists. Ten connections for 6.3 s wrote 13,272 lines, about 16.7 GB per day, without the sender's address. With the proposed fix there were 0 lines in all cases.

</details>

<details>
<summary><b>3.</b> After reset-login, the sign-in that belongs to the new setup is refused for up to 15 minutes</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:84

**What happens:** This is the usual course of a forgotten password. The owner tries five times, is locked, runs reset-login and enters the new code with a new password. The account is created, but the page signs in right afterwards, and the five old attempts still count in the running web process: 429. The setup form shows 'Zu viele Versuche', and pressing the button again gives 'Bitte melde dich neu an'. Five typos in the setup code have the same effect, because wrong codes count in the same throttle as logins. The address of the setup is also not known yet, so strangers who keep their 30 used up can hold up this sign-in for as long as they like. Expected: whoever has proved the setup code gets in.

**Evidence:** confirmed\_by\_experiment

scratch/a-reset.ts: five wrong tries 403, sixth 429, reset-login, 'setup with the right code 200', 'login that the page sends right after it 429 {"error":"too\_many\_attempts","seconds":899}', 'pressing the button again 401'. The same after five typos in the code: right code 200, login 429 with 900 seconds. scratch/z-setup-known.ts: during a block by strangers, first setup 200 -&gt; login 429, setup after a reset 200 -&gt; login 429.

**Suggestion:** When setup succeeds, clear #bySender for the address and for throttleKey(address), and let signedInFrom also accept setup\_done. Alternatively, open the session directly in setup(). The first version was tried in scratch/fixed: login 200 in all four cases, tests still pass.

**Second opinion (confirmed as low):** The steps are the normal course of a forgotten password. The result contradicts the comment in setup(), which says that the right code is never held up. The messages are also confusing: 'Zu viele Versuche', then 'Bitte melde dich neu an', although the account was created. I lower it to low because nothing becomes insecure or gets lost, the page shows the remaining time, the wait ends at most 15 minutes after the first wrong try, and a restart or another device gets in at once. It is still worth fixing, because it hits ordinary users. If strangers keep the block up, the owner cannot sign in after setup even with the right code.

**How it was checked:** Own script scratch/v/v3-reset.ts with the real web process and the real reset-login command. After 4 wrong tries: setup 200, login 200. After 5 wrong tries: setup 200, login 429 with 898 seconds, button again 401, after a restart 200, from another address 200. Five typos in the setup code: setup 200, login 429. v13-setup.ts: with the strangers' 30 used up, first setup 200 and login 429. With the proposed fix the login gave 200 in all these cases.

</details>

<details>
<summary><b>4.</b> 'busy' answers count as attempts: strangers can lock out a known address although the owner types the right password</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:95

**What happens:** The owner signs in from a known address while strangers use their 30 attempts from 6 addresses in a way that keeps all 8 places in the queue taken. The owner gets 503 with the advice to try again in a moment. After five such tries his own attempts are used up and he is locked for 15 minutes. None of his passwords was ever checked, and neither the event list nor the log mentions it. Expected: a known address is not affected by strangers.

**Evidence:** confirmed\_by\_experiment

scratch/e2-human.ts, right password, one try every 0.6 s: '0.0 s: 503 \| 0.6 s: 503 \| 1.2 s: 503 \| 1.8 s: 503 \| 2.4 s: 503 \| 3.0 s: 429'. The flood of 30 lasted 8.4 s on this computer; a slower server needs longer per check. scratch/e-busy.ts: 429 with 900 seconds, and still 429 with 897 seconds after the flood was over.

**Suggestion:** Check whether the queue has room before counting anything (same change as in the first finding). Tried in scratch/fixed: the owner saw eight 503 answers and no lock. In addition, strangers could be allowed only some of the 8 places, so that a known address always finds one.

**Second opinion (confirmed as low):** The mechanism is as described and breaks the promise that strangers cannot lock out a known address. Medium is exaggerated, because the conditions are narrow. Strangers have only 30 attempts per 15 minutes, which kept the queue full for about 4.4 seconds here. The owner has to sign in during exactly that time and press the button five times within it. The result is a wait of 15 minutes, not a loss of security. On a slower server the window is longer, so it can happen there.

**How it was checked:** Own script scratch/v/v4-busy.ts against the real web process, with strangers using the best strategy (never more than 8 at once). One check took about 0.2 s. The owner with the right password was locked when he tried every 0.7 s or every 1 s (five times 503, then 429 with about 895 seconds). When he tried every 2 s he got in after 6.4 s. The log showed nothing about his address being locked. With the proposed fix he saw seven 503 answers and then 200.

**Suggestion of the second opinion:** The first part of the proposal is enough, and it is the same change as for the first finding: check for room in the queue before counting. Reserving some of the 8 places for known addresses is not needed, because the owner then simply gets in a few seconds later.

</details>

<details>
<summary><b>5.</b> A stolen copy of the session survives the password change, while the page says all other devices were signed out</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:121

**What happens:** A thief has the cookie and token of the owner's current session (stolen sessions are part of the threat model in section 11). The owner becomes suspicious and changes the password on that device. The page answers 'Geändert. Alle anderen Geräte wurden abgemeldet.' But this session is kept with the same cookie and token, so the thief's copy keeps working from another device for up to 7 days. Expected: after a password change only the owner's device has a valid session.

**Evidence:** confirmed\_by\_experiment

scratch/k-copy.ts: 'stolen copy before: 200', 'owner changes the password: 200 {} \| new cookie in the answer: null', 'stolen copy after the change: 200 {"name":"morgen","version":"0.1.0"}'. The copy could even call /api/logout-all afterwards (200). The text shown is passwordChanged in src/web/public/words.js, line 253.

**Suggestion:** In changePassword, delete all sessions and open a new one. Answer with a new cookie and token as after a login, and let the page store the token with keepToken. I have not tried this change.

**Second opinion (confirmed):** The page states something false in exactly the situation in which someone changes the password out of suspicion. Keeping the own device signed in is intentional according to the comment in changePassword, but a copy of the same session was not considered and is not listed as an accepted limit. OWASP's session management cheat sheet names password changes as a case for a new session ID. It is at the lower end of medium: the thief needs both halves of the login, cannot read API keys, and 'Überall abmelden' on the same page does end the copy.

**How it was checked:** Own script scratch/v/v5-copy.ts against the real web process. After the password change: owner 200, phone 401, copy of the thief 200, and it could read the event list. After 'sign out everywhere' the copy got 401. I also tried the fix that the finding had left untested (scratch/v/mine): delete all sessions, open a new one, answer like /api/login, and store the token with keepToken in app.js. The copy then got 401 and the owner 200. Two existing tests expect the current behaviour and must be adapted: test/sessions.test.ts line 67 and test/races.test.ts line 69. I did not try it in a real browser.

</details>

<details>
<summary><b>6.</b> An intruder's addresses stay 'known' after a reset, and 500 sign-ins push the owner's own address out</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/store.ts:176

**What happens:** Someone had the password for a while and signed in from many addresses; successful logins are not limited. The owner uses reset-login and chooses a new password. The old login\_ok events remain, so each of the intruder's addresses keeps its own 5 attempts for 30 days on top of the strangers' 30. With 500 addresses that is up to 2,500 guesses per 15 minutes. After 500 sign-ins the owner's own login\_ok has also been deleted, because only the newest 500 are kept. The owner is then a stranger again and stays locked out while the intruder keeps sending wrong logins, although he signed in from that address minutes before. Expected: a reset ends the intruder's advantage, and an address with a sign-in in the last 30 days keeps its own attempts.

**Evidence:** confirmed\_by\_experiment

scratch/h-known.ts: 20 real sign-ins over HTTP, then reset-login and a new password. With the strangers' 30 used up (429), 'the intruder's 20 addresses still get 100 checked guesses in the same window'. After 500 more login\_ok rows, written with WebStore.addEvent (the same call every login makes) to save time: 'owner false \| intruder true', and the owner's right password from his address gave 429 with 870 seconds.

**Suggestion:** Let signedInFrom count only events since the last login\_reset, and count setup\_done as known. Tried in scratch/fixed: the 20 addresses got 0 guesses, and the address of the setup gets in during a block. Keep known addresses in a small table of their own (address, last sign-in) that is not cut at 500; I have not tried that part. Applying the same rule to a password change would make the owner's other devices strangers too, and guessing.test.ts expects the opposite, so that is for the owner to decide.

**Second opinion (confirmed as low):** Both effects happen, and it is even cheaper than described: known addresses are compared exactly, so 500 addresses from one single /64 are enough. I lower it to low because the intruder must already have had the right password and must have prepared this with hundreds of sign-ins. While he has the password he can do worse, for example change it. Section 5 also says that an address from which 'jemand' signed in keeps its attempts, so the first half follows the written rule. The second half breaks that rule, because the owner's address is forgotten long before the 30 days are over.

**How it was checked:** Own script scratch/v/v6-known.ts with 500 real sign-ins over HTTP, all from one /64, then the real reset-login. The owner's setup gave 200, but his sign-in from the address he had used before gave 429 with 894 seconds. The intruder got 135 checked guesses from 27 addresses in 41 s, while a new stranger got 429. On a copy of the same data with only the changed query: owner 200 during the block, intruder 0 guesses from 500 addresses.

**Suggestion of the second opinion:** Only change the query in signedInFrom: count login\_ok and setup\_done that are newer than the last login\_reset. Leave out the separate table. After a reset the owner is known again through setup\_done, even if his old entry was pushed out. Still open and up to the owner: after a password change instead of a reset, the intruder's addresses stay known.

</details>

<details>
<summary><b>7.</b> Attempts refused because of the strangers' total use up the owner's own five</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:187

**What happens:** Strangers have used up the 30 attempts. The owner sits at a new address, types the right password and is told to wait 2 minutes. Every try is refused without a check but still counts against his own five. After five tries he waits as told, the strangers have long stopped, and he is locked for another 13 minutes. Expected: a refused attempt does not count, and the waiting time shown is true.

**Evidence:** confirmed\_by\_experiment

scratch/f-clock.ts, 13 minutes after the 30 were used up: five times 'wait 120s'. After waiting 2 minutes: 'owner, right password: wait 779s'.

**Suggestion:** Same change as in the first finding: ask all throttles first, count only if all allow it. Tried in scratch/fixed: after the 2 minutes the login succeeds.

**Second opinion (confirmed):** The waiting time shown to the owner turns out to be wrong, because refused attempts still count against his own five. It only happens when he presses the button at least five times while the block is active, although he was told to wait, and it costs him up to another 15 minutes. The sixth press already shows the longer time. Nothing becomes insecure. It is resolved by the same small change as the first finding.

**How it was checked:** Own script scratch/v/v7-clock.ts on the real Auth class with its own clock, 13 minutes after strangers had used up their 30. With 1 and with 4 presses ('wait 120 s'), the login succeeded after the two minutes. With 5 presses the answer was 'wait 779 s'. With the proposed fix it succeeded in all three cases.

</details>

<details>
<summary><b>8.</b> A planted cookie from an older, still valid session locks the user out of this browser</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:141

**What happens:** Another program on the same server receives the cookie with every visit of the browser; the code reckons with such programs. It sets the same value again with Path=/api and overwrites the normal cookie, so the user has to sign in again. From then on the browser sends the old cookie first for every /api call. sessionFor returns the first valid session, the new token does not belong to it, and every call ends with 401, also after signing in once more. This lasts until the old session ends (up to 7 days) or the cookies are deleted. It only works without HTTPS, because the \_\_Host- prefix forbids the path. Expected, as the comment above sessionFor says: each cookie is tried.

**Evidence:** confirmed\_by\_experiment

scratch/g-cookie.ts: 'new login with the planted cookie in front: 401', 'the same without the planted cookie: 200', 'planted cookie that is not valid: 200', 'signing in once more does not help: 401'. The order (longer path first) is taken from RFC 6265, section 5.4, and was not tried in a real browser.

**Suggestion:** Pass the token to sessionFor and skip sessions whose token does not match. Tried in scratch/fixed: 200 with the planted cookie in front, tests still pass.

**Second opinion (confirmed):** The code and a test promise that planted cookies from another program do not lock the user out. This holds only for invalid values: sessionFor returns the first valid session, and its token does not match the new one. It needs a malicious program on the same server that the user visits in the same browser, and it works only without HTTPS. The effect is limited to this browser: nobody gets in, and signing out everywhere from another browser ends it.

**How it was checked:** Own script scratch/v/v8-planted.ts with a cookie jar that follows RFC 6265, against the real web process. With an invalid planted cookie: login 200, session 200. With the old valid cookie planted at Path=/api: login 200, start page 200, session 401, three times in a row. After 'sign out everywhere' from another browser: 200. With the proposed fix: 200 each time. The order in which browsers send the cookies is taken from the RFC and was not tried in a real browser.

</details>

<details>
<summary><b>9.</b> Guessing the old password with a stolen session is shown as a failed and blocked sign-in</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:202

**What happens:** A thief with a valid session tries to find out the old password through /api/password. The owner reads five times 'Anmeldung fehlgeschlagen' and then 'Zu viele Versuche, vorerst gesperrt' for a foreign address, and concludes that the stranger was kept out. In fact the stranger is signed in and stays signed in. Wrong setup codes also appear as failed sign-ins, and as 'gesperrt', although the right code is never held up. Expected: the list says that someone who is signed in entered a wrong password.

**Evidence:** confirmed\_by\_experiment

scratch/j-events.ts: 'thief with a valid session guesses the old password 403 403 403 403 403 \| his session still works: 200'. The event list from /api/events then shows login\_blocked and five times login\_failed for 203.0.113.66, and nothing else about that address.

**Suggestion:** Use separate kinds of events for a refused password change and for a wrong setup code, with their own texts, and use login\_blocked only for logins.

**Second opinion (confirmed):** A stolen session creates no sign-in entry, so these attempts are the only trace of it, and the list describes them as a failed sign-in that was blocked. The owner would conclude that the stranger was kept out, while his session still works. A simple typing mistake by the owner when changing the password also appears as a failed sign-in. It is only a misleading label, the attempts themselves are limited correctly, so low is right.

**How it was checked:** Own script scratch/v/v9-events.ts against the real web process, with the German texts of the page. The guesses from 203.0.113.66 appear only as 'Anmeldung fehlgeschlagen' and 'Zu viele Versuche, vorerst gesperrt', and the session of the thief still answered 200. Wrong setup codes appear in the same way, and the right code worked afterwards.

</details>

<details>
<summary><b>10.</b> login_blocked is recorded several times for one lock, and the strangers' total is blamed on one address</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:203

**What happens:** Five wrong logins at the same moment from one address give five entries 'vorerst gesperrt' for a single lock, because all five are counted before the first result is known. When the total of 30 is reached, the entry names the address of the 30th stranger, even if it tried only once. Nothing says that all unknown addresses are locked now, so the owner cannot tell why a new device is refused.

**Evidence:** confirmed\_by\_experiment

scratch/f-clock.ts: five parallel attempts from 10.0.0.66 gave five pairs of login\_failed and login\_blocked. scratch/k-copy.ts: 30 strangers with one attempt each -&gt; 'login\_blocked address="203.0.113.129"'.

**Suggestion:** Decide while counting which attempt used up the limit, and record the lock only for that one. For the total of all strangers, use a separate kind of event that does not blame a single address.

**Second opinion (confirmed):** Both parts reproduce, but the effect is almost only cosmetic. The locks themselves are correct, and the named address really is locked at that moment. The comment on isUsedUp ('the attempt just taken was the last one allowed') is not true for attempts at the same moment. An owner on a new device gets no hint in the list that all unknown addresses are locked, only the document explains it. This is the least important finding of the thirteen.

**How it was checked:** Own script scratch/v/v9-events.ts against the real web process. Five wrong logins at the same moment gave 5 login\_failed and 5 login\_blocked, five one after the other gave 5 and 1. When the strangers' total was used up, the entry named 203.0.113.119, which had tried once.

**Suggestion of the second opinion:** The small half is enough: ask isUsedUp right after #take, before the first await, and pass the result to #wrong. Tested in scratch/v/mine: five at the same moment then give one entry. A separate kind of event for the strangers' total is optional.

</details>

<details>
<summary><b>11.</b> Locks follow the system clock: after a correction, 15 minutes can become a day</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/web/auth.ts:56

**What happens:** The server's clock is ahead, for example because of a wrong hardware clock, and is then set right by the time service. Wrong attempts made before that lie in the future and count until the clock has caught up. A known address, or all strangers together, stays locked for the size of the correction plus 15 minutes, unless the program is restarted. In the other direction, every jump forward by 15 minutes gives new attempts. Expected: 15 minutes are 15 minutes.

**Evidence:** confirmed\_by\_experiment

scratch/f-clock.ts, Auth with its own clock, one day ahead and then set back: 'right password from the known address: wait 87300s', '23 hours later: wait 4500s'. The jump forward follows from the filter in src/shared/throttle.ts, line 13, and was not tried.

**Suggestion:** Use a clock that only moves forward for the throttles, such as performance.now(), and keep Date.now for sessions and known addresses.

**Second opinion (confirmed):** The code does behave this way, and it breaks the promise of 15 minutes. It is very rare: the wrong attempts must be made while the clock is ahead, and the clock must then be set back by a large step. Nobody can trigger this from outside, and a restart ends the lock. A second clock is more than this needs.

**How it was checked:** Own script scratch/v/v7-clock.ts on the real Auth class with its own clock. After five wrong attempts and a correction by 1 hour the known address had to wait 4470 s, after a correction by 1 day 87270 s, and all strangers together 4500 s after 1 hour. A jump forward by 15 minutes gave new attempts at once. The one-line variant below was tested with scratch/v/v11-small.ts, and the guessing tests still pass with it.

**Suggestion of the second opinion:** One line in src/shared/throttle.ts, line 13: .filter((at) =&gt; Math.abs(now - at) &lt; this.windowMs). Attempts far in the future no longer count, a lock never lasts longer than 30 minutes, and small backward steps give no new attempts. No second clock has to be passed through Auth, and the limit for failed connections in the worker benefits as well.

</details>

<details>
<summary><b>12.</b> reset-login never appears in the log</summary>

**Place:** &lt;workspace&gt;/runde3-login/src/reset-login.ts:13

**What happens:** Section 5 of the security concept promises that sign-ins and changes are recorded on the page and in the log, and the page says older entries are in the log. reset-login opens the WebStore without a log, so login\_reset is only written to the database. The record that cannot be changed through the page lacks the most drastic event.

**Evidence:** confirmed\_by\_experiment

scratch/a-reset.ts runs reset-login while the program is running and then searches its log: 'log has login\_reset: false'. The page does list the event (test/sessions.test.ts, line 139).

**Suggestion:** Let the running web process write a log line when the account has disappeared, or correct the sentence in section 5: the reset is only on the page and in the output of the command.

**Second opinion (confirmed):** Section 5 says that changes are recorded on the page and in the log, and the reset is missing in the log. The practical effect is very small: only someone with access to the server can run the command, and that person could also edit the log. The page lists the event, and the log shows a second setup\_done as soon as the new account is created, which only a reset makes possible. This is mainly an inaccurate sentence.

**How it was checked:** scratch/v/v3-reset.ts ran the real command while the program was running and then listed all kinds of lines in its log: started, setup\_needed, setup\_done (twice), login\_ok, login\_failed, login\_blocked, but no login\_reset. src/reset-login.ts line 13 opens the WebStore without a log.

**Suggestion of the second opinion:** Only correct the sentence in section 5: the reset on the server appears in the list on the page and in the output of the command, but not in the program's log. Letting the web process watch for a vanished account would be extra code for very little benefit.

</details>

<details>
<summary><b>13.</b> The accepted limit in section 11 describes the lock as weaker than it is</summary>

**Place:** &lt;workspace&gt;/runde3-login/SICHERHEITSKONZEPT.md:138

**What happens:** The text says that someone sending wrong passwords can block new sign-ins for 15 minutes, for addresses from which nobody has signed in yet, and that the setup code is never affected. In fact one attempt per second keeps the block up without end, the rule means the last 30 days and not ever, and the sign-in that follows the setup is affected.

**Evidence:** confirmed\_by\_experiment

scratch/e2-human.ts, second part, 24 hours simulated with the Throttle class: one stranger's attempt per second, owner at a new address once a minute: 'owner got through 0 times, strangers' checked guesses 2880'. For the setup see scratch/z-setup-known.ts: setup 200, login 429.

**Suggestion:** Write that the block lasts as long as someone keeps sending, and that it concerns addresses without a sign-in in the last 30 days. The sentence about the setup code becomes true once the setup finding is fixed.

**Second opinion (confirmed):** The section is meant to state accepted risks honestly, and it understates this one. The block does not last 15 minutes but as long as someone keeps sending. 'Noch niemand angemeldet' also contradicts section 5 and the code, which both use 30 days. The sentence about the setup code is literally true, but the sign-in right after it can be refused. Only the text is wrong, so low is right.

**How it was checked:** scratch/v/v7-clock.ts on the real Auth class: 120 simulated minutes with one wrong login per second from changing networks. The owner at a new address with the right password got in 0 times in 119 tries, while the strangers had 240 checked guesses. scratch/v/v13-setup.ts against the real web process: first setup 200 during such a block, the sign-in after it 429. Compared with sections 5 and 11 and with KNOWN\_FOR in src/web/auth.ts.

</details>

## Keys

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A blank before or after a key in the address field gets past key\_misplaced, and the key goes to the name lookup | medium | confirmed as **low** |
| 2 | Neither document says that the key travels unencrypted to Radarr/Sonarr at every check when the address starts with http | medium | confirmed |
| 3 | 'So kann niemand einen gespeicherten Key an einen fremden Server umleiten' is false, and the known limit on the name service leaves out that the key is handed over | medium | confirmed as **low** |
| 4 | Closing the demo window leaves the database and its secret side by side in the temporary folder, including a key entered by hand | medium | confirmed as **low** |
| 5 | Deleted and replaced keys stay in worker.db-wal, on Windows even after Ctrl+C and a restart | low | confirmed |
| 6 | A long own key in the name field is not recognised, because the field cuts it off at 40 characters | low | confirmed |
| 7 | The check 'secret outside of the data folder' compares only text and lets a secret inside it pass | low | confirmed |
| 8 | The secret does not always lie outside of the project folder, and a backup of the user profile contains both | low | confirmed |
| 9 | 'Keine Telemetrie und keine Verbindungen außer zu den eingetragenen Apps' is not true for Bun itself | low | confirmed |
| 10 | If the worker is started directly, BUN\_CONFIG\_VERBOSE\_FETCH writes the key readably into its output | low | **rejected** |
| 11 | A new name given in the meantime is overwritten by a late answer | low | **rejected** |
| 12 | Whoever is signed in can blank words in the worker's log by entering them as an API key | low | **rejected** |
| 13 | The text for an unreadable key leads the owner to send the key to a changed address | low | confirmed |
| 14 | Known limit on wrong passwords: 'von denen sich noch niemand angemeldet hat' leaves out the 30 days | low | confirmed |
| 15 | If RETRIEVARR\_SECRET\_FILE names a folder, the program takes away the rights to that folder on Linux | low | confirmed |

<details>
<summary><b>1.</b> A blank before or after a key in the address field gets past key_misplaced, and the key goes to the name lookup</summary>

**Place:** src/worker/connections.ts:26

**What happens:** Someone adds an app, and the address field still holds the key of the other app (for example copied by double-click, so with a blank at the end), while a different key is in the key field. The page trims name and key but not the address (src/web/public/app.js:513-514). refuseMisplaced looks at the raw text, where the pattern only accepts the start, the end, '/' or ':' around the 32 digits. cleanAddress trims afterwards, so the bare key becomes the host name and is looked up. It should be refused before the lookup, as SICHERHEITSKONZEPT.md:80 promises ('lehnt Retrievarr die Eingabe ab, bevor es die Adresse nachschlägt'). If the same key is in both fields, it is caught.

**Evidence:** confirmed\_by\_experiment

scratch/misplaced.test.ts runs the whole program with a recorder in place of node:dns lookup, so nothing left the computer. Another key as the address: 'plain -&gt; key\_misplaced, looked up: -'. But 'blank after', 'blank before', 'tab after', 'newline after', 'nbsp after', 'KEY?' and 'KEY#' -&gt; 'no\_contact, looked up: &lt;KEY&gt;'. scratch/misplaced2.test.ts (probe that accepts everything): 'KEY.', '"KEY"', 'KEY,', 'apikey=KEY', 'KEY.local' and 'http://10.0.0.5:7878/KEY ' also pass and are stored readably in worker.db.

**Suggestion:** Call cleanAddress first and check its result as well: refuse if a host label or a path segment consists of 32 hexadecimal digits once surrounding punctuation is removed. Also trim url in app.js. Add the case with a blank to test/secrets.test.ts.

**Second opinion (confirmed as low):** The pattern is applied to the raw text, but the cleaned address is what gets looked up. A key of another app with a blank or tab around it is therefore looked up as a host name. That breaks SICHERHEITSKONZEPT.md:80, and the project's own list of mistakes in dev/prove-tests.ts covers exactly this protection. Low instead of medium, because three things must coincide: the key of another app in the address field, a blank next to it, and a different key in the key field. If the same key is in both fields, it is refused. Nothing ends up in files, log or answers.

**How it was checked:** Own test with the whole program and a recorder in place of the name lookup. Other key without a blank: key\_misplaced, no lookup. With a blank before or after, a tab, or http:// plus a blank: no\_contact, and the key was looked up. The same key in both fields with a blank: key\_misplaced. I read app.js and shared.js: the field is an ordinary text field, and url is sent untrimmed.

**Suggestion of the second opinion:** Smaller: apply the existing pattern to the cleaned address as well, i.e. \[url, cleanAddress(url) ?? ''\].some((text) =&gt; /(^\|\/)\[0-9a-f\]{32}\.?(\[:/\]\|$)/i.test(text)). There is no need to refuse every host label with 32 digits. In a corrected copy, blank, tab, '?', '#' and a trailing dot were all refused before the lookup, and the tests secrets and races still pass. Add the case with a blank to test/secrets.test.ts.

</details>

<details>
<summary><b>2.</b> Neither document says that the key travels unencrypted to Radarr/Sonarr at every check when the address starts with http</summary>

**Place:** SICHERHEITSKONZEPT.md:81

**What happens:** Radarr runs on another device and is entered as 10.0.0.5:7878, as the placeholder suggests. cleanAddress adds http:// (src/shared/address.ts:13). From then on the stored key goes readably through the home network with every request of every check, at least every six hours. An infected device in the home network, which section 1 names as an attacker, can read it. The text says 'Ohne HTTPS ist er in diesem Moment im Netzwerk lesbar', and README.md:56 says 'beim Eingeben'. Both speak only of the way from the browser and suggest a single moment. The warning in the form also only concerns the page itself. A public name typed without https:// gets the key in clear text at the very first attempt, even if that server would redirect to https.

**Evidence:** confirmed\_by\_experiment

scratch/wire.test.ts: typed '127.0.0.1:59264', stored as 'http://127.0.0.1:59264'. Raw bytes received by a plain TCP server during the next check: 'GET /api/v3/system/status HTTP/1.1 ... X-Api-Key: &lt;THE STORED KEY&gt;'. Neither SICHERHEITSKONZEPT.md nor README.md mentions this leg.

**Suggestion:** Add it to the known limits in section 11 and to 'Wo der API-Key liegt': with an http address on another device, the key is readable in the network at every check. Use https or run Retrievarr on the same device. Show a short note in the form when the address is http and not this computer.

**Second opinion (confirmed):** True, and it concerns the most common setup with Radarr on another device. The placeholder shows an address without a scheme, and http:// is added silently. From then on every request of every check carries the stored key readably. SICHERHEITSKONZEPT.md:81 speaks only of 'diesem Moment' of entering, README.md:56 only of 'beim Eingeben', and the known limits do not mention it. A public name typed without https:// gives the key away on the first attempt. That Radarr itself works this way is no fault of the program. But this is the one place where a stored key is regularly readable outside of the worker, so the owner has to know about it.

**How it was checked:** Own test with a plain TCP server as the app. Typed as 127.0.0.1:port, stored as http://127.0.0.1:port. Two later checks: 4 requests each, all 4 with the readable key. A server that only redirects to https: the page says no\_contact, but the key had already arrived in clear text. I searched all three documents for http, https and 'mitlesbar' and found no mention of this leg.

**Suggestion of the second opinion:** The additions to the documents are right. In the form, a fixed sentence under the address field is enough, for example 'Ohne https:// ist der API-Key bei jeder Prüfung im Netzwerk lesbar.' Logic that interprets the typed address in the browser is not needed.

</details>

<details>
<summary><b>3.</b> 'So kann niemand einen gespeicherten Key an einen fremden Server umleiten' is false, and the known limit on the name service leaves out that the key is handed over</summary>

**Place:** README.md:35

**What happens:** The key is bound to the text of the address, not to the server behind it. If another device takes over the name (router, DNS, DHCP) or the IP address, the worker sends it the stored key in the header at the next check. SICHERHEITSKONZEPT.md:140 describes only a visit to a blocked address as the consequence and ends with 'Von deren Antwort erfährt niemand etwas'. Whoever controls the name service of an http address actually gets the key itself. The last sentence also contradicts line 139: for stored connections the page names the reason (401/403 becomes key\_rejected, a closed port becomes unreachable).

**Evidence:** confirmed\_by\_experiment

scratch/wire.test.ts: connection stored, real server stopped, a foreign server started at the same address, scan.start. The foreign server received the stored key: 'contains the stored key in clear text: true'. With https and an unknown certificate no request arrives (scratch/more.test.ts D: 'requests that arrived: 0'), so https does protect.

**Suggestion:** README: 'So kann niemand über die Seite einen gespeicherten Key an eine andere Adresse umleiten.' Section 11: whoever controls the name service or takes over the address of the app receives the key with an http address; https prevents that. Correct the last sentence of line 140.

**Second opinion (confirmed as low):** The key is bound to the text of the address, not to the server behind it. Whoever takes over the name or the IP address of an http app receives the stored key at the next check. The 'niemand' in README.md:35 is therefore too absolute. SICHERHEITSKONZEPT.md:140 names only the smaller consequence and sounds reassuring. Its last sentence is also inexact, because the page shows the kind of error. Low instead of medium: it is a matter of wording, it needs an active takeover in the home network, and it has the same root as the finding about http. One paragraph can cover both.

**How it was checked:** Own test: connection stored, real server stopped, foreign server started at the same address, check started. The foreign server had the stored key. The page showed 'unreachable' without a server and 'key\_rejected' when the foreign one answered 401. Counter-check with a throwaway certificate unknown to the system: 0 requests arrived over https, 1 request with the key over http. So https does protect.

</details>

<details>
<summary><b>4.</b> Closing the demo window leaves the database and its secret side by side in the temporary folder, including a key entered by hand</summary>

**Place:** dev/demo.ts:44

**What happens:** The demo invites the user to connect an app by hand, and nothing prevents a real Radarr. The user then closes the console window with the X. Cleaning up only happens after 'await program.exited', so it never runs. retrievarr-demo-\* stays in TEMP with data/worker and secret/master.key together, and whoever reads this one folder can read the key. The comment in line 3 promises 'All data is deleted at the end'. With Ctrl+C the folder does disappear.

**Evidence:** confirmed\_by\_experiment

scratch/close.ts started dev/demo.ts in its own hidden console, connected an additional app and closed the window. Left behind: \[Sentence about the computer removed.\] Opened using only this folder: 'x http://127.0.0.1:57527 opened with the secret beside it: YES, the key of the app connected by hand'. It has already happened on this computer: \[Sentence about the computer removed.\]

**Suggestion:** At the start of the demo, remove older retrievarr-demo-\* folders and also clean up on SIGHUP. State on the screen that only the invented apps belong in the demo.

**Second opinion (confirmed as low):** Confirmed, and it happens more often than reported: Ctrl+C also left the folder behind in 4 of my 8 rounds, with an EBUSY error on the screen. The cause is dev/demo.ts:44. Bun 1.4.5 ignores maxRetries and retryDelay in rmSync and gives up at once while the ending processes still hold the database. Low instead of medium: the keys of the demo apps are invented, only someone who enters a real key in the demo is affected, and the temporary folder is as private as the rest of the user profile.

**How it was checked:** Ran the demo in its own hidden console and connected an app by hand. Window closed: data/worker and secret/master.key stayed, and the key entered by hand could be opened with them. Ctrl+C, 8 rounds: folder gone 4 times, left behind 4 times. Separate test: rmSync with maxRetries 10 gave up after 1 ms with EBUSY. \[Sentence about the computer removed.\] four demo folders exist, one in the current layout and three in an older one that also contain radarr.key and sonarr.key. A wildcard delete in my own, still empty scratch folder was blocked by the safety check. I left it out, and nothing needed deleting.

**Suggestion of the second opinion:** Delete in an own loop: try rmSync, on an error wait 100 ms with Bun.sleep, up to about 4 seconds. Also call end on SIGHUP, which Bun does receive on Windows when the window is closed, with almost 5 seconds left. Tested in a copy: 3 times Ctrl+C and 2 times window closed, no database and no secret left. At the start, only remove older retrievarr-demo-\* folders that are at least a day old, so that a second running demo is not damaged.

</details>

<details>
<summary><b>5.</b> Deleted and replaced keys stay in worker.db-wal, on Windows even after Ctrl+C and a restart</summary>

**Place:** src/worker/store.ts:59

**What happens:** The user deletes a connection. The page says 'Retrievarr vergisst Adresse, API-Key und Ergebnis' (src/web/public/words.js:206). secure\_delete only cleans the new page; the old pages stay in the WAL file until an orderly close. On Windows that does not happen when the program is ended in the usual way, because start.ts ends the worker hard. Whoever later gets the data folder and the secret can still open the deleted key. It is encrypted, so this only matters together with the secret.

**Evidence:** confirmed\_by\_experiment

scratch/wal.ts: 'running, after deleting: worker.db-wal, old sealed keys found: 2 of 2'. After a hard end and during the next run still '2 of 2'; after an orderly close 0. scratch/ctrlc.ts (real Ctrl+C in its own console, three rounds): worker.db-wal left behind each time. scratch/open-left.ts: 'connections in the database: 0, deleted ones found in the WAL: 1, opened with the secret: 53a4… (32 characters)'.

**Suggestion:** Run PRAGMA wal\_checkpoint(TRUNCATE) after add, replace and remove, and once when opening. Tested in scratch/more.test.ts G: afterwards the deleted sealed key is in no file any more.

**Second opinion (confirmed):** Confirmed. After deleting, the page says 'Retrievarr vergisst Adresse, API-Key und Ergebnis', but the sealed key stays in the side file of the database. On Windows it also survives Ctrl+C and the next start, because start.ts ends the worker hard before it can close the database. It is encrypted, so it only matters to someone who also has the secret. Low is right.

**How it was checked:** Ran src/start.ts in its own console, connected an app, deleted it and sent a real Ctrl+C, three rounds. Each time worker.db-wal stayed, the database held no connection, and the deleted key could be opened with the secret. Opened one of these folders again as at the next start: the key was still there, also after saving settings. It was gone only after an orderly close.

**Suggestion of the second opinion:** Smaller: in src/worker/store.ts:23 use PRAGMA journal\_mode = DELETE instead of WAL. Only the worker opens this database, so WAL brings nothing here. Tested: after replacing and deleting, no old key is in any file while the program is still running, and opening a folder with an old side file removes that file. In a copy with this change the tests secrets, races, robust and flow pass.

</details>

<details>
<summary><b>6.</b> A long own key in the name field is not recognised, because the field cuts it off at 40 characters</summary>

**Place:** src/worker/connections.ts:25

**What happens:** Keys of up to 128 characters are accepted, but the name field allows 40 (app.js:483). Someone with a self-chosen key of 48 letters and digits pastes it into the name field by mistake and then into the key field. The browser cuts the name to 40 characters. 'typed.includes(key)' is then false and the pattern for 32 hexadecimal digits does not match. 40 of 48 characters end up readable in both databases, the log, the event list and the page. Keys of another app that are not 32 hexadecimal digits are not recognised in the name either. The sentence 'Steht dort versehentlich ein Key, lehnt Retrievarr die Eingabe ab' (SICHERHEITSKONZEPT.md:80) is therefore too absolute.

**Evidence:** confirmed\_by\_experiment

scratch/cut.test.ts: 'key has 48 characters, answer: 200'; '40 of 48 characters readable in: worker.db true \| web.db true \| log true \| event list true \| page (overview) true'. scratch/misplaced2.test.ts: another app's 20-character key as the name is 'STORED, readable in files: true'.

**Suggestion:** Also refuse when the key contains the name, or when both share a run of 12 or more characters. State in the document that only the usual keys with 32 hexadecimal digits and the key typed at the same time are recognised.

**Second opinion (confirmed):** The facts are right, and the sentence in SICHERHEITSKONZEPT.md:80 is too absolute. It needs a rare case: a self-chosen key of more than 40 characters that is not hexadecimal, pasted into the name field by mistake and saved unnoticed. The usual keys and own keys of up to 40 characters are recognised. An unusual key of another app is also accepted as a name.

**How it was checked:** Own test with the whole program, name cut to 40 characters: 32 hex, 64 hex, 32 and 40 letters and digits were refused. With 48 letters and digits it was stored, with 40 of 48 characters readable in files and log. Another app's key of 20 or 32 letters and digits as the name was also stored readably.

**Suggestion of the second opinion:** The first half of the proposed fix is wrong. 'Refuse when the key contains the name' would hit harmless names: in 20,000 random keys, 11 % contained 'de' and 87 % contained '4'. Use only the second half, refusing when name and key share a run of at least 12 characters, and complete the sentence in the document.

</details>

<details>
<summary><b>7.</b> The check 'secret outside of the data folder' compares only text and lets a secret inside it pass</summary>

**Place:** src/shared/config.ts:88

**What happens:** The data folder is given through a link (symlink or junction) and the secret by its real path, or the file or folder name begins with two dots. The program starts and writes the secret into the data folder, so a copy of that folder is enough to read the keys. SICHERHEITSKONZEPT.md:78 says 'Liegt es im Datenordner, startet das Programm nicht'.

**Evidence:** confirmed\_by\_experiment

scratch/place.ts: 'inside (control): refused', but 'data through a link, secret by its real path: ACCEPTED', 'data by its real path, secret through the link: ACCEPTED', 'name begins with two dots: ACCEPTED'. scratch/inside.ts with the real worker: 'worker started ... secret written: true'; the data folder then contains \["..secret", "master.key", "worker"\].

**Suggestion:** Resolve both paths with realpathSync (for missing parts, the nearest existing parent) and treat only fromData === '..' or a start with '..' plus the separator as outside.

**Second opinion (confirmed):** SICHERHEITSKONZEPT.md:78 promises that the program does not start in this case, and the check can be passed. It needs an unusual setup: the data folder given through a link and the secret by its real path or the other way round, or a name that begins with two dots. This is a safety net against an own mistake, not a way in for an attacker, so low is right.

**How it was checked:** Own test with a real junction and readWorkerConfig. Plainly inside: refused. Data by link and secret by real path: accepted. The other way round: accepted. Folder '..secret' inside the data folder: accepted. Folder '.secret' inside: refused.

</details>

<details>
<summary><b>8.</b> The secret does not always lie outside of the project folder, and a backup of the user profile contains both</summary>

**Place:** README.md:31

**What happens:**

1. Someone clones the project to \~/.retrievarr, a common place for such tools. Then \~/.retrievarr/master.key lies in the project folder next to data/, and a copy of the project folder contains both. The README says 'also weder im Datenordner noch im Projektordner. Eine Kopie davon genügt deshalb nicht', and SICHERHEITSKONZEPT.md:78 says the same. 2. README.md:71 advises Windows users to put the folder into the user profile, where the secret also lies. Every ordinary backup of the profile then holds both, which line 32 warns against without mentioning this case.

**Evidence:** confirmed\_by\_experiment

config.ts copied to scratch/home2/.retrievarr with USERPROFILE=scratch/home2, output of readWorkerConfig: project folder '…\home2\.retrievarr', data folder '…\home2\.retrievarr\data\worker', secret file '…\home2\.retrievarr\master.key'. No error and no warning. The second case follows from README.md:31, 32 and 71 together.

**Suggestion:** Refuse the start if the default secret file would lie inside PROJECT. Add to README.md:32 that a backup of the whole user folder contains both, and that one of them should be left out.

**Second opinion (confirmed):** If the project lies in \~/.retrievarr, the default secret lands in the project folder next to data. README.md:31 is then false, and nothing warns. That place is unusual, but the check is cheap. The second part follows from the README's own advice: on Windows, project and secret both lie in the user profile, so a backup of the whole profile holds both. README.md:32 warns in general but does not name this case.

**How it was checked:** Copied src to a test home folder under .retrievarr and read only the settings: project folder, data folder and secret file all lay in \~/.retrievarr, without an error. Nothing was started or written there. I read README.md lines 31, 32 and 71 for the second part.

</details>

<details>
<summary><b>9.</b> 'Keine Telemetrie und keine Verbindungen außer zu den eingetragenen Apps' is not true for Bun itself</summary>

**Place:** SICHERHEITSKONZEPT.md:73

**What happens:** If Bun crashes on Windows or macOS, it uploads an anonymous crash report to bun.report by default. bunfig.toml does not turn this off. Users who have turned it off in their environment lose that choice, because start.ts passes neither DO\_NOT\_TRACK nor BUN\_ENABLE\_CRASH\_REPORTING to the two processes.

**Evidence:** plausible\_from\_reading

bun.com/docs/runtime/environment-variables: uploads of crash reports to bun.report are enabled by default on macOS and Windows; bun.com/docs/runtime/bunfig: telemetry is enabled by default and currently controls crash reports. bunfig.toml has no telemetry entry. scratch/env.ts: splitEnvironment({DO\_NOT\_TRACK:'1', BUN\_ENABLE\_CRASH\_REPORTING:'0', ...}) returns only PATH and RETRIEVARR\_PORT for both processes. I did not trigger a real crash, so as not to send anything.

**Suggestion:** Set telemetry = false in bunfig.toml and always pass DO\_NOT\_TRACK=1 and BUN\_ENABLE\_CRASH\_REPORTING=0 to both processes in start.ts.

**Second opinion (confirmed):** If Bun itself crashes on Windows or macOS, it sends a report to bun.report by default. bunfig.toml does not turn this off, and start.ts does not pass on a user's DO\_NOT\_TRACK. So the sentence is wrong in this rare case. The report contains version, platform and addresses in Bun's program code, no environment values and no full paths. I see no way for an API key to get into it.

**How it was checked:** Read Bun's documentation and, through a page summary, the source of version 1.4.5 (src/crash\_handler/lib.rs): on by default on macOS and Windows, off with DO\_NOT\_TRACK or telemetry = false. Own call of splitEnvironment: DO\_NOT\_TRACK reaches neither process. I did not trigger a crash, so that nothing is sent.

**Suggestion of the second opinion:** telemetry = false in bunfig.toml is enough. Both processes start in the project folder and read that file, and start.ts already drops BUN\_ENABLE\_CRASH\_REPORTING, which would take precedence. Extra variables in splitEnvironment would only break the test that lists exactly what each process gets.

</details>

<details>
<summary><b>10.</b> If the worker is started directly, BUN_CONFIG_VERBOSE_FETCH writes the key readably into its output</summary>

**Place:** src/shared/boot.ts:9

**What happens:** The worker is started on its own, as planned for two containers, and the environment contains Bun's debugging variable BUN\_CONFIG\_VERBOSE\_FETCH. Bun then prints every request with all headers to stderr, past the program's own log and its redaction. boot already removes proxy variables for the same reason, but not this one. 'Kein Log enthält sie' (section 2) and README.md:34 are then false. 'bun run start' is not affected, because it does not pass the variable on.

**Evidence:** confirmed\_by\_experiment

scratch/direct.ts with src/worker/main.ts and BUN\_CONFIG\_VERBOSE\_FETCH=curl: 'key readable in the output of the worker: true', line: curl --http1.1 "http://127.0.0.1:57450/api/v3/system/status" ... -H "X-Api-Key: &lt;KEY&gt;". The same with the value true. scratch/whole.ts with src/start.ts and the same variable: no key in the output.

**Suggestion:** Set process.env.BUN\_CONFIG\_VERBOSE\_FETCH = '0' in boot before the first request, or refuse to start if it is set. scratch/verbose.ts shows that setting '0' works, while deleting the variable at run time does not.

**Second opinion (rejected):** The output is as described, but nobody gets there in version 0.1 by following the instructions. The README offers only 'bun run start', and there the variable has no effect. The operator would have to start an internal script by hand and also switch on Bun's own debugging output, whose purpose is to print all headers. When separate containers come, one line in boot.ts would be a sensible precaution.

**How it was checked:** Own test. Worker started alone without the variable: 0 lines with the key. With 'curl': 10 lines, with '1': 5 lines. The whole program through src/start.ts with the same variable: connection created, 0 lines with the key.

</details>

<details>
<summary><b>11.</b> A new name given in the meantime is overwritten by a late answer</summary>

**Place:** src/worker/store.ts:54

**What happens:** In one window a connection is saved with its key and the app answers slowly. In a second window the same connection is renamed, which works at once. When the late answer arrives, the old name from the first window replaces the new one. The comment in connections.ts:87 says 'What was deleted or changed in the meantime stays that way'. replace only compares the sealed key, and renaming does not change it.

**Evidence:** confirmed\_by\_experiment

scratch/misc.test.ts B: 'rename in between: 200', 'late change: 200 name now: spaet', although 'neu' had been saved in between. Expected: 409 changed\_meanwhile.

**Suggestion:** Also compare the old name and address in the WHERE clause (AND name = $oldName AND url = $oldUrl).

**Second opinion (rejected):** The sequence is right, but the effect does not matter. There is only one account, so the owner would have to re-enter the key in one window and rename the same connection in another within the few seconds an answer takes. Only the display name is affected. Address and key stay correct, and both changes are in the event list. No document promises otherwise, only a comment in the code, and the comment in store.ts says exactly which changes count: deleted or got another key.

**How it was checked:** Own test with a delayed answer: the rename in the second window returned 200, the late change of the first window returned 200, and the name was then the one from the first window. The event list showed both names.

**Suggestion of the second opinion:** If it is changed at all, not with 409: that would throw away a key that was just typed and checked, only because of a name. Better keep both in the SQL: name = CASE WHEN name = $oldName THEN $name ELSE name END.

</details>

<details>
<summary><b>12.</b> Whoever is signed in can blank words in the worker's log by entering them as an API key</summary>

**Place:** src/worker/connections.ts:53

**What happens:** keepOutOfLog registers whatever was typed before anything is checked. The word connection\_deleted has the permitted form of a key. Someone with a stolen session sends connections.create with an invalid address and this 'key'. That causes no log line and does not count as a failed attempt. From then on the worker writes '\[hidden\]' instead of the event. SICHERHEITSKONZEPT.md:72 says 'Aus dem Log kann über die Seite niemand etwas entfernen'. The matching line of the web process, with name and network address, stays intact in the real program, because it is a separate process.

**Evidence:** confirmed\_by\_experiment

scratch/misc.test.ts A: answer '409 {"error":"bad\_address"}', 'new log lines because of that: 0'. Before: 'worker connection\_deleted connection="c-23d37bddb54d"'. Afterwards: 'worker \[hidden\] connection="c-8cdd1ccff5ff"' for both creating and deleting. The test runs both parts in one process; with src/start.ts only the worker's lines are affected.

**Suggestion:** Redact only the values of the fields, not the event name, and register a key only after the address has been accepted.

**Second opinion (rejected):** The word can be blanked, but nothing is lost. In the real program the web process writes the same event about a millisecond later with event name, network address and connection name, and that line cannot be influenced this way. The event list on the page is complete as well. The promise that nobody can remove anything from the log through the page holds in substance. Without such a second line, only diagnostic words such as evaluation\_crashed or unexpected\_answer could be blanked.

**How it was checked:** Started the real program with both processes and entered six log words as keys, each time with an invalid address. Then created and deleted a connection. The worker lines read '\[hidden\]' with the connection id. The web lines read connection\_created and connection\_deleted with address and name in full. The event list showed both.

**Suggestion of the second opinion:** If wanted as a precaution: redact only the fields, not the event name. The second half of the proposal does not help, because an accepted but unreachable address would register the word just the same.

</details>

<details>
<summary><b>13.</b> The text for an unreadable key leads the owner to send the key to a changed address</summary>

**Place:** src/web/public/words.js:92

**What happens:** Someone with write access to the data folder but without the secret (for example on a network share) replaces the address in worker.db. The stored key rightly no longer opens. The page then says 'Der gespeicherte API-Key lässt sich nicht mehr öffnen. Bitte trage ihn unter „Verbindungen“ neu ein.' The form is already filled with the foreign address, and only the key is missing. Whoever follows the text sends the key to the attacker. The page should mention that the address may have been changed.

**Evidence:** confirmed\_by\_experiment

scratch/more.test.ts F: 'page says: key\_unreadable \| the trap has seen so far: 0'; after connections.update with the displayed name, the displayed address and the real key: 'the trap has the real key: true'.

**Suggestion:** Extend the text in both languages: 'Prüfe dabei zuerst die Adresse. Vielleicht wurde sie geändert.'

**Second opinion (confirmed):** The encryption binds the key to the address for exactly this attacker, someone who can write to the database but does not have the secret. The text on the page then asks only for the key, while the form is already filled with the foreign address. Whoever follows it hands the key over. The project's own test describes the way out as entering address and key again, but the text mentions only the key. Low, because the attacker needs write access to the data folder and the address is visible right above the key field.

**How it was checked:** Own test: address changed in the database, check started. The page reports key\_unreadable and shows the foreign address, and the trap had received 0 requests. After saving with the displayed name, the displayed address and the real key, the trap had the real key, although the page answered no\_contact. I read the text in words.js and the prefilled form in app.js.

</details>

<details>
<summary><b>14.</b> Known limit on wrong passwords: 'von denen sich noch niemand angemeldet hat' leaves out the 30 days</summary>

**Place:** SICHERHEITSKONZEPT.md:138

**What happens:** The owner signed in from his address before, but more than 30 days ago. Strangers use up the 30 attempts for unknown addresses. The owner is then locked out from his own, previously used address for 15 minutes. According to the text this can only happen to addresses from which nobody has ever signed in. Section 5 (line 70) states the 30 days correctly.

**Evidence:** confirmed\_by\_experiment

scratch/misc.test.ts C: one successful login from 10.0.0.1, clock moved on by KNOWN\_FOR plus one minute, 30 wrong attempts from other addresses, then the right password from 10.0.0.1: {"failed":"wait","seconds":900}.

**Suggestion:** Write '… für Adressen, von denen sich in den letzten 30 Tagen niemand angemeldet hat'.

**Second opinion (confirmed):** This is purely a matter of wording, but the sentence in the list of limits is wrong. The rule itself is deliberate and correctly described in section 5 (line 70). Adding the 30 days to line 138 is enough.

**How it was checked:** Own test, each case with its own database: one login from an address, then 30 wrong attempts from other addresses. Last login 29 days ago: the owner gets in. Last login 31 days ago: the right password is held up for 900 seconds.

</details>

<details>
<summary><b>15.</b> If RETRIEVARR_SECRET_FILE names a folder, the program takes away the rights to that folder on Linux</summary>

**Place:** src/worker/vault.ts:26

**What happens:** Someone enters the folder instead of the file, for example /home/me/keys or even the home folder. The path exists, so Vault.open calls privateFile, which sets the rights to 0600. Without the x right nobody can enter the folder any more. Only then does reading fail with 'EISDIR', and the folder stays unusable. No key becomes readable this way.

**Evidence:** plausible\_from\_reading

vault.ts:22-27 and guard.ts:21-29 and 40-44: no check whether the path is a file. Simulated with Linux rights (scratch/cut.test.ts): 'chmod 600 /home/me/keys (a folder, 0755)'. On Windows, without this chmod, the start ends with 'Start failed: Error: EISDIR: illegal operation on a directory, read'.

**Suggestion:** Before privateFile, check statSync(file).isFile() and otherwise stop with a StartError that names the path.

**Second opinion (confirmed):** The path exists, so privateFile runs before anyone checks that it is a file, and it sets the folder to 0600. Without the x right the folder can no longer be entered, and only then does reading fail. For a home folder with the usual 0755 that would be a nasty result of a simple mix-up. It can be repaired with one chmod, no key becomes readable, and a folder that is already private at 0700 is not touched.

**How it was checked:** Ran the real Vault.open with three folders, simulating Linux rights and only recording chmod: 0755 and 0750 became 0600, 0700 stayed as it was, and each time it then ended with EISDIR. I could not try it on a real Linux. The order of the calls in vault.ts:21-27 and guard.ts:21-29 is clear.

</details>

## Access to the apps

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Titles that are slow to compare block the worker for minutes: every page fails and the connection can no longer be removed on the page | medium | confirmed |
| 2 | Cut-off texts keep the whole original in memory, so a hostile app can fill the memory far below the item limit | medium | confirmed |
| 3 | The language comparison for the hints blocks the worker for up to minutes, so start page and hints fail for all apps | medium | confirmed as **low** |
| 4 | The limit of 100 MB per list shuts out real large Radarr libraries completely, from roughly 16,000 movies on | low | confirmed |
| 5 | A valid score above one billion in any profile makes the whole app unreadable | low | confirmed |

<details>
<summary><b>1.</b> Titles that are slow to compare block the worker for minutes: every page fails and the connection can no longer be removed on the page</summary>

**Place:** src/worker/plan.ts:95

**What happens:** A connected Radarr that is broken, taken over or impersonated in the home network sends about 25,000 to 40,000 monitored movies without dates. Their titles are 95-99 times U+0301 followed by 95-99 times U+0316 (accents in the wrong order). The movie list has only 12 to 19 MB, so every limit is respected. With equal dates, longestWaiting falls through to title.localeCompare, which costs a multiple for such text. Each 'overview' command rebuilds the plan and blocks the worker for longer than the 20 s that WorkerClient waits. The pages overview, plan, open items and connections all start with 'overview' (app.js 155, 255, 312, 439), so all of them only show 'does not answer', also for the healthy apps, and the remove button never appears. A restart does not help, because the list is read again at once. The way out is to switch off the hostile app and restart, or to edit the database. evaluate() in handlers.ts is meant to prevent exactly this, but it only catches errors, not slowness. The line for 16/17 in section 11 of SICHERHEITSKONZEPT.md ('machen keine Seite unbrauchbar') is therefore not true yet. Expected: such a library costs about as much as any other. The same comparison in handlers.ts:110 blocks when someone opens the open items of that app.

**Evidence:** confirmed\_by\_experiment

scratch/sort.ts, buildPlan with 5,000 titles: ordinary titles 18 ms, accents in the wrong order 4,067 ms (about 233 s extrapolated to 200,000 items). End to end with the real src/worker/main.ts and the real WorkerClient: scratch/e2e-sort.ts with 25,000 items (12.1 MB): overview 18,884 ms, the next one WorkerGone after 20,001 ms, hints sent at the same time also WorkerGone. scratch/e2e-sort2.ts with 40,000 items (19.4 MB) after a restart: 'hostile list read 0.4 s after the start', then overview WorkerGone 20,000 ms, overview WorkerGone 20,001 ms, hints WorkerGone 20,001 ms. That the page then shows no remove button is from reading app.js; no browser was used.

**Suggestion:** In plan.ts:95 the title is only a tie-break: compare with &lt; and &gt; instead of localeCompare. Tried in the copy: the 40,000 case then answers overview in 107 ms, and the arr, library, robust and plan tests still pass (47). In handlers.ts:110 sort by a key that is computed once per title and compared with &lt;, for example title.slice(0, 60).normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase(): 165 ms plus 17 ms for 200,000 such titles. Cut before normalizing, because normalizing 60,000 accents took 16.7 s. Add one such library to robust.test.ts.

**Second opinion (confirmed):** I could not refute it. With 40,000 movies (19.4 MB, all limits respected) the start page and the connections page showed only 'does not answer' and 'Try again' after 20 s. There was no Delete button, and the healthy app was hidden too. A restart with the hostile app still running did not help, because its list was read again after 0.5 s. With that app switched off and the program restarted, the Delete button came back.

This breaks the written promise for 16/17 in section 11 and the purpose stated above evaluate(). It is not among the accepted limits. Medium is fair: it needs a hostile connected app and leaks nothing, but the page offers no way out.

Corrections to the finding:
- 30,000 such titles took about 17.5 s here, and the pages still loaded. The threshold depends on the load of the computer.
- With 149+149 accents about 16,000 titles should be enough (extrapolated from 7 to 9 s for 6,000).
- 'Every page' is too strong. Account and settings still opened in the 30,000 run, and the hints command does not sort titles.

**How it was checked:** I wrote my own rig: the real src/worker/main.ts as a separate process, the real web server, and the real app.js in a small self-written DOM. I ran it with 40,000 and 30,000 titles, after a restart with the hostile app on, and after a restart with it off. Separately I measured the comparison: about 75 to 100 microseconds each, against 0.2 to 0.4 for ordinary titles. In a patched copy the connections page answered in 101 ms, and the plan, library and robust tests passed.

**Suggestion of the second opinion:** The change in plan.ts is right as proposed. In handlers.ts the short key alone is not enough: two series with the same key get their episodes mixed. I saw this with 'Shogun' and 'Shōgun', and with two titles that share their first 60 characters. Add the full title as second criterion before season and episode: \|\| (a.title &lt; b.title ? -1 : a.title &gt; b.title ? 1 : 0). In that test the order was then the same as today. 200,000 worst-case titles took 579 ms for the plan and 807 ms for the open items.

</details>

<details>
<summary><b>2.</b> Cut-off texts keep the whole original in memory, so a hostile app can fill the memory far below the item limit</summary>

**Place:** src/shared/schema.ts:42

**What happens:** clip() uses v.slice(0, max). In Bun the short text only points into the long one and keeps it alive. A connected Sonarr sends episodes whose title has 980,000 characters. Each item is below 1,000,000 characters and each list below 100 MB. 300 characters per episode are meant to stay, but about 1 MB stays. 200,000 allowed items would be about 200 GB, so the limit does not protect. The worker grows until the system ends it. start.ts then ends the whole program, and at the next start all apps are read again at once, so it repeats. Expected: only the cut-off text stays in memory.

**Evidence:** confirmed\_by\_experiment

scratch/clip.ts: 300 texts cut to 300 characters keep +300 MB, 600 texts +599 MB. The same traffic with the long text in an unused field: +1 MB. scratch/e2e-memory.ts with the real worker, 90 episodes and 88 MB per list: 282 MB after 1 s, 1,290 MB after 6.5 s, 2,504 MB after 12.8 s with 16 lists asked for (at most 1,440 episodes). My watchdog ended the process there, so the real out-of-memory end was not observed. Control run with the same traffic and the long text in an unused field: peak 222 MB after 32 lists. Separate remark: even without this effect the accepted fields are generous. 45,000 files with 100 languages and 1,000 characters of audio text each took 1,125 MB (scratch/e2e-hints.ts), which extrapolates to about 4.7 GB for 200,000.

**Suggestion:** Make a real copy when something is cut: typeof v !== 'string' ? fail(at) : v.length &lt;= max ? v : Buffer.from(v.slice(0, max), 'utf16le').toString('utf16le'). Tried in the copy: the same attack stays at a peak of 200 MB, and the four test files pass. In addition keep fewer languages and tracks per file, for example at most 30 different ones each.

**Second opinion (confirmed):** Confirmed. 400 texts cut to 300 characters by the real clip() kept 395 MB, and sorting or printing them did not free it. The real worker reached 2,202 MB after 23.8 s with at most 2,280 of the 200,000 allowed episodes. The same traffic with the long text in an unused field peaked at 145 MB. So the limits for items and bytes do not limit memory, although the comment in arr.ts names exactly that as the goal. When the worker process ends, src/start.ts ends the whole program with code 1.

Medium is fair, because this can use up the memory of the whole computer and not only stop Retrievarr. One mitigating fact is missing in the finding: while the memory grows, the pages still work. I could delete the connection on the page, and the worker went back to 53 MB. Ordinary libraries are not affected, because their titles are not cut. I stopped at 2.2 GB, so the real out-of-memory end was not observed.

**How it was checked:** My own scripts: clip() in isolation with one process per variant, then the real worker with a hostile Sonarr sending 93 MB per list. Memory was read from outside with tasklist, plus a control run and a removal during growth. With the proposed copy the same attack peaked at 132 MB. I also ended the worker under src/start.ts to see the program stop. The side remark is right too: 60,000 files with 100 languages and 250 codes held about 1.85 GB, which extrapolates to about 6 GB for 200,000.

**Suggestion of the second opinion:** The real copy in clip() is right and enough for this finding. Do not simply cut the audio list to 30 entries, as suggested in addition: with 31 tracks and German last, storedButNotHeard then wrongly reports German as missing. If the number of tracks is limited, treat a longer list as 'cannot be decided' (null). Limiting only the stored languages is harmless.

</details>

<details>
<summary><b>3.</b> The language comparison for the hints blocks the worker for up to minutes, so start page and hints fail for all apps</summary>

**Place:** src/worker/languages.ts:80

**What happens:** A hostile app sends files with 100 times the language 'Chinese' and 250 different three-letter audio codes, all within the limits. storedButNotHeard then compares 100 x 4 x 250 texts for every file, and this is repeated for every 'hints' command. From about 40,000 files on, the command takes longer than 20 s. The hints page fails for all connected apps, and so does the start page, because it waits for overview and hints together (app.js:155). Each visit blocks all other commands for that time. Unlike with the titles, the connection can still be removed on the connections page once the block is over. Expected: one library cannot take the hints away from the others.

**Evidence:** confirmed\_by\_experiment

scratch/hintcost.ts: findHints for 2,000 such files 1,059 ms, about 106 s extrapolated to 200,000. scratch/e2e-hints.ts with the real worker, a healthy app and 45,000 such files (22 % of what is accepted, read in 8 s): 'start page: overview 13 ms ok', 'start page: hints 20000 ms WorkerGone', and the overview sent right afterwards had to wait another 4,639 ms.

**Suggestion:** const heard = new Set(audio); return \[...new Set(stored)\].filter((name) =&gt; CODES\[name\] &amp;&amp; !CODES\[name\].some((code) =&gt; heard.has(code))). Tried in the copy: 43 ms instead of 1,059 ms for 2,000 files, tests still pass.

**Second opinion (confirmed as low):** The effect is confirmed. With 60,000 such files (192 MB sent) the start page and the hints page failed after 20 s, also for the healthy app. One hints command took between 19 and 47 s for 55,000 files, depending on the run. Commands the page has given up on are still calculated to the end, so further visits queue up.

I lower the severity because the user can solve it on the page, without a restart and without touching the other app. Plan and connections worked again as soon as the block was over, and the removal was carried out. In two of four runs the first attempt to delete ran into the 20 s limit, so a second try may be needed. The attack also needs roughly 40,000 to 55,000 prepared files, for which the worker already holds 1.6 to 1.9 GB.

**How it was checked:** My own measurement of storedButNotHeard: 343 microseconds per hostile file, against 1.5 for a real one. Then four runs through the real worker, partly with a heartbeat and a log of each command, which showed that every command ran only once. Three of them went through the real pages. With the proposed change the start page came up normally and the hints page took 1.4 s for 60,000 files. The library, plan and robust tests passed.

</details>

<details>
<summary><b>4.</b> The limit of 100 MB per list shuts out real large Radarr libraries completely, from roughly 16,000 movies on</summary>

**Place:** src/worker/arr.ts:50

**What happens:** Someone with a large collection connects Radarr. Radarr sends all movies in one answer without paging, indented and with descriptions, pictures, keywords and the file of each movie. Above 100 MB the check ends with 'too\_large'. Nothing is shown for this app at all, and the user cannot do anything about it. The comment at library.ts:50 calls 200,000 items several times what the largest collections have, but for movies the byte limit already applies at less than a tenth of that. Sonarr is not affected, because it is read series by series.

**Evidence:** confirmed\_by\_experiment

scratch/large.ts and scratch/large2.ts with invented movies: 16,000 movies with file = 98.2 MB (6,136 bytes each) are read in 3.1 s with +45 MB memory. 25,000 movies without file = 112.1 MB (4,485 bytes each) end with 'ArrError too\_large after 1821 ms'. The size per movie comes from my invented sample and was not measured on a real Radarr. The public Radarr source shows that GET /movie has no paging, that the MovieFile is set in the list and that the output is indented (WriteIndented = true).

**Suggestion:** Raise LONG.bytes for lists, for example to 400 MB. Memory no longer depends on it since the list is read item by item (after the fix in clip), and the limits for item size, number of items and time stay. At least correct the comment at library.ts:50 and name the limit in the README.

**Second opinion (confirmed):** Confirmed, and the estimated size per movie holds up against real data. A saved real Radarr list has &lt;number&gt; bytes per movie on average when indented: &lt;number&gt; with a file and &lt;number&gt; without. The limit is therefore reached at about &lt;number&gt; movies for that mix, and already at about 12,700 if every movie has a file.

In the program, 12,500 movies of 7,900 bytes were read. 13,000 ended with too\_large, and the page showed nothing for that app except that the answer was unusually large. This contradicts the comment at library.ts:50 and is not named as a limit in the README or the security concept. Few people have that many movies, but they exist: one Plex forum user reports 26,840. Low is right.

**How it was checked:** I computed only counts and averages from the saved movie list in the scratchpad, no content. Then I ran invented movies of that size through the real worker and page, just below and above the limit. Public Radarr source: GET /movie has no paging, All() fills the file and the alternative titles, and WriteIndented is true. With 400 MB as the limit, 45,000 movies (355 MB) were read in 3.7 s, other commands answered within 65 ms, and the 14 arr tests passed.

</details>

<details>
<summary><b>5.</b> A valid score above one billion in any profile makes the whole app unreadable</summary>

**Place:** src/worker/library.ts:69

**What happens:** In Radarr or Sonarr someone enters a very high target score, for example 2147483647 for 'never stop upgrading'. The apps store scores as 32-bit numbers, so this is valid there. Retrievarr only accepts up to 1,000,000,000 and refuses the complete library, even if no movie uses this profile. The message then says that the address may lead to another program or a login page, which points in the wrong direction. The same limit applies to minFormatScore (line 68) and customFormatScore (line 77).

**Evidence:** confirmed\_by\_experiment

scratch/rest.ts with a second profile that no movie uses: cutoffFormatScore 1000000000 'ok 1', 1000000001 'unexpected\_answer', 2147483647 'unexpected\_answer'. The public QualityProfileResource.cs of Radarr declares 'public int MinFormatScore' and 'public int CutoffFormatScore'.

**Suggestion:** Use the range of a 32-bit number, int(-(2 \*\* 31), 2 \*\* 31 - 1), in library.ts lines 68, 69 and 77 and for 'score' in src/shared/protocol.ts:101.

**Second opinion (confirmed):** Confirmed. A profile that no movie uses, with a target score of 1,000,000,001 or 2,147,483,647, makes the whole app fail with unexpected\_answer, in Radarr and in Sonarr. The page then says that the address may lead to another program or a login page, which points in the wrong direction.

Radarr accepts such a target: the field is a 32-bit int, the controller has no rule for CutoffFormatScore, and the input field has no maximum. The minimum score is less likely to matter, because Radarr refuses a minimum that the formats can never reach. Scores this high are rare, so low is right.

**How it was checked:** Five profiles through the real worker, web server and app.js, with 1,000,000,000 as the working border case. Public Radarr source: QualityProfileResource.cs, QualityProfileController.cs and the edit form; for Sonarr the resource file. With the 32-bit range in library.ts and protocol.ts, the overview, plan, open items and hints pages all worked with the largest and smallest values. The library, plan and robust tests passed.

</details>

## What was checked, even without a finding

<details>
<summary>Login</summary>

- Forged X-Forwarded-For without a trusted proxy is ignored. With one, the entry added last counts, also with two separate header lines, mixed case, mapped addresses and a chain of two proxies
- An entry with a port ('1.2.3.4:4711') or an empty last entry falls back to the proxy's address, so all visitors then share one address. This only concerns proxies that write it that way
- IPv6: whole /64 counts as one sender, mapped addresses are recognised, a mapped address in hex form shares a stricter common key. Listening on ::1 and :: records the right address
- Parallel floods give no extra guesses for the same sender. Two login requests in one packet: the connection is closed without a check
- Successful logins of the owner from the same shared address clear a guesser's count there: 24 wrong passwords in one window with 6 owner logins. Not reported, because it needs a shared address and the owner's own logins
- Timing of a wrong password with the right and the wrong name: median 200.9 ms and 203.6 ms (14 each), identical text
- Empty password, broken Unicode and text that grows when normalised: all 403, no crash
- Body limits hold: chunked login bodies are cut off, 200 MB to other paths are discarded at a constant 45 MB of memory, a 50 KB body gives 413
- 1,500 unfinished logins with 16 KB each: 30 MB more memory, owner still served in 0.4 ms. Requests that trickle in had all been closed when checked after 36 s
- Requests with 285 cookies cost about 40 times more (410 instead of 16,869 per second), but the owner still got answers after a median of 53 ms
- Sessions after reset-login, logout and sign out everywhere are invalid at once. Logins and password changes still being checked do not survive a reset or password change
- The right setup code is accepted after five typos and after the strangers' 30 are used up
- By reading: other websites cannot use up the owner's attempts, because the origin is checked before anything is counted
- The event table stays at 500 per kind and each throttle at 10,000 keys, so database and memory are bounded
- Restart: counters are lost, known addresses stay. About 23,000 broken off or oversized requests did not make the program stop, so I found no way for a stranger to force a restart
- Unchanged project tests pass: guessing 11, sessions 10, login 8, races 8. Nothing I started is still running
- Scripts are in &lt;workspace&gt;/runde3-login/scratch, the tried fixes in its folder 'fixed' (FIXED=1 runs the scripts against it). The original src was not changed

</details>

<details>
<summary>Keys</summary>

- Whole program through src/start.ts with invented keys for two apps, 27 wrong inputs each, broken, redirecting and garbage answers: all 8 files (databases, WAL, SHM, secret, socket), the complete output and 112 answers with headers searched in 12 spellings: no readable key
- Key in every field of the commands, in upper case, as a field name, in broken JSON, content type, path, query, Origin and X-Forwarded-For: answers contain only codes and field names, the log nothing
- Key as user name, password, query or fragment of the address: refused before any lookup; the same key in both the address and the key field is caught with blanks as well
- Command lines of all three processes contain no key; proxy, verbose and foreign key variables set for start.ts had no effect on the two processes
- System proxies when the worker is started directly: a control shows that Bun would use HTTP\_PROXY, http\_proxy and ALL\_PROXY; ignoreSystemProxy effectively prevents it
- HTTPS with an unknown certificate: no request arrives, so the key is not sent
- Redirects are not followed (code and existing test)
- Address changed directly in the database: the sealed key no longer opens and nothing is contacted; encryption (GCM, random IV, full tag length, binding to id, app and address) read and found in order
- Changing the address over the page without the key: key\_required, also for a mere change of path
- Secret file lost, empty, cut off, in upper case, with BOM and CRLF, a folder, the database itself, a config.xml with a key, missing folders, missing drive: either a stop with a message or key\_unreadable, never a key in the output
- Database locked or table missing while a key is being stored: log shows only the SQLite message, no key
- App that never answers: always no\_contact after 10 s and always an event, even if the browser hangs up at once
- Deleted connection during a late answer stays deleted, and a slow change does not overwrite a newer key (existing races tests pass)
- Browser by reading: the key exists only in the form and the request body, not in storage, address or history; no password field, autocomplete off, no-store, form-action none
- Temporary folder and socket: the socket file is empty; after Ctrl+C an empty retrievarr-\* folder can remain, after closing the window one with the empty socket file
- Section 5: limits, same answer for every failed contact, logging of each failed attempt, session rules and token checked against the code: true except for the findings above
- test/secrets, test/races and test/start pass; all processes I started have ended, the .retrievarr folder in the home folder was not created

</details>

<details>
<summary>Access to the apps</summary>

- itemsOf against JSON.parse (scratch/fuzz.ts): 319,885 random texts, each read byte by byte, in one piece and in random pieces including empty ones = 959,655 readings, 0 differences. Covers nesting, escapes, lone surrogates, emoji, byte order mark, all white space, damaged lists and damaged UTF-8 bytes
- Damaged UTF-8 inside a text is accepted with replacement characters, exactly like a standard JSON reading of the whole answer
- Item limit is exact: 1,000,000 characters accepted, 1,000,001 refused
- Status 101, 204, 206, 302, 304, 401, 403, 500, an answer that is not HTTP, an empty answer and an immediate close: refused within about 10 ms with a fitting code
- Wrong content length (too short, too long, negative, absurd, 250 MB announced), answers that end early, chunked answers without an end: always refused, never half a list taken as complete, no memory reserved in advance
- Endless lists and endless blanks: ended by the size limits, the connection is closed at once (about 110 MB sent), peak at most +28 MB
- Endless header lines are refused by Bun after 2 to 4 MB. Endless interim answers, chunk extensions and trailers are not counted by the 100 MB limit (4.6 GB in 6 s on localhost), but they need no memory and end with the time limit
- Compressed answer (50 MB packed into a small file): refused without unpacking
- Lists of about 100 MB with 499,900 nested levels, 160,000 nested objects, 80,000 fields or 333,000 empty objects per item: read, longest pause 441 ms, peak at most +180 MB
- Four lists of 99 MB at the same time from one app: other commands wait 1.7 s at most (small items) or 2.6 s (deep nesting), the healthy app stays complete, the hostile one could be deleted while it was being read
- Four flooding answers next to a healthy app: its library is read in 55 to 78 ms instead of 6 ms, without errors
- connections.create with endless, silent or dripping status answers: refused after 1 to 13 ms or after the 10 s limit, connection closed
- Large Sonarr library: 1,000 series with 50,000 episodes of about 3,250 characters, all 49,000 monitored ones found with the right reasons in 2.6 s, longest pause 101 ms
- 200,000 ordinary titles with equal dates: plan 1.2 s, sorting for the list 0.7 s. That is slightly more than the 'less than a second' in the comment at library.ts:50, but no problem
- 1,200 failed reads in a row: +1 MB memory, afterwards the same app is read normally
- Dates with seven decimal places, year 1 and year 9999 become whole numbers that fit the answer checks
- By reading: found no field from an app that passes the reader but is refused by the answer checks in protocol.ts
- State after a failed or deleted check (old result stays, code is right, nothing comes back after deletion): by reading scanner.ts and through the existing arr tests, which pass
- Not covered: a real Radarr or Sonarr, a real browser, hanging name lookups, Linux. The scripts are in &lt;workspace&gt;/runde3-reader/scratch, the source files of the copy are restored, and no process of mine is still running

</details>
