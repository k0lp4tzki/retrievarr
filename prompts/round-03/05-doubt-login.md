# Doubt: Login

[← All prompts](../README.md) · [Report](../../docs/reports/round-03.md)

|  |  |
|---|---|
| Part of | Round 3: attacks on login, keys and read access |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:46 (CET) |
| Runtime | 27 min |
| of which thinking | 9 min |
| Answers / tool calls | 24 / 59 |
| Output tokens | 94,122 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered. TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the
browser. Two processes: src/web (page, account, sessions) and src/worker (connections, encrypted API keys,
reads the apps), talking through a socket file with a fixed command list in src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde3-login
Put scripts into <workspace>/runde3-login/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr
servers, dev/sample.ts invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Use only localhost and only programs you started yourself. Never contact
other hosts in the local network. Public web pages may be read if your topic needs them, but never send
anything about this user, this computer or this project to a website. Do not use browser-automation or
desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "Requests from other addresses wipe out the lock on a known address, so guessing there is no longer
  limited to 5",
  "severity": "medium",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 186,
  "scenario": "The guesser shares a known address with the owner (same public IPv4 at home, in an office or at
  a mobile carrier) and also has many other sender addresses, for example an IPv6 /48 with 65,536 different
  /64. He guesses five passwords and is locked. Then he sends 10,000 login requests from different /64. They
  are all refused, but #take counts each one in #bySender before it asks the strangers' total, so every
  request adds a key. The throttle keeps 10,000 keys, the locked one is the oldest and is dropped. He gets
  five new guesses, as often as he likes, and the total of 30 does not apply to known addresses. Expected: 5
  per 15 minutes, whatever other addresses send.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/d-drop.ts against the real web process with a trusted proxy. Known address: 403 403 403
  403 403 429. Then 10,000 foreign requests (1.2 to 2.8 s, nearly all 429), known address again: 403 403 403
  403 403 429, the same in all 4 rounds. Result: 'wrong passwords checked for 198.51.100.7: 25 within 11.7 s
  (promised: 5 in 900 s)'.",
  "fix": "In #take, first check without counting whether the queue has room and whether every throttle would
  allow the attempt (a wait(key, now) next to take). Count only if all agree. Strangers can then add at most
  30 keys per 15 minutes through logins. Tried in scratch/fixed: exactly 5 checked guesses after 40,000
  foreign requests, and the tests guessing, sessions, login, races and routes still pass. Giving attempts back
  with release() is not enough: it leaves an empty key in the map, and my first attempt that way still allowed
  15 guesses."
 },
 {
  "title": "A stranger can fill the log without any limit by breaking off login requests",
  "severity": "medium",
  "file": "<workspace>/runde3-login/src/web/server.ts",
  "line": 308,
  "scenario": "Any device that can reach the page sends POST /api/login with a Content-Length and closes the
  connection before the body is complete, or sends a chunked body over 16 KB. request.text() throws, and
  explain() writes request_crashed. No limit applies, because the throttle is only asked after the body has
  been read. The disk of a small server fills up and the sign-in entries drown in the noise. The lines do not
  name the sender, and the event list shows nothing. Expected: a broken off request is refused without a log
  line.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/b-abort.ts: 2000 broken off logins -> 2000 lines 'web request_crashed error=\"AbortError:
  The connection was closed.\"'. scratch/b2-rate.ts, one client with 30 connections: 16236 lines, 1493712
  bytes in 5 s, which is 25.8 GB per day. Oversized chunked bodies: 4933 lines in 5 s ('Request body exceeded
  maxRequestBodySize').",
  "fix": "In readJson, catch the error of request.text() and throw new HttpError(400, 'invalid_request'),
  which is not logged. Tried in scratch/fixed: 205 broken off requests gave 0 log lines."
 },
 {
  "title": "After reset-login, the sign-in that belongs to the new setup is refused for up to 15 minutes",
  "severity": "medium",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 84,
  "scenario": "This is the usual course of a forgotten password. The owner tries five times, is locked, runs
  reset-login and enters the new code with a new password. The account is created, but the page signs in right
  afterwards, and the five old attempts still count in the running web process: 429. The setup form shows 'Zu
  viele Versuche', and pressing the button again gives 'Bitte melde dich neu an'. Five typos in the setup code
  have the same effect, because wrong codes count in the same throttle as logins. The address of the setup is
  also not known yet, so strangers who keep their 30 used up can hold up this sign-in for as long as they
  like. Expected: whoever has proved the setup code gets in.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/a-reset.ts: five wrong tries 403, sixth 429, reset-login, 'setup with the right code 200',
  'login that the page sends right after it 429 {\"error\":\"too_many_attempts\",\"seconds\":899}', 'pressing
  the button again 401'. The same after five typos in the code: right code 200, login 429 with 900 seconds.
  scratch/z-setup-known.ts: during a block by strangers, first setup 200 -> login 429, setup after a reset 200
  -> login 429.",
  "fix": "When setup succeeds, clear #bySender for the address and for throttleKey(address), and let
  signedInFrom also accept setup_done. Alternatively, open the session directly in setup(). The first version
  was tried in scratch/fixed: login 200 in all four cases, tests still pass."
 },
 {
  "title": "'busy' answers count as attempts: strangers can lock out a known address although the owner types
  the right password",
  "severity": "medium",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 95,
  "scenario": "The owner signs in from a known address while strangers use their 30 attempts from 6 addresses
  in a way that keeps all 8 places in the queue taken. The owner gets 503 with the advice to try again in a
  moment. After five such tries his own attempts are used up and he is locked for 15 minutes. None of his
  passwords was ever checked, and neither the event list nor the log mentions it. Expected: a known address is
  not affected by strangers.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/e2-human.ts, right password, one try every 0.6 s: '0.0 s: 503 | 0.6 s: 503 | 1.2 s: 503 |
  1.8 s: 503 | 2.4 s: 503 | 3.0 s: 429'. The flood of 30 lasted 8.4 s on this computer; a slower server needs
  longer per check. scratch/e-busy.ts: 429 with 900 seconds, and still 429 with 897 seconds after the flood
  was over.",
  "fix": "Check whether the queue has room before counting anything (same change as in the first finding).
  Tried in scratch/fixed: the owner saw eight 503 answers and no lock. In addition, strangers could be allowed
  only some of the 8 places, so that a known address always finds one."
 },
 {
  "title": "A stolen copy of the session survives the password change, while the page says all other devices
  were signed out",
  "severity": "medium",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 121,
  "scenario": "A thief has the cookie and token of the owner's current session (stolen sessions are part of
  the threat model in section 11). The owner becomes suspicious and changes the password on that device. The
  page answers 'Geändert. Alle anderen Geräte wurden abgemeldet.' But this session is kept with the same
  cookie and token, so the thief's copy keeps working from another device for up to 7 days. Expected: after a
  password change only the owner's device has a valid session.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/k-copy.ts: 'stolen copy before: 200', 'owner changes the password: 200 {} | new cookie in
  the answer: null', 'stolen copy after the change: 200 {\"name\":\"morgen\",\"version\":\"0.1.0\"}'. The copy
  could even call /api/logout-all afterwards (200). The text shown is passwordChanged in
  src/web/public/words.js, line 253.",
  "fix": "In changePassword, delete all sessions and open a new one. Answer with a new cookie and token as
  after a login, and let the page store the token with keepToken. I have not tried this change."
 },
 {
  "title": "An intruder's addresses stay 'known' after a reset, and 500 sign-ins push the owner's own address
  out",
  "severity": "medium",
  "file": "<workspace>/runde3-login/src/web/store.ts",
  "line": 176,
  "scenario": "Someone had the password for a while and signed in from many addresses; successful logins are
  not limited. The owner uses reset-login and chooses a new password. The old login_ok events remain, so each
  of the intruder's addresses keeps its own 5 attempts for 30 days on top of the strangers' 30. With 500
  addresses that is up to 2,500 guesses per 15 minutes. After 500 sign-ins the owner's own login_ok has also
  been deleted, because only the newest 500 are kept. The owner is then a stranger again and stays locked out
  while the intruder keeps sending wrong logins, although he signed in from that address minutes before.
  Expected: a reset ends the intruder's advantage, and an address with a sign-in in the last 30 days keeps its
  own attempts.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/h-known.ts: 20 real sign-ins over HTTP, then reset-login and a new password. With the
  strangers' 30 used up (429), 'the intruder's 20 addresses still get 100 checked guesses in the same window'.
  After 500 more login_ok rows, written with WebStore.addEvent (the same call every login makes) to save time:
  'owner false | intruder true', and the owner's right password from his address gave 429 with 870 seconds.",
  "fix": "Let signedInFrom count only events since the last login_reset, and count setup_done as known. Tried
  in scratch/fixed: the 20 addresses got 0 guesses, and the address of the setup gets in during a block. Keep
  known addresses in a small table of their own (address, last sign-in) that is not cut at 500; I have not
  tried that part. Applying the same rule to a password change would make the owner's other devices strangers
  too, and guessing.test.ts expects the opposite, so that is for the owner to decide."
 },
 {
  "title": "Attempts refused because of the strangers' total use up the owner's own five",
  "severity": "low",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 187,
  "scenario": "Strangers have used up the 30 attempts. The owner sits at a new address, types the right
  password and is told to wait 2 minutes. Every try is refused without a check but still counts against his
  own five. After five tries he waits as told, the strangers have long stopped, and he is locked for another
  13 minutes. Expected: a refused attempt does not count, and the waiting time shown is true.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/f-clock.ts, 13 minutes after the 30 were used up: five times 'wait 120s'. After waiting 2
  minutes: 'owner, right password: wait 779s'.",
  "fix": "Same change as in the first finding: ask all throttles first, count only if all allow it. Tried in
  scratch/fixed: after the 2 minutes the login succeeds."
 },
 {
  "title": "A planted cookie from an older, still valid session locks the user out of this browser",
  "severity": "low",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 141,
  "scenario": "Another program on the same server receives the cookie with every visit of the browser; the
  code reckons with such programs. It sets the same value again with Path=/api and overwrites the normal
  cookie, so the user has to sign in again. From then on the browser sends the old cookie first for every /api
  call. sessionFor returns the first valid session, the new token does not belong to it, and every call ends
  with 401, also after signing in once more. This lasts until the old session ends (up to 7 days) or the
  cookies are deleted. It only works without HTTPS, because the __Host- prefix forbids the path. Expected, as
  the comment above sessionFor says: each cookie is tried.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/g-cookie.ts: 'new login with the planted cookie in front: 401', 'the same without the
  planted cookie: 200', 'planted cookie that is not valid: 200', 'signing in once more does not help: 401'.
  The order (longer path first) is taken from RFC 6265, section 5.4, and was not tried in a real browser.",
  "fix": "Pass the token to sessionFor and skip sessions whose token does not match. Tried in scratch/fixed:
  200 with the planted cookie in front, tests still pass."
 },
 {
  "title": "Guessing the old password with a stolen session is shown as a failed and blocked sign-in",
  "severity": "low",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 202,
  "scenario": "A thief with a valid session tries to find out the old password through /api/password. The
  owner reads five times 'Anmeldung fehlgeschlagen' and then 'Zu viele Versuche, vorerst gesperrt' for a
  foreign address, and concludes that the stranger was kept out. In fact the stranger is signed in and stays
  signed in. Wrong setup codes also appear as failed sign-ins, and as 'gesperrt', although the right code is
  never held up. Expected: the list says that someone who is signed in entered a wrong password.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/j-events.ts: 'thief with a valid session guesses the old password 403 403 403 403 403 |
  his session still works: 200'. The event list from /api/events then shows login_blocked and five times
  login_failed for 203.0.113.66, and nothing else about that address.",
  "fix": "Use separate kinds of events for a refused password change and for a wrong setup code, with their
  own texts, and use login_blocked only for logins."
 },
 {
  "title": "login_blocked is recorded several times for one lock, and the strangers' total is blamed on one
  address",
  "severity": "low",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 203,
  "scenario": "Five wrong logins at the same moment from one address give five entries 'vorerst gesperrt' for
  a single lock, because all five are counted before the first result is known. When the total of 30 is
  reached, the entry names the address of the 30th stranger, even if it tried only once. Nothing says that all
  unknown addresses are locked now, so the owner cannot tell why a new device is refused.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/f-clock.ts: five parallel attempts from 10.0.0.66 gave five pairs of login_failed and
  login_blocked. scratch/k-copy.ts: 30 strangers with one attempt each -> 'login_blocked
  address=\"203.0.113.129\"'.",
  "fix": "Decide while counting which attempt used up the limit, and record the lock only for that one. For
  the total of all strangers, use a separate kind of event that does not blame a single address."
 },
 {
  "title": "Locks follow the system clock: after a correction, 15 minutes can become a day",
  "severity": "low",
  "file": "<workspace>/runde3-login/src/web/auth.ts",
  "line": 56,
  "scenario": "The server's clock is ahead, for example because of a wrong hardware clock, and is then set
  right by the time service. Wrong attempts made before that lie in the future and count until the clock has
  caught up. A known address, or all strangers together, stays locked for the size of the correction plus 15
  minutes, unless the program is restarted. In the other direction, every jump forward by 15 minutes gives new
  attempts. Expected: 15 minutes are 15 minutes.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/f-clock.ts, Auth with its own clock, one day ahead and then set back: 'right password from
  the known address: wait 87300s', '23 hours later: wait 4500s'. The jump forward follows from the filter in
  src/shared/throttle.ts, line 13, and was not tried.",
  "fix": "Use a clock that only moves forward for the throttles, such as performance.now(), and keep Date.now
  for sessions and known addresses."
 },
 {
  "title": "reset-login never appears in the log",
  "severity": "low",
  "file": "<workspace>/runde3-login/src/reset-login.ts",
  "line": 13,
  "scenario": "Section 5 of the security concept promises that sign-ins and changes are recorded on the page
  and in the log, and the page says older entries are in the log. reset-login opens the WebStore without a
  log, so login_reset is only written to the database. The record that cannot be changed through the page
  lacks the most drastic event.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/a-reset.ts runs reset-login while the program is running and then searches its log: 'log
  has login_reset: false'. The page does list the event (test/sessions.test.ts, line 139).",
  "fix": "Let the running web process write a log line when the account has disappeared, or correct the
  sentence in section 5: the reset is only on the page and in the output of the command."
 },
 {
  "title": "The accepted limit in section 11 describes the lock as weaker than it is",
  "severity": "low",
  "file": "<workspace>/runde3-login/SICHERHEITSKONZEPT.md",
  "line": 138,
  "scenario": "The text says that someone sending wrong passwords can block new sign-ins for 15 minutes, for
  addresses from which nobody has signed in yet, and that the setup code is never affected. In fact one
  attempt per second keeps the block up without end, the rule means the last 30 days and not ever, and the
  sign-in that follows the setup is affected.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/e2-human.ts, second part, 24 hours simulated with the Throttle class: one stranger's
  attempt per second, owner at a new address once a minute: 'owner got through 0 times, strangers' checked
  guesses 2880'. For the setup see scratch/z-setup-known.ts: setup 200, login 429.",
  "fix": "Write that the block lasts as long as someone keeps sending, and that it concerns addresses without
  a sign-in in the last 30 days. The sentence about the setup code becomes true once the setup finding is
  fixed."
 }
]
```
