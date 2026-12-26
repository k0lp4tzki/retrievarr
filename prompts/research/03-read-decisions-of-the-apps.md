# Read: Decisions of the apps

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 09:40 (CET) |
| Runtime | 28 min |
| of which thinking | 7 min |
| Answers / tool calls | 51 / 127 |
| Output tokens | 143,419 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You read PUBLIC SOURCE CODE on GitHub and report facts. Repositories: Radarr/Radarr and Sonarr/Sonarr (C#).
How to read: "curl -s https://raw.githubusercontent.com/<owner>/<repo>/<tag or branch>/<path>" piped through
sed/grep in Bash, or WebFetch. For finding files: "curl -s
https://api.github.com/repos/<owner>/<repo>/git/trees/<tag>?recursive=1" (rate limit about 60 calls an hour
for everybody together on this machine, so call the API as rarely as possible and prefer raw files), tags:
"git ls-remote --tags https://github.com/<owner>/<repo>.git" (no rate limit).
Only reading. Do not contact any other host, do not create files except inside <workspace>/recherche (create
it if you need it), never write anything elsewhere, never touch a running Radarr or Sonarr, and put no
personal details into any request.
Versions that matter, for each app two of them:
- Radarr: the oldest supported one is 5.10.4 (take the tag v5.10.4.*), and the newest release tag you find
  (v6.* or v7.*; the installation in question is <version> if such a tag exists).
- Sonarr: the oldest supported one is 4.0.10 (take the tag v4.0.10.*), and the newest v4.0.* release tag (the
  installation in question is <version> if such a tag exists).
If a tag does not exist, say so plainly and use the closest one or the default branch, and name what you used.
Report what the code DOES, not what documentation or memory says. Every fact needs the file and the tag you
read it in, plus a very short quote (one line at most) as evidence. If something cannot be settled from the
source, say "open" instead of guessing.

Why this is needed: a small self-hosted tool will send exactly three commands through POST /api/v3/command:
MoviesSearch (Radarr), EpisodeSearch and SeasonSearch (Sonarr). It has to know exactly what these do, how to
see their outcome, and what to look at before sending one (item still monitored and open, already in the
queue, queue full, disk full, app reporting trouble with indexers or download clients).

Topic: what the decision engine of BOTH apps does with the results of such a search, i.e. what the tool may
rely on and what not.
Files to start with: src/NzbDrone.Core/DecisionEngine/Specifications/ (in older versions also .../RssSync and
.../Search): DelaySpecification, QueueSpecification, FreeSpaceSpecification, UpgradeDiskSpecification,
UpgradeAllowedSpecification, CutoffSpecification, MonitoredMovieSpecification / MonitoredEpisodeSpecification,
AvailabilitySpecification, HistorySpecification, AlreadyImportedSpecification, BlocklistSpecification,
FullSeasonSpecification, SeasonPackOnlySpecification, MultiSeasonSpecification;
src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs;
src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs,
src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, src/NzbDrone.Core/Indexers/IndexerFactory.cs and
IndexerStatusService.cs / ProviderStatusServiceBase.cs.
A search from POST /api/v3/command has the trigger "Manual" and is therefore "user invoked" but not
interactive (check this first).
Questions, for each app:
1. Which specifications are skipped or behave differently for a user invoked, non-interactive search (delay
   profile, monitored, availability, history, blocklist, minimum age)? In particular: can an unmonitored item
   be downloaded by this?
2. Queue: if a release for the same item is already being downloaded, what decides whether another one is
   grabbed on top? Can a search lead to two downloads of the same item?
3. Free space: when is a release refused because of too little space, which setting
   (minimumFreeSpaceWhenImporting, skipFreeSpaceCheckWhenImporting) and which folder count, and is that enough
   to rely on?
4. Season packs in Sonarr: when some episodes of the season already have a file that is as good as or better
   than the pack, is the pack refused as a whole, or are good files replaced? What about episodes that are not
   monitored?
5. Can a user invoked automatic search ever replace a file by a worse one according to the profile, or grab
   something that scores lower than what is there?
6. Loops: can the same release be grabbed again and again if its file is rated lower after the import than
   before (history, already imported)? Which of these checks apply to searches and not only to RSS?
7. Which indexers are asked (enableAutomaticSearch), what happens with those that are temporarily disabled
   after errors (backoff), and does a user invoked search override that? What if the indexer answers with "too
   many requests" (429)?
8. If grabbing fails because the download client is not reachable: what happens (pending releases? error?
   message of the command)?

Answer every question with its own entry in "facts" (more than one if the two versions or apps differ). Be
exact with names, format strings and values: the tool is built from your answers.
```
