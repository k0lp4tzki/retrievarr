# Second opinion: Page and texts

[← All prompts](../README.md) · [Report](../../docs/reports/round-07.md)

|  |  |
|---|---|
| Part of | Round 7: corrections from round 6 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 13:15 (CET) |
| Runtime | 5 min |
| of which thinking | 2 min |
| Answers / tool calls | 10 / 21 |
| Output tokens | 26,008 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
replaces a tool that became known for security holes, so it has to be safe above all. It is not published yet
and has never started a search in a real app.

Your own copy: <workspace>/pruef2/seite  (work only in there; you may change it as you like, for example to
try something out or to add a test).
Documents, in German: KONZEPT.md (what it should do), SICHERHEITSKONZEPT.md (rules), README.md. The source is
short: src/worker, src/web, src/shared, src/start.ts. Tests: test/, stand-in apps: dev/fake-arr.ts and
dev/sample.ts, test helpers: test/stage.ts, test/app.ts, test/program.ts.
The real source of Radarr and Sonarr, if you need it: <workspace>/recherche (large, so never grep all of it;
for example <workspace>/recherche/endpunkte/s4020/src/NzbDrone.Core).

Rules:
- Windows 10 with Git Bash. The shell may start elsewhere, so begin every command with: cd
  '<workspace>/pruef2/seite' && ...
- Run single test files or tests: bun test --timeout=30000 test/<name>.test.ts [-t "part of the name"]. Not
  the whole suite, no dev/prove-tests.ts and nothing longer than a minute: others work on this computer at the
  same time. Read the code first; run something only to prove a suspicion.
- No connections except to stand-ins on 127.0.0.1 that you start yourself. Never contact a real Radarr or
  Sonarr or anything on the internet. If you see an API key or an address of a real server anywhere, do not
  use it and do not repeat it.
- Stop only processes that you have started, by their id. Leave nothing running. Delete nothing outside your
  copy.
- The sign-in itself (password check, attempts, setup code) is not part of this check.

A first review found 26 problems. All were corrected, and these corrections are what you check, together with
whatever they touch. For each one ask: does it really solve the problem in every case, and has it broken or
worsened something else? Then look for what the first review may have missed in the same area.

Decided on purpose, not a finding: 5 searches per hour and 50 per day by default, at most 20 and 200; the
queue limit counts own downloads always and those of others only while they move; more than 20 vanished files
end the searches until they are back or someone confirms; a break of 10 minutes for every problem; no break
for a single indexer that fails; an answer that is unclear counts as "unknown" and the search is never
repeated; a search that was turned down still uses up the budget; raising limits needs no password; switching
off does not abort a request on its way; a new key at the same address keeps the searches on, a new address
switches them off; a season search may also cover new releases early or, through the PROPER setting of Sonarr,
finished episodes (described in KONZEPT.md); specials and anime are always searched one by one; everything
follows the clock of the server; following a download up to its import, quiet hours and loop protection come
later; on Windows there are no file rights to check; no Docker yet.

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
  "title": "Any answer with status 200 counts as success, so the page can claim that the emergency stop got
  through when it did not",
  "severity": "medium",
  "place": "src/web/public/shared.js:113-114, src/web/public/app.js:68-80 and 53-55",
  "what": "call() turns an unreadable body into { error: 'internal' }, but then returns it as a normal answer
  because response.ok is true. So a page with status 200 that does not come from Retrievarr (for example a
  maintenance page of a proxy, or another program on that port) counts as a successful stop. If the state was
  'Stand unbekannt', the page then says 'Der Notstopp ist angekommen. Es startet keine neue Suche mehr.' If
  the state was 'Suche ist an', nothing is said at all. In both cases the searches go on, and the failure
  message of correction 1 never appears. The same kind of answer to 'overview' makes showState crash
  (now.connections is undefined), so the old state stays beside the menu instead of 'Stand unbekannt'. It
  needs such a foreign 200 answer, so it is rare.",
  "evidence": "Shown with the real app.js and a stand-in server in test/zz-audit.test.ts, test C. The stand-in
  answers search.stop with status 200 and '<html>maintenance</html>'. From 'unknown', the page shows 'Stand
  unbekannt / Notstopp / Der Notstopp ist angekommen. Es startet keine neue Suche mehr.' From 'on', it still
  shows 'Suche ist an / Notstopp' without any message, and the console has TypeError at app.js:54.",
  "fix": "In call(), an unreadable body is never a success: on a JSON error with response.ok, throw new
  Problem('offline'). In addition, stopEverything() should only believe an answer in which `changed` is a
  boolean.",
  "certainty": "shown"
 },
 {
  "number": 2,
  "title": "The automatic look at the overview wipes away the message that switching off has failed",
  "severity": "medium",
  "place": "src/web/public/app.js:253-264 (attempt) together with 332 and 172 (renew)",
  "what": "If 'Suche ausschalten' or 'Jetzt prüfen' fails, attempt() puts the reason next to the button inside
  <main>. The next automatic look (at most 10 seconds after the last one, so sometimes at once) finds a
  difference and replaces the whole content, and the message is gone. With a full disk, the user clicks 'Suche
  ausschalten', reads for a moment at most 'Retrievarr kann gerade nichts speichern ... Der Notstopp wirkt
  trotzdem', and then sees the normal card again. Whoever looked away does not learn that the app is still
  being searched, nor that the emergency stop would help. If the look comes while the request is still
  running, the message is attached to the removed button and never appears. SICHERHEITSKONZEPT.md:163 promises
  that the page names the reason. The state beside the menu stays correct ('Suche ist an').",
  "evidence": "Shown in test/zz-audit.test.ts, test B: search.off answers 409 not_stored. Right after the
  click the text is on the page, one refresh later it is not, and the card says 'Die nächste Suche startet
  gleich.' The case with the removed button is derived from button.after() on a detached node.",
  "fix": "Keep such messages outside of what renew() replaces, as stopFailure does. Or let the slow refresh
  skip while main contains a '.status.bad', and clear that with the next click.",
  "certainty": "shown"
 },
 {
  "number": 3,
  "title": "The overview without any connection never looks again by itself",
  "severity": "low",
  "place": "src/web/public/app.js:327 (returns before again() in line 332)",
  "what": "Correction 4 says 'in every state', but with no connected app the function returns before it plans
  the next look. If someone connects an app on another device and switches searching on there, the tab that is
  already open keeps showing 'Verbinde Radarr oder Sonarr' and 'Probelauf', without the emergency stop, until
  it is hidden and shown again or something is clicked.",
  "evidence": "Shown in test/zz-audit.test.ts, test A, with an interval of 30 ms: after 500 ms 'overview' had
  been asked once only, and the page still showed 'Probelauf' although the server already reported an active
  app. The existing test 'looks again by itself, whatever it shows' does not contain this state.",
  "fix": "Call again(true) before the early return in line 327, and add the empty list to that test.",
  "certainty": "shown"
 },
 {
  "number": 4,
  "title": "The message about a failed stop can stand beside 'Notstopp aktiv' or 'Probelauf'",
  "severity": "low",
  "place": "src/web/public/app.js:55 and 68-76",
  "what": "Case 1: the first press hangs, the state changes to 'Stand unbekannt' and brings a new button, and
  the second press gets through. When the first one then fails, the page says 'Notstopp aktiv' and below it
  'Der Notstopp ist nicht angekommen ... beende Retrievarr ganz'. On the overview this lasts until the next
  look, on pages like Einstellungen until the tab is changed or another page is opened. Case 2: after a failed
  stop, the user switches off every app instead. The state is 'Probelauf', there is no stop button any more,
  and the message stays until the page is reloaded, although nothing is searched.",
  "evidence": "Shown in test/zz-audit.test.ts. Test E: 'Notstopp aktivFortsetzen ## Der Notstopp ist nicht
  angekommen. ...'. Test F, after many automatic looks: 'Probelauf ## Der Notstopp ist nicht angekommen.
  ...'.",
  "fix": "In the catch of stopEverything(), set the message only if this is the latest press and the state is
  not 'stopped'. In showState(), also clear it when the state is 'off'.",
  "certainty": "shown"
 },
 {
  "number": 5,
  "title": "With an expired login, the stop fails without a word",
  "severity": "low",
  "place": "src/web/public/shared.js:115-119, src/web/public/app.js:73-75, src/web/public/login.js:104-122",
  "what": "If the login has ended (password changed or 'Überall abmelden' on another device, or 24 hours
  without use on a page that does not ask by itself), pressing 'Notstopp' leads straight to the login page.
  The failure message goes with the old page, and the login page does not mention the stop. Someone in a hurry
  can take that for done. README.md:47 says 'Kommt der Notstopp nicht an, sagt die Seite das.' After signing
  in, the page does show 'Suche ist an' correctly.",
  "evidence": "Shown in test/zz-audit.test.ts, test G: search.stop answers 401, the page goes to '/login', and
  nothing is kept for the login page. login.js contains no text about it.",
  "fix": "Before leaving, note in sessionStorage that a stop failed, and show the text of stop_failed above
  the login form.",
  "certainty": "shown"
 },
 {
  "number": 6,
  "title": "'Weitere anzeigen' during a running refresh throws the reader back to the first 50 entries, and
  the page then stops refreshing",
  "severity": "low",
  "place": "src/web/public/app.js:141-172 and 309-311",
  "what": "'Als Nächstes' and 'Verlauf' reload every 10 seconds while searches are on. `grown` is only checked
  before such a reload starts. If someone clicks 'Weitere anzeigen' while its answer is on the way, the longer
  list is replaced by the first page a moment later. `grown` stays true, so this page no longer refreshes by
  itself or on return to the tab, until something in the menu is clicked.",
  "evidence": "Shown in test/zz-audit.test.ts, test D: 100 rows after the click, 50 after the held-back
  refresh arrived, and 0 new requests for the plan after the tab became visible again.",
  "fix": "In show(), after the content has been loaded: if (stay && grown) remove aria-busy and return without
  renew().",
  "certainty": "shown"
 },
 {
  "number": 7,
  "title": "Deleting a connection also uses up the budget of another app of the same kind, and the page does
  not say so",
  "severity": "low",
  "place": "src/web/public/words.js:449-452 (removeText), src/worker/store.ts:325",
  "what": "The text says that the number of recent searches stays 'damit die Limits auch für eine neue
  Verbindung gelten'. In fact it counts at once for every existing connection of the same kind. With two
  Sonarr that have each used 50 searches, the remaining one shows '100 von 50' in the last 24 hours after the
  other is deleted, and it may pause for up to a day longer. That errs on the safe side, but contradicts 'je
  App' on the settings page and nobody can explain it from the texts.",
  "evidence": "Shown with WorkerStore and two Sonarr connections: the budget of the second was 50 in 24 hours
  before, and 100 after store.remove() of the first.",
  "fix": "Add to removeText: 'Sie zählen so lange auch für andere verbundene Apps derselben Art.' Or count
  `spent` only for connections that were created after the deletion.",
  "certainty": "shown"
 },
 {
  "number": 8,
  "title": "The two-episode rule does not hold while one episode is still too new",
  "severity": "low",
  "place": "src/web/public/words.js:501-504 (seasonFromHint), KONZEPT.md:51, src/worker/plan.ts:176",
  "what": "Texts: if all of a season is open, two episodes are enough for one season search. The code compares
  the episodes that may be searched with all monitored ones, and those younger than 14 days are not among the
  first. So a short season that is missing completely, whose last episode aired 5 days ago, is searched one by
  one, although the page 'Offen' lists all of its episodes as open.",
  "evidence": "Shown with buildPlan and default settings, season of 3 missing episodes. Last one 5 days old:
  'episode 2', 'episode 1'. Last one 15 days old: 'season 1,2,3'.",
  "fix": "Add to both texts: 'Ist an einer Staffel alles offen und nichts mehr zu neu, ...', and the same in
  English.",
  "certainty": "shown"
 },
 {
  "number": 9,
  "title": "KONZEPT.md section 5 describes other pages than the program has",
  "severity": "low",
  "place": "KONZEPT.md:64-76",
  "what": "The section 'Was der Nutzer sieht' lists five pages and puts the connections under 'Einstellungen'.
  The program has eight: 'Offen', 'Verbindungen' and 'Konto' are missing in the list, and 'Einstellungen'
  contains only limits and shares. Whoever looks for the connections there does not find them.",
  "evidence": "PAGES in src/web/public/app.js:15 has overview, plan, history, open, hints, connections,
  settings, account. settings() in the same file only builds the cards 'Grenzen' and 'Anteile'.",
  "fix": "Add 'Offen', 'Verbindungen' and 'Konto' to the list, and take 'Verbindungen' out of the line about
  'Einstellungen'.",
  "certainty": "derived"
 }
]
```
