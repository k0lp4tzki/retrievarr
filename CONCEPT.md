# Retrievarr: concept

As of December 28, 2026. "Retrievarr" is a working title. Version 0.4 is built. How to start it is described in [GUIDE.md](GUIDE.md). The security rules are in [SECURITY-CONCEPT.md](SECURITY-CONCEPT.md).

## 1. The task in one sentence

Retrievarr starts searches in Radarr and Sonarr for everything that is missing or not yet good enough according to the profile, and does so gently, traceably and securely.

**Why this is needed:** After the first search, Radarr and Sonarr only watch what newly appears on the indexers. Older movies and episodes are therefore left behind.

## 2. Who does what

| Radarr and Sonarr | Retrievarr |
|---|---|
| define profiles, scores and language | reads the profiles and follows them |
| rate, choose, download, import and replace releases | only decides **what** is searched for, **when** and **how often** |

**Retrievarr explicitly does not:** choose releases, download, delete or replace files, change profiles, clean up queues, accept requests or contact indexers directly.

## 3. What is searched

All classes follow only from the profile in Radarr or Sonarr. Only what is monitored there is searched.

| Class | Condition |
|---|---|
| A. Violates the profile | The file is below the minimum score, for example because of the wrong language |
| B. Missing | monitored, released, no file |
| C. Quality too low | The file is below the quality cutoff, even if the cutoff is a group |
| D. Score too low | The file is below the target score |

- **What the app would turn down anyway is not searched.** Once a file has reached the quality cutoff and the target score, it is finished, even if the minimum score is higher.
- **No upgrade is possible** if upgrades are switched off in the profile, or if the existing quality ranks above the cutoff but is not allowed in the profile. The overview counts such files separately and explains them under "Hints".
- For movies, "released" depends on the release date that Radarr gives. Otherwise, with the setting "Announced", every planned movie would count as missing. If Radarr gives no date, the year counts.
- Each class can be switched off on its own and has its **own share of the search budget**. This way, many missing episodes never push out the upgrades. Default: 4 to 3 to 2 to 1 for A to D.
- Retrievarr leaves new releases to Radarr and Sonarr at first. Default: 14 days.

**Trial on a real library:** There, version 0.1 found files without German audio that violate the profile. Newtarr saw only a few of them, because it only checks whether a file is missing or whether its quality is below the cutoff.

## 4. How it searches

- **One search after the other:** In each app, at most one search by Retrievarr runs at a time, always for exactly one movie, one episode or one season. Shortly before each search, Retrievarr reads the title once more. If the title has reached its target in the meantime, is no longer monitored or is already downloading, it is not searched.
- **Season instead of single episode:** If at least 4 episodes of a season are open, one search covers the season. If all of it is open, 2 are enough: Sonarr accepts a pack with the whole season only in a season search. If one of its episodes is not monitored, it stays at 4, because Sonarr then turns such packs down. What is still too new does not count as open. A file with several episodes counts once here. Specials and anime stay single, because Sonarr asks for each of their episodes anyway.
- **When a whole season is not searched:** In a season search, Sonarr may download or replace every monitored episode. So if one of them is already downloading, or its reason is switched off, Retrievarr searches the others one by one. If an open episode was searched or downloaded in the last 7 days, the season waits until those days are over.
- **Side effect of a season search:** If Sonarr prefers PROPER and REPACK, which is the default, it can also replace finished episodes with a corrected edition of the same quality. If "Propers and Repacks" in Sonarr is set to "Do not Prefer", this does not happen.
- **Limits:** An upper limit per hour and for 24 hours, per app. The default is 5 and 50, and you can set at most 20 and 200. The searches of an hour are spread evenly, so with 5 there is one every 12 minutes.
- **Order:** First what has never been searched, then whatever was searched longest ago.
- **Waiting time after a search without success:** 7, 14, 30, then 90 days. If the rules in the profile or the reason change, the count starts again. The same thing is never searched again before 7 days have passed. Searches that do not come from Retrievarr count too, and so does everything that was in the queue. If you add an indexer, you can shorten all waiting times to 7 days. The server's clock applies: if someone sets it forward by days, something that was searched only recently can be searched again. If it is set back, this can happen to what was in the queue or was searched by Radarr or Sonarr themselves.
- **Holding back:** No new searches in these cases:
  - 20 downloads are pending in the app. Retrievarr's own always count, others only while they are downloading or about to.
  - After all downloads that are still to come, less than 50 GB would stay free on the disk of the library, or the app cannot reach the folder. This applies only to titles in that folder.
  - According to the app, no indexer or no download client is ready, the app does not answer, or another search is running there.
  - More than 20 files have vanished within 24 hours. In that case, perhaps only a disk is missing, and searching continues only when the app finds them again or you say that they are really gone. If a file turns out to be missing only at the last look before a search, Retrievarr first checks the whole library.
- **Planned:** Adjustable quiet hours and loop protection: if the same title is replaced three times within 30 days, Retrievarr pauses it and reports that.

## 5. What the user sees

1. **Overview:** What is running or when the next search comes, how much of the budget is used, what was searched in the last 14 days and is planned for the next 14, and how much of the library has reached its target. Whatever someone has to act on is written out in full. What passes by itself is behind "Why?". As soon as searching is switched on for an app, the button for the emergency stop is on every page.
2. **Up next:** The planned searches with their reason, for example "Score -33,500, at least 7,000 is required". After that, what is already in the queue and what still has to wait.
3. **History:** For each search, the time, the reason and whether a download started at once. Whether it was imported and the target was reached is planned.
4. **Open:** Everything that does not match the profile and can be searched, sorted by title. It can be narrowed down to one class.
5. **Hints:** Anything unusual that prevents upgrades, only as a hint and without changing anything:
   - upgrades switched off in the profile
   - existing quality not allowed in the profile
   - PROPER and REPACK count more than the score in the app
   - audio track and stored language contradict each other
   - file analysis switched off
   - no recycling bin set up
6. **Connections:** The apps with address and key. The key is never shown again.
7. **Settings:** Limits and shares, later also quiet hours.
8. **Account:** Password, signing out on all devices and the event list.

The interface is in German and English, light and dark.

## 6. Modes

- **Dry run (default):** shows what would be searched, but starts nothing.
- **Active:** starts searches. You switch it on deliberately for each app, with your password. If a connection gets a new address, it goes back to a dry run.
- **Emergency stop:** halts all apps at once and stays on after a restart. It, too, ends only with the password. An app still finishes the searches and downloads it has already taken over.

## 7. A deliberate limit

The profile always has the last word. Example: if 1080p ranks above 720p in the profile, Sonarr does not replace an English 1080p episode with a German one in 720p. Retrievarr does not work around this, but keeps searching for a version that fits.

The app also decides how the search is done. In a season search, Sonarr reads only about the first 1000 results per request to an indexer. If there are more for a series, a single episode can get lost among them. If a "Maximum Single Episode Age" is set for an indexer in Sonarr, Sonarr takes only whole packs from it for older seasons. If you want single episodes as well, set it to 0 there.

## 8. Stages

| Version | Content |
|---|---|
| 0.1 | Login, connections, sorting into classes, dry run, hints. Read-only |
| 0.2 | Starting searches with limits, waiting times, season search, emergency stop and history |
| 0.3 | Docker image with separate users for the page and the worker, templates for Unraid |
| 0.4 | New overview with countdown, limits and calendar in place of long texts, choice between light and dark |
| next | Tracking results, loop protection, quiet hours |
| 1.0 | Documentation, independent security review |
| later | more apps, notifications, login via OIDC |

## 9. Assumptions that still have to be confirmed

- Until 1.0 only Radarr and Sonarr, each with several instances.
- Always starts as a dry run.
- TypeScript with Bun, SQLite, AGPL-3.0 license.
- Two containers from the same image instead of one. Only this way do the web interface and the worker get truly separate users.
