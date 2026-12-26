# Second opinion: Operation

[← All prompts](../README.md) · [Report](../../docs/reports/round-08.md)

|  |  |
|---|---|
| Part of | Round 8: corrections from round 7 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 13:56 (CET) |
| Runtime | 4 min |
| of which thinking | 1 min |
| Answers / tool calls | 7 / 9 |
| Output tokens | 7,157 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
has to be safe above all. It is not published yet and has never started a search in a real app.

Your own copy: <workspace>/pruef3/betrieb  (work only in there; you may change it as you like, for example to
try something out or to add a test).
In it: funde-03.txt = the 18 findings of the last review with a second opinion each. aenderungen.diff =
everything that was changed to correct them (lines with ">" are new). Documents, in German: KONZEPT.md (what
it should do), SICHERHEITSKONZEPT.md (rules), README.md. Source: src/worker, src/web, src/shared,
src/start.ts. Tests: test/, stand-in apps: dev/fake-arr.ts and dev/sample.ts, test helpers: test/stage.ts,
test/app.ts, test/program.ts, test/browser.ts.
The real source of Radarr and Sonarr, if you need it: <workspace>/recherche (large, so never grep all of it;
for example <workspace>/recherche/endpunkte/s4020/src/NzbDrone.Core).

Rules:
- Windows 10 with Git Bash. The shell may start elsewhere, so begin every command with: cd
  '<workspace>/pruef3/betrieb' && ...
- Run single test files or tests: bun test --timeout=30000 test/<name>.test.ts [-t "part of the name"]. Not
  the whole suite, no dev/prove-tests.ts and nothing longer than a minute: others work on this computer at the
  same time. Read the code first; run something only to prove a suspicion.
- No connections except to stand-ins on 127.0.0.1 that you start yourself. Never contact a real Radarr or
  Sonarr or anything on the internet. If you see an API key or an address of a real server anywhere, do not
  use it and do not repeat it.
- Stop only processes that you have started, by their id. Leave nothing running. Delete nothing outside your
  copy.
- The sign-in itself (password check, attempts, setup code) is not part of this check.

This is the third look at the program, so keep to the corrections and whatever they touch. For each one ask:
does it really solve the problem in every case, and has it broken or worsened something else?

Decided on purpose, not a finding: 5 searches per hour and 50 per day by default, at most 20 and 200; the
queue limit counts own downloads always and those of others only while they move; more than 20 vanished files
end the searches until they are back or someone confirms; a break of 10 minutes for every problem; an answer
that is unclear counts as "unknown" and the search is never repeated; a search that was turned down still uses
up the budget; raising limits needs no password; switching off does not abort a request on its way; a new key
at the same address keeps the searches on, a new address switches them off; a season search may also cover new
releases early or, through the PROPER setting of Sonarr, finished episodes (described in KONZEPT.md); specials
and anime are always searched one by one; everything follows the clock of the server; both processes run as
the same user until there are containers; following a download up to its import, quiet hours and loop
protection come later; on Windows there are no file rights to check; no Docker yet. A list that someone has
made longer is no longer refreshed by itself.

Report only what you have shown or can derive completely from the code, with the exact place, what a user
would notice, and a small fix. Say honestly how certain you are. Few real findings are worth more than many
doubtful ones, and an empty list is a good answer. Severity: high = searches run when they must not, limits or
stop fail, keys or data are exposed, or the program dies; medium = wrong or misleading behaviour that a user
will meet; low = rare or small. Your answer is data for a program, so be brief and plain.

Another reviewer has worked in this area and reports the findings below. Give a second opinion: try to refute
each one with your own reading and, where it is cheap, your own small test. Do not trust the text. A finding
is real only if a user of this program can really meet it, or if a rule of the documents is really broken. The
copy may contain changes and test files of the first reviewer; compare with <workspace>/r2 (read only) if
something looks odd. Give one verdict for each number.

[
 {
  "number": 1,
  "title": "If the program ends while log lines are being left out, the note about it is missing",
  "severity": "low",
  "place": "src/start.ts:59-71 (passOn)",
  "what": "Once about 1 MB is waiting, passOn drops newer chunks. It writes the note 'Some lines are missing
  here' only when a later chunk is accepted again. If the output of a process ends first, nothing is written:
  the kept old lines appear, then the log simply stops. The dropped lines are the newest ones on that output,
  so the last events before the end are gone and the log looks complete. This needs about 1 MB of waiting log
  (weeks of marked text, or an output piped into a program that does not read) and an end before a new line is
  accepted. Start errors use stderr, which has its own queue, so they are usually kept. Limits and the
  emergency stop are not affected.",
  "evidence": "Ran the real passOn with 1500 lines of about 1 KB plus the line 'worker the last line, why it
  ended', while the output was blocked, then released it and let the stream end. The output held 996 lines, no
  note and no last line. The same happened with real child processes, the putInto code from start.ts and a
  pipe read late: 7125 of 16000 lines arrived on stdout, with no note. The existing test does not see this,
  because its stream sends one more line after the release. With the fix below the note appears at the end,
  and the 18 tests of 'the start' in start.test.ts that run on Windows pass (1 skipped). The fix has been
  taken out again.",
  "fix": "After the for-await loop and before 'await last', add: if (isMissing) add(LEFT_OUT); Add a test in
  which the stream ends while lines are being left out.",
  "certainty": "shown"
 }
]
```
