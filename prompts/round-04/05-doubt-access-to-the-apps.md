# Doubt: Access to the apps

[← All prompts](../README.md) · [Report](../../docs/reports/round-04.md)

|  |  |
|---|---|
| Part of | Round 4: attacks on the improved version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 00:54 (CET) |
| Runtime | 20 min |
| of which thinking | 7 min |
| Answers / tool calls | 36 / 85 |
| Output tokens | 92,090 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered, and the code for it does not exist yet. TypeScript on Bun 1.4.5, no runtime
dependencies, plain JavaScript in the browser. Two processes: src/web (page, account, sessions) and src/worker
(connections, encrypted API keys, reads the apps), talking through a socket file with a fixed command list in
src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

Three review rounds are done and their findings are fixed. This is a last look at what changed since the third
round. The file scratch/changes.diff in your copy shows the changes of your topic; the files themselves hold
the current state. Concentrate on mistakes that these changes brought in and on anything they left half done.
Older code counts only where it works together with them.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde4-reader
Put scripts into <workspace>/runde4-reader/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test test/<name>.test.ts --timeout=20000" runs one test file; node_modules is missing on purpose, so do
not run the type check). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder, test/browser.ts is a tiny stand-in for
a browser that runs the page.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start, and only that. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Socket paths must stay below about 100 characters, so leave TEMP as it is or
use a short one. Use only localhost and only programs you started yourself. Never contact other hosts in the
local network, and never look for real API keys on this computer: invent your own. Public web pages may be
read if your topic needs them, but never send anything about this user, this computer or this project to a
website. Do not use browser-automation or desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "A hostile Sonarr can fill several gigabytes of worker memory: raw episodes with all their
  languages stay in memory until each list ends, and the 200,000 cap is not counted across parallel lists",
  "severity": "medium",
  "file": "src/worker/library.ts",
  "line": 259,
  "scenario": "A taken-over Sonarr (or whoever impersonates it on a plain http:// address) answers /episode
  with 200,000 monitored episodes, each with 100 entries {\"name\":\"\"} in `languages`. For Radarr, every
  file goes through toFile() as soon as it is read. For Sonarr, monitored() first collects the complete raw
  items, including `languages` and `audioLanguages`, and toFile() runs only after the whole list has arrived.
  So 'decides while reading' does not hold there. Four lists are read at once and `total` is only added after
  a list is finished, so each list may reach 200,000 raw episodes by itself. LONG.bytes was raised from 100 to
  400 MB in this round, which now lets a full list of this kind (283 MB) through. Before, about 70,000 such
  episodes fitted into one list (calculated, not measured). On a small home server the worker may run out of
  memory, and after a restart scanner.start() checks the same app again at once. The accepted limit in
  SICHERHEITSKONZEPT.md line 147 ('etwa ein halbes Gigabyte ... Mehr verhindert die Obergrenze von 200.000
  Einträgen je App') and the comment on LONG in arr.ts ('this needs no memory') are therefore wrong. Expected:
  the raw parts are dropped item by item and the cap covers all lists together.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/raw-server.ts and raw-measure.ts, with the server in its own process and the real
  loadLibrary.\n- 1 list x 200,000 episodes: '283 MB in total', 'live heap while all lists are open (after a
  full GC): 1521 MB, rss 2018 MB', peakRssMB 2309, finished in 11.3 s.\n- It grows evenly: 25,000 episodes =
  192 MB live, 4 x 12,500 = 382 MB live.\n- 4 x 100,000 episodes (3 languages each): 'all 4 lists sent', so
  400,000 raw entries were in memory together before 'ArrError: too_large'.\n- Four full lists of the first
  kind would be about 6 GB. That is extrapolated; I did not run it, to spare the computer.\n- Other hostile
  data (200,000 episodes with texts of full length, scratch/hostile.ts): peak 2230 MB, 719 MB afterwards.",
  "fix": "In episodes(), call readList directly and build the finished entry (with toFile) inside the
  callback, as movies() does for its files. Count there with `if (++total > MAX_ITEMS) throw new
  ArrError('too_large')`. Tried in scratch/fixed: the same 283 MB list peaks at 155 MB with 43 MB live, 4 x
  100,000 stops with a peak of 147 MB, and the library, plan and robust tests still pass. The memory test in
  robust.test.ts only covers Radarr and only looks after the check, so add a Sonarr case that measures while
  the list is open."
 },
 {
  "title": "Sorting 'open items' still blocks the worker for 5 to 9 seconds and takes about 780 MB more per
  request, because NFKD makes a title up to 18 times longer",
  "severity": "low",
  "file": "src/worker/handlers.ts",
  "line": 184,
  "scenario": "A hostile Radarr or Sonarr sends 200,000 titles made of the character U+FDFA. nameToSort cuts
  to 60 characters first and normalizes afterwards, and NFKD turns each of these characters into 18. Every
  name then has 1,080 characters, and all 200,000 are kept at once for the sort. This happens again each time
  the page 'Offen' is opened, a filter is changed or more rows are loaded. Meanwhile the worker answers
  nothing, also not for other connections. On a home server several times slower than this computer, one
  request could pass the 20 seconds after which the web process gives up (not measured there). nameToSort was
  added in this round to prevent exactly such slow sorting. The existing test uses 10,000 titles with accents
  only and does not notice this.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/names.ts with 200,000 titles: 'ligature ms per request [5673, 5806, 5249] rss before 281
  MB, peak 1059 MB, library heap 153 MB; one name has 1080 characters'. The control with long plain titles of
  the same length: 1267 to 1422 ms, peak 246 MB. While other checks were running (scratch/slow.ts), the same
  command took 6931 and 8644 ms.",
  "fix": "Use normalize('NFD') instead of 'NFKD'. Accents are still separated and removed, but ligatures no
  longer grow. Measured in scratch/fixed: 1578 to 1645 ms and a peak of 355 MB. Add U+FDFA to the test with
  slow titles."
 },
 {
  "title": "'Als Nächstes' mixes two different plans without a notice if the settings change between two parts
  of the list",
  "severity": "low",
  "file": "src/web/public/app.js",
  "line": 212,
  "scenario": "The plan is open on the PC. On the phone or in a second tab the user changes the shares or the
  searches per day. Back on the PC, 'Weitere anzeigen' loads page 2 of the new plan and puts it behind page 1
  of the old one. The new check for matching pages only compares `checkedAt`, but the plan also depends on the
  settings (planOf in handlers.ts, returned at line 131). Searches are then missing or appear twice, the day
  headings jump, and the summary above still shows the old numbers. Expected: the list starts again, as it
  does after a new check.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/plan-pages.test.ts runs the real page against the real program with the demo library and
  changes shares and perDay between the two parts: 'same checkedAt true total 132 106 days 3 6', 'shown 100
  twice 2 notice false', 'headings Tag 1 | Tag 3 | Tag 4 | Tag 5 | lead: 132 Suchen wären geplant. Bei
  höchstens 50 am Tag dauert ein Durchgang 3 Tage.' Of the first 100 searches of the new plan, 22 are not in
  the shown list.",
  "fix": "Let the mark of an answer also change with the settings, for example by remembering the time of
  settings.set and returning the later of the two times for `plan`. The notice should then say that the list
  has changed, not that there was a new check."
 },
 {
  "title": "The count of audio tracks counts words instead of tracks, so a track tagged with two languages
  hides one without a language and German is reported as missing",
  "severity": "low",
  "file": "src/worker/languages.ts",
  "line": 73,
  "scenario": "A recording in a .ts file has one track tagged with two languages and a second track without
  any tag, which is the German one. ffprobe writes several languages of one MPEG-TS track with commas, for
  example 'eng,fre'. The app reports audioLanguages 'eng,fre' and audioStreamCount 2. audioCodes splits at
  every character that is not a letter, finds two words for two tracks and does not add 'und'. The hint then
  claims that the stored language German has no audio track, although one track is unknown. Expected: 'cannot
  be judged', as for 'eng' with 2 tracks. This needs a rare file, but it produces the wrong statement that the
  new counting is meant to prevent.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/tag.ts, from the answer of the fake Radarr to findHints: 'control: eng + track without tag
  (2 tracks)  null no hint', but 'ts: \"eng,fre\" + track without tag (2 tracks)  [\"German\"] HINT {...
  \"unheard\":[\"German\"],\"audio\":\"eng, fre\"}'. The form 'eng,fre/' gives the same wrong hint. The comma
  form is in the public ffmpeg source, libavformat/mpegts.c, case ISO_639_LANGUAGE_DESCRIPTOR (language[i + 3]
  = ','). Both apps join the tracks with '/' (MediaInfoResource.cs). I had no real file of this kind.",
  "fix": "Count the parts between '/' that contain a letter and compare that number with `tracks`, for example
  `text.split('/').filter((tag) => /[a-z]/i.test(tag)).length < tracks`. Keep splitting into codes as it is."
 },
 {
  "title": "An audio code that the list does not know counts as proof that the stored language is missing",
  "severity": "low",
  "file": "src/worker/languages.ts",
  "line": 82,
  "scenario": "Every three-letter code outside the list is treated as some other, known language.\n(1)
  Croatian and Serbian had the official codes 'scr' and 'scc' until 2008. For an old file with such a track,
  Retrievarr says that Croatian or Serbian has no audio track, although it does.\n(2) The codes qaa to qtz are
  reserved for private use and say nothing about the language, but only 'qaa' is treated as unclear. A file
  with 'eng/qad' and the stored language German is reported as having no German track.\n(3) Azerbaijani and
  Uzbek, which the current development version of Sonarr 5 has, are missing from the list. A wrong entry of
  these two is never noticed.\nExpected: no claim where the code is unknown or has no fixed meaning.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/tag.ts: 'old code scr ... [\"Croatian\"] HINT', 'old code scc ... [\"Serbian\"] HINT',
  'private code qad next to eng [\"German\"] HINT', but 'private code qaa next to eng null no hint'.
  scratch/langs.ts: 'NOT NOTICED Azerbaijani without track []', 'NOT NOTICED Uzbek without track []'. The
  Library of Congress lists 'hrv [-scr]' as deprecated since 2008-06-28 and reserves qaa to qtz for local use.
  I had no real file with these codes.",
  "fix": "Add 'scr' to Croatian and 'scc' to Serbian, add Azerbaijani ['aze'] and Uzbek ['uzb'], and treat
  every code that matches /^q[a-t][a-z]$/ as unclear instead of only 'qaa'."
 },
 {
  "title": "The hint states as a fact that a stored language has no track and advises changing it, although
  the track may only be labelled wrongly",
  "severity": "low",
  "file": "src/web/public/words.js",
  "line": 214,
  "scenario": "In a Matroska file, a missing language entry means English by definition, and ffprobe reports
  it as 'eng'. A German .mkv whose audio track has no language entry therefore arrives as 'eng' with one
  track, not as 'und'. Retrievarr says that German is stored but has no audio track, and advises: 'den Titel
  öffnen und die Sprache der Datei berichtigen'. Someone who follows this sets a German file to English. With
  a profile that demands German, the file then counts as violating the profile, and a later version would
  search for a replacement. The program cannot detect this, but the text could say so. This wording is older
  than the current changes; I report it because a wrong statement about German audio was named as the worst
  case.",
  "evidence": "plausible_from_reading",
  "proof": "scratch/tag.ts: 'mkv track without language element -> eng [\"German\"] HINT {...
  \"unheard\":[\"German\"],\"audio\":\"eng\"}'. Public ffmpeg source, libavformat/matroskadec.c line 673:
  MATROSKA_ID_TRACKLANGUAGE has the default { .s = \"eng\" }. The apps pass on the language that ffprobe
  reports (VideoFileInfoReader.cs). I did not test a real file and cannot say how common this is.",
  "fix": "Only change the text, for example: 'Höre kurz hinein, denn Tonspuren können falsch beschriftet sein.
  Stimmt die Tonspur, dann in Radarr den Titel öffnen und die Sprache der Datei berichtigen.' And the same in
  English."
 }
]
```
