# Read: State of the apps

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 09:40 (CET) |
| Runtime | 21 min |
| of which thinking | 7 min |
| Answers / tool calls | 43 / 118 |
| Output tokens | 125,860 |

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

Topic: the reading endpoints of BOTH apps (API v3) that tell whether a search makes sense right now.
Files to start with: src/<App>.Api.V3/Queue/ (QueueController, QueueStatusController, QueueDetailsController,
QueueResource, QueueStatusResource), src/<App>.Api.V3/Health/, src/NzbDrone.Core/HealthCheck/
(HealthCheckService, HealthCheck, Checks/*), src/<App>.Api.V3/DiskSpace/,
src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, src/<App>.Api.V3/RootFolders/,
src/NzbDrone.Core/RootFolders/RootFolderService.cs, src/<App>.Api.V3/Config/MediaManagementConfigResource.cs,
src/Radarr.Api.V3/Movies/MovieController.cs and MovieResource.cs,
src/Sonarr.Api.V3/Episodes/EpisodeController.cs / EpisodeControllerWithSignalR.cs / EpisodeResource.cs,
src/<App>.Api.V3/Commands/.
Questions, for each app:
1. GET /api/v3/queue/status: all fields and what each counts (does totalCount include finished downloads that
   wait for import, failed ones, delayed/pending ones, unknown ones?). Where does the number come from (memory
   or a request to the download client), so how expensive and how old is it?
2. GET /api/v3/queue/details: parameters (movieId; seriesId, episodeIds), all fields of an item, is it a plain
   list. Exactly which values "status", "trackedDownloadStatus" and "trackedDownloadState" can have. Which
   field links the item to a movie or episode, and what about season packs (one entry for each episode)?
3. GET /api/v3/health: fields, possible types, and the complete list of check classes ("source" values) for
   each app, with the type (notice/warning/error) that each can return and a few words on what it means. Mark
   those that mean: no indexer can be searched; indexers are down; no download client or it is not reachable;
   root folder missing. How often are the checks run, so how old can the result be? Is the source value stable
   between the oldest and the newest version?
4. GET /api/v3/diskspace: fields, what it covers, cost, behaviour with network drives or Docker, does it fail
   or leave out a path that cannot be read?
5. GET /api/v3/rootfolder: fields (accessible, freeSpace, unmappedFolders), and is it expensive because it
   lists folders on disk? Does freeSpace become null?
6. GET /api/v3/movie/{id} and GET /api/v3/episode/{id}: fields that matter (monitored, hasFile, isAvailable,
   qualityProfileId, lastSearchTime, movieFile/episodeFile with customFormatScore and qualityCutoffNotMet,
   series with monitored). What do they answer for an id that does not exist (404 with which body)? Does GET
   /api/v3/movie/{id} contain the file with its score, while the list does not?
7. GET /api/v3/command (list) and /api/v3/command/{id}: which commands are contained, does the list show
   searches that a person or another tool started, with their ids in "body"?
8. Is there an endpoint that says cheaply that the app is ready (for example ping or system/status), and what
   do the endpoints answer while the app is still starting up or migrating its database?

Answer every question with its own entry in "facts" (more than one if the two versions or apps differ). Be
exact with names, format strings and values: the tool is built from your answers.
```
