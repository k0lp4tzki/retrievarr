# Anzweifeln: Seite

[← Alle Prompts](../README.md) · [Bericht dieser Runde](../../docs/pruefberichte/runde-02.md)

| Angabe | Wert |
|---|---|
| Runde | Runde 2: Kern, Plan, Seite, Dokumente |
| Modell | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning-Level | `max` |
| Beginn | 25.12. 23:16 Uhr |
| Laufzeit | 29 min |
| davon Denkzeit | 11 min |
| Antworten / Werkzeugaufrufe | 54 / 94 |
| Ausgabe-Tokens | 149.419 |

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows, based on the quality profiles stored in Radarr/Sonarr, what would still be worth
searching, in which order and why. Version 0.1 is strictly read-only: a dry run, no search is triggered.
TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the browser. Two processes: src/web
(page, account, sessions) and src/worker (connections, encrypted keys, reads the apps), talking through a
socket file with a fixed command list in src/shared/protocol.ts.
KONZEPT.md (German) says what it should do, SICHERHEITSKONZEPT.md which security rules it follows, README.md
how to use it.

Your own copy, the ONLY place where you may create or change files: <arbeitsordner>/runde2-page
Put scripts into <arbeitsordner>/runde2-page/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts
invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "The connection form recommends a key file as \"safer\" without saying that the key then lies there
  in plain text",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/words.js",
  "line": 221,
  "scenario": "Open the page from another device without HTTPS (the usual home setup) and click \"Verbindung
  hinzufügen\". The note says: \"Sicherer ist HTTPS oder ein Key als Datei auf dem Server.\" / \"HTTPS or a
  key file on the server is safer.\" A user who follows this ends up with the only method that leaves the API
  key unencrypted on disk. README.md calls entering the key on the page \"empfohlen\" (stored encrypted) and
  marks the key file as \"Klartext\". The page should not steer people to plain-text storage without saying
  so, especially as the user explicitly wants stored keys to be encrypted.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran <arbeitsordner>/runde2-page/scratch/s12-key-advice.ts with the page believing it is at
  192.168.1.10. The dialog printed: \"Er wird verschlüsselt gespeichert und nie wieder angezeigt.\" followed
  by \"Diese Seite ist nicht verschlüsselt. Wer im selben Netzwerk ist, könnte den API-Key mitlesen. Sicherer
  ist HTTPS oder ein Key als Datei auf dem Server.\" README.md line 32: \"Key-Datei | in der Datei, die du
  selbst anlegst | **Klartext**\". SICHERHEITSKONZEPT.md line 81 says the same.",
  "fix": "Change the text, for example: \"Sicherer ist HTTPS. Ein Key als Datei auf dem Server geht auch,
  steht dort aber im Klartext.\" / \"HTTPS is safer. A key file on the server works too, but holds the key in
  plain text.\""
 },
 {
  "title": "Connecting the first app seems to do nothing when the address already ends in #/overview",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 518,
  "scenario": "New user, no connection yet. Click \"Übersicht\" in the menu once (or look at another page and
  come back), then \"Verbindung hinzufügen\" on the welcome card, fill in the form, \"Verbinden\". The window
  closes, but the page still says \"Verbinde Radarr oder Sonarr\", without any message. A second attempt is
  refused with \"Diese App ist schon verbunden.\" Expected: the overview shows the new app and its running
  check. Cause: location.hash is set to the value it already has, which triggers no hashchange.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s1-first-connection.ts (real app.js in Bun with a small DOM stub, real web and worker
  code, fake Radarr). With hash #/overview the welcome card was unchanged 0.7 s and 4.7 s after \"Verbinden\",
  while the server listed [\"Radarr\"], and the second attempt printed \"Diese App ist schon verbunden.\" With
  an empty hash or from #/plan the overview appeared correctly. The stub follows the HTML standard: setting
  the same hash fires no event.",
  "fix": "Line 517: if (before || ['#/connections', '#/overview'].includes(location.hash)) await show({ stay:
  true });"
 },
 {
  "title": "The hints page says \"Keine Auffälligkeiten\" for an app that was never checked",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 395,
  "scenario": "Open \"Hinweise\" while the first check is still running, or when an app has never been
  reachable since the program started. Its card says \"Keine Auffälligkeiten.\" / \"Nothing unusual.\",
  although nothing has been looked at. Expected: say that there is no result yet.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s3-long-check.ts with a \"Radarr 4K\" at an unreachable address and a Sonarr whose
  first check was still running. The hints page printed \"Radarr 4K / Keine Auffälligkeiten. / Sonarr / Keine
  Auffälligkeiten.\" The code only tests own.length > 0 and uses connections.list, which carries no check
  state.",
  "fix": "Use run('overview') instead of run('connections.list') and show t('noResultYet') when the app's
  totals are null."
 },
 {
  "title": "\"Als Nächstes\" and \"Offen\" stay on \"Noch kein Ergebnis\" after the check is done, and
  clicking the menu entry again does nothing",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 278,
  "scenario": "Connect an app or start the program, then open \"Als Nächstes\" during the first check: \"Noch
  kein Ergebnis. Die erste Prüfung läuft oder ist fehlgeschlagen.\" The check finishes, but the page never
  changes. Clicking \"Als Nächstes\" again has no effect because the address is the same. The user concludes
  that the check failed. The text also leaves open which of the two is true, although the answer already
  contains scan.state and scan.error. Line 345 has the same problem on \"Offen\".",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s11-last.ts with one app. After the check was done and the menu entry was clicked
  again: still \"Noch kein Ergebnis. Die erste Prüfung läuft oder ist fehlgeschlagen.\", \"requests caused by
  the click: 0\". After a detour through \"Übersicht\" the plan appeared at once. scratch/s3-long-check.ts
  showed the same 4 s after the server reported \"done\".",
  "fix": "In plan() and open(): without totals, call again(1500) while the state is waiting or running, and
  show the error_… text when it is failed."
 },
 {
  "title": "\"Gespeichert.\" stays visible after later changes, so \"Voreinstellung einsetzen\" looks saved
  but is not",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 585,
  "scenario": "Einstellungen: save something, \"Gespeichert.\" appears. Then click \"Voreinstellung
  einsetzen\" (or change a field). The fields show the new values and \"Gespeichert.\" is still next to the
  buttons. The user leaves, and the old values remain in force. Expected: the message disappears as soon as
  something changes.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s4-cancel-and-saved.ts. After \"Speichern\": message \"Gespeichert.\", server perDay
  120. After \"Voreinstellung einsetzen\": field perDay = 50, message still \"Gespeichert.\", server still
  perDay 120. shared.js clears the message only when the form is sent again (line 242).",
  "fix": "In form() in shared.js, clear the status on every input event of the form, and in the defaults
  handler as well. Better there: \"Eingesetzt, noch nicht gespeichert.\""
 },
 {
  "title": "\"Alles am Ziel\" is shown when it is not true: unreleased titles, nothing monitored, or upgrades
  switched off",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 237,
  "scenario": "(a) 3 movies are fine, 2 are not released: the headline says \"Alles am Ziel: 5 Filme\", the
  table right below says \"Erscheint noch 2 (40 %)\", \"Am Ziel 3 (60 %)\". (b) 40 movies, none monitored:
  \"Alles am Ziel: 0 Filme\", and nothing on the overview says that only monitored titles count. (c) Upgrades
  are off in the profile and all files have score -25,000 with 7,000 required: \"Alles am Ziel: 5 Filme\",
  \"Am Ziel 5 (100 %)\". Only the hints page tells the truth there.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s6-labels.ts, which printed exactly these three cards. The headline uses monitored
  whenever no reason counts, and items with upgrades off are counted as settled (src/worker/handlers.ts line
  57).",
  "fix": "For open === 0 use the settled count and name the rest, e.g. \"Nichts offen: 3 von 5 Filmen am Ziel,
  2 erscheinen noch\". For 0 say \"Nichts überwacht\". Give files with upgrades off their own line or call the
  group \"Am Ziel oder Upgrades abgeschaltet\"."
 },
 {
  "title": "\"Auflösung zu niedrig\" is wrong for files that already have the right resolution",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/words.js",
  "line": 80,
  "scenario": "Radarr with a profile whose cutoff is Bluray-1080p, as in Radarr's own default profile
  \"HD-1080p\". Every WEB 1080p movie is listed as \"Auflösung zu niedrig\" / \"Resolution too low\", with
  \"WEBDL-1080p, Ziel ist Bluray-1080p\" next to it. The resolution is the same, only the source differs. The
  user looks for a resolution problem that does not exist. This affects the overview, the plan, the open list,
  the filter and the shares in the settings.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s6-labels.ts with cutoff Bluray-1080p and a WEBDL-1080p file below the cutoff. The
  plan printed \"Aus dem Netz (2020) | Auflösung zu niedrig WEBDL-1080p, Ziel ist Bluray-1080p\". Radarr's
  public source (QualityProfileService.cs) sets the cutoff of the default profile HD-1080p to Bluray1080p. The
  class comes from qualityCutoffNotMet, which is about quality, not resolution.",
  "fix": "Lines 80 and 143: \"Qualität zu niedrig\" / \"Quality too low\" and \"mit zu niedriger Qualität\" /
  \"with too low quality\"."
 },
 {
  "title": "While a check runs, keyboard focus is thrown back to the heading every 1.5 seconds",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 76,
  "scenario": "Use \"Übersicht\" or \"Verbindungen\" with the keyboard while a check runs (allowed to take up
  to 30 minutes). Tab to \"Plan ansehen\" or \"Bearbeiten\": after at most 1.5 s the page is rebuilt and the
  focus is on the heading again, over and over. Links further down can hardly be reached, and a screen reader
  starts again at the heading each time. A mouse click that falls into the rebuild is lost too (this last
  point is reasoning, not tested).",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s3-long-check.ts with the focus on \"Plan ansehen\" and Sonarr still being checked.
  After 2.0 s, 3.5 s and 5.0 s the focus was on \"<h1> Übersicht\"; the page moved it four times in 6 s. The
  stub follows the standard: a removed element loses the focus. Not tried in a real browser or with a real
  screen reader.",
  "fix": "On a stay refresh, remember the position of the focused element among the focusable elements in main
  and focus the same one afterwards; use the heading only if it no longer exists."
 },
 {
  "title": "\"Abbrechen\" does not cancel: the connection is saved anyway and the page jumps",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 515,
  "scenario": "\"Verbindung hinzufügen\", \"Verbinden\". The app needs a few seconds to answer (server waking
  up, up to 10 s are allowed). The user presses \"Abbrechen\" or Escape and goes on to \"Einstellungen\". When
  the app answers, the connection and its API key are stored after all, and the user is moved to
  \"Übersicht\"; what was typed in the settings is gone. The same happens when editing: the change is saved
  although it was cancelled.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s4-cancel-and-saved.ts with a fake Radarr that answered late. After \"Abbrechen\":
  window closed, server lists only Sonarr. After the answer: server lists \"Radarr (new)\", page shown changed
  from \"Einstellungen\" to \"Übersicht\". Cancelling only closes the window; send() continues with close()
  and location.hash.",
  "fix": "While the request runs, disable \"Abbrechen\" and stop Escape (preventDefault on the dialog's cancel
  event), so that the window stays until the answer is there, 10 s at most."
 },
 {
  "title": "Every typed search makes a screen reader read out the whole table",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 316,
  "scenario": "\"Offen\" with a screen reader: type one letter into \"Titel suchen\". The live region is the
  container around the complete result, so not only \"126 Treffer\" is announced but all 50 rows with five
  columns, again after every pause in typing. \"Weitere anzeigen\" adds 50 more rows to the same region.
  Expected: only the number of matches is announced.",
  "evidence": "plausible_from_reading",
  "proof": "Ran scratch/s10-live.ts with the demo library. After one letter, 51 table rows with 753 words were
  inserted into the aria-live=\"polite\" element (about 4 minutes of speech), after \"Show more\" 101 rows.
  The default of aria-relevant is \"additions text\", so all added text counts. Not tried with a real screen
  reader.",
  "fix": "Put aria-live only on the line with the number of matches, keep that element in place and change its
  text; leave the table outside of it."
 },
 {
  "title": "A late answer from the page just left resets the form on the new page",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 81,
  "scenario": "A check is running and \"Übersicht\" or \"Verbindungen\" refreshes itself every 1.5 s. Click
  \"Einstellungen\" or \"Konto\" at the moment a refresh is on the way and start typing. The late answer
  starts a new timer that belongs to the page now open: 1.5 s later that page is rebuilt, the typed values are
  gone and the focus is on the heading. The user may then save the old values without noticing.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s2-late-answers.ts settings, with the overview answer delayed by 300 ms on purpose.
  0.1 s after the click: perDay = 120, focus in the field. After 2.3 s: perDay = 50, focus on the heading.
  Without delay, the overview took 13 ms at rest and up to 116 ms during a check with 30,000 episodes on this
  PC (scratch/s8-speed.ts), so on a fast computer it is rare, on a small server or over a slow line more
  likely.",
  "fix": "Take const mine = visit at the start of overview() and connections(), before the first await, and
  pass it to again()."
 },
 {
  "title": "A late answer of \"Offen\" rewrites the address of another page, which then switches by itself",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 338,
  "scenario": "Slow server: click \"Offen\" and, before it appears, \"Übersicht\". The overview is shown, but
  the address says #/open?app=…. The next refresh, \"Jetzt prüfen\" or reloading the page then opens
  \"Offen\", although the user never asked for it.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s2-late-answers.ts open, with the overview answer delayed by 300 ms on purpose.
  Output: \"page shown: Übersicht | address: #/open?app=config-radarr-1\", and after \"Jetzt prüfen\": \"page
  shown: Offen\".",
  "fix": "Remember visit at the start of open() and leave load() before history.replaceState if it has
  changed."
 },
 {
  "title": "After a check in the meantime, \"Weitere anzeigen\" silently skips entries",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 142,
  "scenario": "\"Offen\" shows the first 50 of 60. Radarr loads five of them, and a check runs (every six
  hours or by hand). Click \"Weitere anzeigen\": the second page is cut from the new, shorter list. Five
  entries that are still missing never appear, five finished ones stay visible, the text still says \"60
  Treffer\" while 55 rows are shown, and the button is gone. If the list has grown, entries appear twice.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s7-paging.ts. Open: \"60 Treffer\", 55 rows shown, button gone, \"still missing in
  Radarr but not in the list: Film 51 … Film 55\". Plan: \"55 Suchen wären geplant\", 50 rows shown, Film 56
  to 60 missing. The duplicate case follows from the same offset and was not run.",
  "fix": "In pager(), remember the first total. If a later page reports another one, load the list again from
  page 1."
 },
 {
  "title": "Movies that are not out yet are labelled \"frisch erschienen\" with a date in the future",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 381,
  "scenario": "A movie is in cinemas, and its minimum availability in Radarr is \"In Cinemas\" or
  \"Announced\", so Radarr counts it as available. The digital release is in 60 days. \"Offen\" shows under
  \"Erschienen\": \"23.02.2027 frisch erschienen\" / \"just came out\". The overview says \"1 Film ist frisch
  erschienen und bleibt vorerst Radarr überlassen.\" Both are wrong.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s6-labels.ts, app \"1 Kino\": \"Im Kino (2020) | Fehlt | – | vor 5 Tagen | 23.02.2027
  frisch erschienen\". isFresh() in src/worker/plan.ts line 25 only tests released > now - freshDays, which is
  also true for the future. The availability was set in the fake data; no real Radarr was used.",
  "fix": "If released is in the future, show \"noch nicht erschienen\" / \"not out yet\" instead of \"frisch
  erschienen\", and word the sentence on the overview so that it covers both."
 },
 {
  "title": "A whole season is called \"nie gesucht\" as soon as one of its episodes was never searched",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/worker/plan.ts",
  "line": 75,
  "scenario": "Ten episodes of a season are open; nine were searched yesterday, one new episode never. \"Als
  Nächstes\" shows \"Staffel 2, eine Suche für 10 Folgen … nie gesucht\" / \"never searched\", while Sonarr
  shows a last search for nine of them. The order is intended, the statement is not true.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s11-last.ts: \"Hafenkante Staffel 2, eine Suche für 10 Folgen | Fehlt 10 fehlen | nie
  gesucht\" with nine of ten episodes searched one day before.",
  "fix": "Send with a season how many of its episodes were never searched and write, for example, \"1 von 10
  nie gesucht\". The order can stay as it is."
 },
 {
  "title": "\"Geprüft gerade eben\" stays on the screen for hours",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 158,
  "scenario": "Leave the overview open in a tab and come back in the evening. It still says \"Geprüft gerade
  eben\" with the numbers from the morning, although the program has checked again since. The page only
  refreshes itself while a check it knows about is running.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s9-misc.ts with the clock moved forward by 8 hours: still \"Radarr 9.9.9 · Geprüft
  gerade eben\". After leaving the page and coming back: \"Geprüft vor 8 Stunden\".",
  "fix": "Refresh \"Übersicht\" and \"Verbindungen\" with show({ stay: true }) when the tab becomes visible
  again (visibilitychange)."
 },
 {
  "title": "\"gestern\", \"letzten Monat\" and \"letztes Jahr\" are often wrong by one",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/words.js",
  "line": 8,
  "scenario": "Elapsed time is rounded down and then expressed with calendar words. A search on Wednesday at
  23:00 reads \"zuletzt gestern\" on Friday at 22:00. On 31 December, a search from 1 December reads \"letzten
  Monat\", and on 25 December one from 28 October does too. In January 2027, December 2025 reads \"letztes
  Jahr\". \"zuletzt letzten Monat\" is also awkward German.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s5-words.ts in both languages. For these times it printed \"zuletzt gestern\" /
  \"searched yesterday\", \"zuletzt letzten Monat\" / \"searched last month\" (twice) and \"zuletzt letztes
  Jahr\" / \"searched last year\".",
  "fix": "Use { numeric: 'always' }: \"vor 1 Tag\", \"vor 1 Monat\", \"vor 1 Jahr\"."
 },
 {
  "title": "Singular forms are missing: \"noch 1 Minuten\", \"1 minutes\", \"1 file … them\"",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/shared.js",
  "line": 134,
  "scenario": "After too many wrong passwords, the last minute of the waiting time reads \"Bitte warte noch 1
  Minuten.\" / \"Please wait 1 minutes.\" On the English hints page a single file reads \"Affected: 1 file
  with “Archive”. Radarr never replaces them\" and \"For 1 file a language is stored … rates them wrongly\"
  (words.js lines 168 to 177).",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s5-words.ts. For 60, 20 and 1 seconds: \"Bitte warte noch 1 Minuten.\" / \"Please wait
  1 minutes.\" The two English hint texts were printed as quoted.",
  "fix": "Choose the word by number (1 Minute / 1 minute), and use \"it\" for one file in the two English
  texts."
 },
 {
  "title": "German grammar: \"der Stand von 25.12.2026\"",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/words.js",
  "line": 102,
  "scenario": "When a check fails and an older result exists, the overview shows \"Zu sehen ist der Stand von
  25.12.2026, 22:55.\" Correct is \"vom\".",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s5-words.ts: \"Zu sehen ist der Stand von 25.12.2026, 22:55.\"",
  "fix": "\"Zu sehen ist der Stand vom …\""
 },
 {
  "title": "Behind a reverse proxy, a stopped Retrievarr is reported as an internal error with a reference to
  the log",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/shared.js",
  "line": 110,
  "scenario": "With the recommended setup (HTTPS through a reverse proxy) Retrievarr is not running. The proxy
  answers 502 with an HTML page. The open page says \"Da ist etwas schiefgegangen. Näheres steht im Log.\",
  but the log contains nothing. Without a proxy the fitting text appears: \"Retrievarr antwortet nicht. Läuft
  das Programm noch?\"",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s9-misc.ts with a simulated 502 answer containing HTML: \"Da ist etwas schiefgegangen.
  Näheres steht im Log.\" Every answer that is not JSON becomes 'internal'.",
  "fix": ".catch(() => ({ error: response.status >= 502 ? 'offline' : 'internal' }))"
 },
 {
  "title": "Tapping the menu entry of the open page does nothing, and on a phone the menu stays open",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/app.js",
  "line": 85,
  "scenario": "On a phone, open the menu and tap the page you are already on: the menu stays open and nothing
  reloads. On a computer the same click does not refresh the page either, which is why users stay stuck on
  \"Noch kein Ergebnis\". Cause: closing the menu and loading depend on hashchange, which does not fire for
  the same address.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s9-misc.ts: after tapping the current entry aria-expanded was still \"true\"; after
  tapping another entry it was \"false\". scratch/s11-last.ts: \"requests caused by the click: 0\".",
  "fix": "Give the menu links an onclick that closes the menu and calls show() when link.hash ===
  location.hash."
 },
 {
  "title": "On low screens the last menu entries, including \"Abmelden\", are cut off and cannot be scrolled
  to",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/style.css",
  "line": 757,
  "scenario": "Phone in landscape (about 300 to 360 px high) or strong browser zoom: the open menu sticks to
  the top (position: sticky) and is about 409 px high. \"Konto\" and \"Abmelden\" lie below the edge, and
  scrolling moves the page but not the menu; they only appear at the very end of the page. With more than 800
  px width the side bar needs about 485 px, so on a laptop at 150 % zoom (about 433 px high) \"Abmelden\" is
  cut off.",
  "evidence": "plausible_from_reading",
  "proof": "Calculated from style.css, not seen in a browser. Small layout: 21 (padding, border) + 40 (first
  row) + 8 + 292 (7 entries of 40 px, 6 gaps of 2 px) + 8 + 40 = 409 px. Wide layout: 48 (padding) + 28 + 48
  (gaps) + 292 + 69 = 485 px. .side has top: 0 and sticky, but neither a maximum height nor overflow.",
  "fix": "Add max-height: 100vh; overflow-y: auto; to .side."
 },
 {
  "title": "Opening the page by the server's name shows a line of code instead of a page",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/server.ts",
  "line": 246,
  "scenario": "RETRIEVARR_HOST is set to the server's IP address as described in the README, and someone types
  http://nas:7387 instead of the IP address. The browser shows {\"error\":\"unknown_host\",\"hint\":\"Set
  RETRIEVARR_PUBLIC_URL to the address you use.\"}, in English only. The refusal itself is intended and right,
  but a user who is not a programmer cannot tell what to do. The README section on access from other devices
  does not mention names either.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s9-misc.ts with the header Host: nas:7387: status 421, content type application/json,
  the text above.",
  "fix": "For GET requests answer 421 with a short plain text in German and English: names only work once
  RETRIEVARR_PUBLIC_URL is set, until then use the IP address. Add one sentence to the README."
 },
 {
  "title": "A password that is too long is refused as too short",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-page/src/web/public/shared.js",
  "line": 158,
  "scenario": "Someone uses a generated password with more than 200 characters when creating the account or
  changing the password. The answer is \"Das Passwort braucht mindestens 12 Zeichen.\" / \"The password needs
  at least 12 characters.\" Nothing mentions the upper limit of 200. Rare, but the message is wrong.",
  "evidence": "confirmed_by_experiment",
  "proof": "Ran scratch/s9-misc.ts with 201 characters as the new password: exactly this message. The field
  has no maxlength, and the server allows 12 to 200 characters (server.ts line 85).",
  "fix": "Change the text to \"Das Passwort braucht 12 bis 200 Zeichen.\" / \"The password needs 12 to 200
  characters.\" Do not add maxlength: browsers would silently cut off a pasted password."
 }
]
```
