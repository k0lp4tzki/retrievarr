# Verify: State of the apps

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 10:01 (CET) |
| Runtime | 36 min |
| of which thinking | 13 min |
| Answers / tool calls | 80 / 180 |
| Output tokens | 196,367 |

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

Someone else has read the source on this topic:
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

Their report:
{"facts":[{"question":"1 queue/status: fields and how they count","answer":"GET /api/v3/queue/status returns
one object: totalCount, count, unknownCount (integers) and errors, warnings, unknownErrors, unknownWarnings
(booleans). totalCount = all queue entries + pending releases. count = queue entries with a known movie
(Sonarr: known series) + pending releases. unknownCount = queue entries without a known movie/series; pending
releases are never in it. errors / warnings = at least one known entry has trackedDownloadStatus error /
warning; unknownErrors / unknownWarnings = the same for unknown entries. Pending releases never influence the
booleans. Radarr counts one per download. Sonarr counts one per EPISODE: a season pack with 10 matched
episodes adds 10.","app":"both","oldest":"Same calculation (v5.10.4.9218, v4.0.10.2544). Only difference:
errors and unknownErrors can never become true there, because the status Error is never set.","newest":"Radarr
v7.1.2.11103, Sonarr v4.0.20.3014","source":"src/Radarr.Api.V3/Queue/QueueStatusController.cs and
src/Sonarr.Api.V3/Queue/QueueStatusController.cs, GetQueueStatus(); src/NzbDrone.Core/Queue/QueueService.cs,
MapQueue()","evidence":"TotalCount = queue.Count + pending.Count,"},{"question":"1 queue/status: what is
included and what is not","answer":"Included: queued, paused and running downloads; finished downloads that
wait for import, are blocked or are being imported (states importPending, importBlocked, importing); downloads
the app does not recognise (unknown); pending releases held back by a delay profile or because no download
client was available. Failed downloads: only while the state is failedPending (normally only until the next
processing run), or permanently if the app did not grab them itself (they then stay in state downloading with
a warning). NOT included: imported, processed failed and ignored downloads; completed downloads if completed
download handling is switched off; pending releases with reason Fallback; everything from a client that is
unreachable or in back-off. Of several pending releases for the same movie/episode only the best one
counts.","app":"both","oldest":"Same rules. Radarr v5.10.4.9218 only: if handling the title throws an
exception, the download is missing from the queue completely; v7.1.2 shows it with a
warning.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs,
DownloadIsTrackable() and ProcessClientDownloads();
src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, GetPendingQueue()","evidence":"if
(trackedDownload.State == TrackedDownloadState.Imported ||"},{"question":"1 queue/status: origin, cost and age
of the number","answer":"No request to the download client. The queue part is a static list in memory; the
pending part is read from the database on every request (including title parsing and custom format
calculation). So the call is cheap unless very many releases are pending. The list is replaced by the task
RefreshMonitoredDownloads: Sonarr every 1 minute (fixed); Radarr every checkForFinishedDownloadInterval
minutes (field in config/downloadclient, default 1, minimum 1). The scheduler ticks every 30 s. After a grab
or an import an extra refresh is requested, 5 s later. The refresh runs on the shared command threads (3 by
default), so long searches can delay it. Typical age: up to about 1 to 1.5 minutes. Freshness can be checked
with GET /api/v3/system/task (plain list; id, name, taskName, interval in minutes, lastExecution,
lastStartTime, nextExecution, lastDuration), entry with taskName RefreshMonitoredDownloads; lastExecution is
also updated when the run failed.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Queue/QueueService.cs, Handle(TrackedDownloadRefreshedEvent);
src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs;
src/<App>.Api.V3/System/Tasks/TaskResource.cs","evidence":"_queue = message.TrackedDownloads"},{"question":"1
queue/status: 0 entries can also mean 'client not reachable'","answer":"If a download client cannot be
reached, its request throws, the list for this client stays empty and all its downloads disappear from the
queue at the next refresh. The same happens while the client is in back-off, because it is not asked at all.
After an app start the list is empty until the first refresh (about 30 s or longer). totalCount 0 is therefore
only reliable if health contains neither DownloadClientCheck (type error) nor DownloadClientStatusCheck, and
if lastExecution of RefreshMonitoredDownloads is later than startTime from
system/status.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs, Refresh()
and ProcessClientDownloads(); TrackedDownloadService.cs, UpdateTrackable()","evidence":"// TODO: Stop tracking
items for the offline client"},{"question":"1 and 2: queue/status and queue/details can answer HTTP
500","answer":"In the oldest versions a pending release whose movie/series has been deleted makes both
endpoints answer 500 until the housekeeping removes the entry (the method returns null for the whole list).
The newest versions skip such an entry. The tool should treat a 500 here as 'state unknown', not as 'queue
empty'.","app":"both","oldest":"Different: Radarr v5.10.4.9218 and the Sonarr builds v4.0.10.2544 and
v4.0.10.2579 have the fault. Sonarr is fixed from build v4.0.10.2624 on.","newest":"Radarr v7.1.2.11103,
Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs,
IncludeRemoteMovies() / IncludeRemoteEpisodes(); PendingReleaseRepository.cs,
WithoutFallback()","evidence":"oldest: return null; newest: continue;"},{"question":"2 queue/details:
parameters and fields (Radarr)","answer":"GET /api/v3/queue/details with movieId (one single id, optional) and
includeMovie (default false). Without movieId everything is returned. Plain JSON array, not paged; nothing
found = [] with 200. Fields of an item: id, movieId, movie (only with includeMovie=true), languages, quality,
customFormats, customFormatScore, size, title, sizeleft, timeleft, estimatedCompletionTime, added, status,
trackedDownloadStatus, trackedDownloadState, statusMessages, errorMessage, downloadId, protocol,
downloadClient, downloadClientHasPostImportCategory, indexer, outputPath. Mind the spelling: sizeleft and
timeleft with a lower-case l. Link to the movie: movieId (field is missing for unknown downloads). One entry
per download. Unlike this endpoint, the paged GET /api/v3/queue leaves out unknown downloads by default
(includeUnknownMovieItems=false).","app":"radarr","oldest":"Same parameters and field names. status is a free
text there instead of an enum, with the same
texts.","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Queue/QueueDetailsController.cs, GetQueue();
src/Radarr.Api.V3/Queue/QueueResource.cs","evidence":"GetQueue(int? movieId, bool includeMovie =
false)"},{"question":"2 queue/details: parameters and fields (Sonarr)","answer":"GET /api/v3/queue/details
with seriesId (one id) or episodeIds (repeatable: episodeIds=1&episodeIds=2), plus includeSeries and
includeEpisode (both default false). If seriesId is given, episodeIds is ignored. Without both, everything is
returned. Plain JSON array, not paged; nothing found = [] with 200. Fields as in Radarr, but with seriesId,
episodeId, seasonNumber, series, episode and episodeHasFile instead of movieId and movie. sizeleft and
timeleft also with a lower-case l.","app":"sonarr","oldest":"Same parameters and field names (v4.0.10.2544).
status is a free text in builds 2544 and 2579, an enum from 2624 on; same
texts.","newest":"v4.0.20.3014","source":"src/Sonarr.Api.V3/Queue/QueueDetailsController.cs, GetQueue();
src/Sonarr.Api.V3/Queue/QueueResource.cs","evidence":"if (seriesId.HasValue)"},{"question":"2 queue/details:
values of status, trackedDownloadStatus, trackedDownloadState","answer":"All values are camelCase strings.
status: queued, paused, downloading, completed, failed, warning (from the client) and delay,
downloadClientUnavailable (pending releases). unknown exists only as an emergency value in the newest
versions; fallback is in the enum but such entries are filtered out before. trackedDownloadStatus: ok,
warning, error. trackedDownloadState: downloading, importBlocked, importPending, importing, imported,
failedPending, failed, ignored. In the queue practically only downloading, importBlocked, importPending,
importing and failedPending are visible, because imported, failed and ignored entries are removed. Pending
releases have neither trackedDownloadStatus nor trackedDownloadState (the fields are
missing).","app":"both","oldest":"trackedDownloadState: same eight values. status: same texts, but no unknown.
trackedDownloadStatus: error is defined but never set in v5.10.4.9218 and v4.0.10; in the newest versions it
is set when a rejected import is treated as a failed download (RejectedImportService calls
Fail()).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Queue/QueueStatus.cs;
src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownload.cs (enums TrackedDownloadState,
TrackedDownloadStatus); src/NzbDrone.Core/Download/DownloadItemStatus.cs;
src/NzbDrone.Core/Download/RejectedImportService.cs","evidence":"public enum
TrackedDownloadState"},{"question":"2 queue/details: link to the episode, season packs, pending
releases","answer":"episodeId (plus seriesId and seasonNumber) links an entry to an episode. A download with
several episodes, for example a season pack, produces one entry for each matched episode: own id, the same
downloadId and title, and the FULL size and sizeleft in every entry. To count downloads or add up sizes, group
by downloadId. If the series is known but no episode was matched, there is one entry with seriesId and without
episodeId; it is found with seriesId but not with episodeIds. Completely unknown downloads have neither field.
Pending releases: also one entry per episode; no downloadId, no statusMessages, no outputPath. In Radarr there
is always exactly one entry per download.","app":"sonarr","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Queue/QueueService.cs, MapQueue() and
MapQueueItem(); src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs,
GetPendingQueue()","evidence":"foreach (var episode in
trackedDownload.RemoteEpisode.Episodes)"},{"question":"3 health: fields, types, how the list is
built","answer":"GET /api/v3/health returns a plain JSON array of items with source, type, message, wikiUrl
(id is 0 and therefore missing). type: notice, warning, error; ok exists internally but never appears, because
passed checks are removed from the list. source = class name of the check; at most one entry per source. []
means: everything passed OR not checked yet. message is translated into the UI language set in the app and
contains names and paths: do not evaluate it. The end of wikiUrl (from #) is a fixed marker for the reason and
independent of the language. The answer comes from memory and costs nothing. There is no time of the check in
the answer.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/<App>.Api.V3/Health/HealthController.cs and HealthResource.cs;
src/NzbDrone.Core/HealthCheck/HealthCheckService.cs, Results() and ProcessHealthChecks();
HealthCheck.cs","evidence":"Source = model.Source.Name,"},{"question":"3 health: complete list of sources
(Radarr, 35 in 7.1.2)","answer":"WARNING only: AllowedHostsCheck (no list of allowed host names and login not
always required), ApiKeyValidationCheck (API key too short), AppDataLocationCheck (data folder inside the
program folder), DownloadClientRemovesCompletedDownloadsCheck (client removes finished downloads itself),
DownloadClientRootFolderCheck (client downloads into a root folder), DownloadClientSortingCheck (client sorts
files itself), ImportMechanismCheck (completed download handling is off), IndexerDownloadClientCheck (indexer
points to a missing or disabled client), IndexerJackettAllCheck (unsupported Jackett 'all' address),
IndexerSearchCheck [MARK: NO INDEXER CAN BE SEARCHED], PTPOldSettingsCheck (outdated indexer settings),
ReleaseBranchCheck (unknown update branch), SlackUrlCheck (Discord address in a Slack notification). ERROR
only: ImportListRootFolderCheck (root folder of an import list missing), MountCheck (library is mounted
read-only), MovieCollectionRootFolderCheck (root folder of a collection missing), NamingConfigCheck (outdated
naming tokens), OidcConfigurationCheck (OIDC login set up incorrectly), ProxyCheck (proxy does not work),
RecyclingBinCheck (recycle bin not writable), RemotePathMappingCheck (download path not usable),
RemovedMovieCheck (movie deleted from TMDb), RootFolderCheck [MARK: ROOT FOLDER MISSING], SqliteVersionCheck
(SQLite too old), SystemTimeCheck (clock off by a day or more). ERROR or WARNING: DownloadClientCheck [MARK:
NO DOWNLOAD CLIENT (warning) / NOT REACHABLE (error)], DownloadClientStatusCheck [MARK: clients blocked after
failures; error = all, warning = some], ImportListStatusCheck (lists blocked; error = all),
IndexerLongTermStatusCheck [MARK: INDEXERS DOWN for more than 6 h; error = all, warning = some],
IndexerStatusCheck [MARK: INDEXERS DOWN for less than 6 h; error = all, warning = some], IndexerRssCheck
(error = no indexer with RSS, warning = all RSS indexers blocked), NotificationStatusCheck (notifications
blocked; error = all), UpdateCheck (error = update cannot be installed, warning = new version available).
NOTICE, WARNING or ERROR: PackageGlobalMessageCheck (message of the package maintainer),
ServerSideNotificationService (message from the project's own server).","app":"radarr","oldest":"v5.10.4.9218:
32 sources, the same without AllowedHostsCheck, NamingConfigCheck and OidcConfigurationCheck; same
types.","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/HealthCheck/Checks/*.cs (34 classes) and
src/NzbDrone.Core/HealthCheck/ServerSideNotificationService.cs","evidence":"public class IndexerSearchCheck :
HealthCheckBase"},{"question":"3 health: complete list of sources (Sonarr, 29 in 4.0.20)","answer":"WARNING
only: AllowedHostsCheck, ApiKeyValidationCheck, AppDataLocationCheck,
DownloadClientRemovesCompletedDownloadsCheck, DownloadClientRootFolderCheck, DownloadClientSortingCheck,
ImportMechanismCheck, IndexerDownloadClientCheck, IndexerJackettAllCheck, IndexerSearchCheck [MARK: NO INDEXER
CAN BE SEARCHED], MetadataCheck (Kometa metadata will be dropped). ERROR only: ImportListRootFolderCheck,
MountCheck (series drive mounted read-only), ProxyCheck, RecyclingBinCheck, RemotePathMappingCheck,
RemovedSeriesCheck (series deleted from TheTVDB), RootFolderCheck [MARK: ROOT FOLDER MISSING],
SystemTimeCheck. ERROR or WARNING: DownloadClientCheck [MARK: NO DOWNLOAD CLIENT (warning) / NOT REACHABLE
(error)], DownloadClientStatusCheck [MARK: clients blocked; error = all, warning = some],
ImportListStatusCheck, IndexerLongTermStatusCheck [MARK: INDEXERS DOWN for more than 6 h], IndexerStatusCheck
[MARK: INDEXERS DOWN for less than 6 h], IndexerRssCheck, NotificationStatusCheck, UpdateCheck. NOTICE,
WARNING or ERROR: PackageGlobalMessageCheck, ServerSideNotificationService. Meaning of the shared names as in
Radarr. Sonarr does not have MovieCollectionRootFolderCheck, NamingConfigCheck, OidcConfigurationCheck,
PTPOldSettingsCheck, ReleaseBranchCheck, RemovedMovieCheck, SlackUrlCheck and
SqliteVersionCheck.","app":"sonarr","oldest":"v4.0.10.2544: 27 sources, the same without AllowedHostsCheck and
MetadataCheck; same types.","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/Checks/*.cs (28
classes) and src/NzbDrone.Core/HealthCheck/ServerSideNotificationService.cs","evidence":"public class
IndexerSearchCheck : HealthCheckBase"},{"question":"3 health: mark 'no indexer can be
searched'","answer":"source IndexerSearchCheck, type ALWAYS warning, never error. Three reasons are tested in
this order and only the first hit is reported; tell them apart by the end of wikiUrl. (a)
#no-indexers-available-with-automatic-search-enabled-radarr-will-not-provide-any-automatic-search-results (in
Sonarr with 'sonarr' instead of 'radarr'): no indexer has automatic search switched on, so searches via
command are pointless. (b) #no-indexers-available-with-interactive-search-enabled: concerns only the manual
search in the UI; commands still work. (c) #indexers-are-unavailable-due-to-failures: all indexers with
automatic search are blocked at the moment, so a search is pointless now. Case (b) hides case (c). Only
indexers with valid settings count. Tags are not considered: a movie or series can still be left without a
suitable indexer although this check is fine.","app":"both","oldest":"Same reasons, order, type and
markers.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs, Check();
src/NzbDrone.Core/Indexers/IndexerFactory.cs, AutomaticSearchEnabled()","evidence":"var active =
_indexerFactory.AutomaticSearchEnabled(true);"},{"question":"3 health: mark 'indexers are
down'","answer":"IndexerStatusCheck covers blocked indexers whose series of failures began less than 6 hours
ago, IndexerLongTermStatusCheck those older than 6 hours. In both: error = the number in this group equals the
number of ALL enabled indexers, warning = some. If all indexers are down but split over both groups, both
report only warning. 'Enabled' means RSS, automatic or interactive search is on, so indexers that are not used
for automatic searches count too. For the decision 'can I search now' IndexerSearchCheck with the marker
#indexers-are-unavailable-due-to-failures is the exact sign, not these
two.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/Checks/IndexerStatusCheck.cs and
IndexerLongTermStatusCheck.cs, Check(); src/NzbDrone.Core/Indexers/IndexerDefinition.cs","evidence":"if
(backOffProviders.Count == enabledProviders.Count)"},{"question":"3 health: mark 'no download client or not
reachable'","answer":"DownloadClientCheck: warning with wikiUrl ending #no-download-client-is-available = no
enabled client; error with #unable-to-communicate-with-download-client = a client cannot be reached. The check
stops at the FIRST unreachable client, so the others may still work. It really contacts every enabled client.
DownloadClientStatusCheck (#download-clients-are-unavailable-due-to-failures): error = all enabled clients are
blocked, warning = some; it only appears after at least 5 minutes of failures. For 'no client works at all'
use DownloadClientStatusCheck with type error or DownloadClientCheck with type
warning.","app":"both","oldest":"Same types and markers.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/Checks/DownloadClientCheck.cs and
DownloadClientStatusCheck.cs, Check();
src/NzbDrone.Core/Download/DownloadClientStatusService.cs","evidence":"downloadClient.GetItems();"},{"question":"3
health: mark 'root folder missing'","answer":"RootFolderCheck, type error, wikiUrl ending
#missing-root-folder. It only covers root folders used by at least one movie/series (for paths outside every
root folder: the parent folder). The path is only in the translated message. ImportListRootFolderCheck and
(Radarr) MovieCollectionRootFolderCheck also speak of missing root folders but only concern import lists and
collections, not searching. Also useful: MountCheck, type error, marker #movies-mount-ro (Radarr) or
#series-mount-ro (Sonarr) = library is read-only, imports will fail.","app":"both","oldest":"RootFolderCheck
same. The marker of MountCheck was #movie-mount-ro in Radarr v5.10.4.9218; unchanged in
Sonarr.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/Checks/RootFolderCheck.cs and MountCheck.cs,
Check()","evidence":"\"#missing-root-folder\");"},{"question":"3 health: how often the checks run, how old a
result can be","answer":"Runs: (a) once right after app start; (b) once more with the first event after 15
minutes of running time; (c) every 6 hours through the task CheckHealth; (d) on certain events, 5 s after the
first of them. Indexer and client checks react to adding, changing, deleting and to every change of the
failure state, so an outage normally shows up seconds after the failed request. RootFolderCheck has no event
for a vanished drive (only start, 6-hour run, deleting or moving a movie/series, failed import) and can be up
to 6 hours old; GET /api/v3/rootfolder is live. The END of a block triggers no event: the entries stay until
the next request to this indexer (RSS sync by default every 30 minutes in Radarr, 15 minutes in Sonarr) or
until the next 6-hour run. The results of a run are stored only when all checks of that run are finished, some
of which use the internet; if one check throws an exception, the whole run is discarded and the old results
stay. lastExecution of CheckHealth in system/task shows only (c) and manually started
runs.","app":"both","oldest":"Same (HealthCheckService is unchanged between the oldest and newest
version).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/HealthCheckService.cs;
src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Configuration/ConfigService.cs,
RssSyncInterval","evidence":"Interval = 6 * 60,"},{"question":"3 health: are the source values
stable?","answer":"Yes. No source value was renamed or removed between the oldest and the newest version. New:
Radarr 7.1.2 has AllowedHostsCheck, NamingConfigCheck and OidcConfigurationCheck; Sonarr 4.0.20 has
AllowedHostsCheck and MetadataCheck. The wikiUrl markers of all checks relevant for searching are identical
too; in Radarr only those of ImportListStatusCheck and MountCheck changed. The message texts did change in
places. The tool should react only to a fixed list of known sources and ignore the
rest.","app":"both","oldest":"All sources of v5.10.4.9218 and v4.0.10.2544 still exist in the newest
version.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/HealthCheck/Checks/*.cs, compared by class name and marker in all
four tags","evidence":"_healthCheckResults.Set(result.Source.Name, result);"},{"question":"3 health: how long
an indexer or client stays blocked","answer":"Indexer: 1 minute after the first failure, then 5, 15, 30, 60
minutes, 3, 6, 12, 24 hours, one step up per further failure and one step down per success. DNS and connection
errors do not raise the step. After a request limit (HTTP 429 or a limit reported by the indexer) the block
lasts as long as the indexer demands, otherwise at least 1 hour. During the first 15 minutes after app start
the step does not rise and a block lasts 5 minutes at most (except for request limits). Download client: no
block during the first 5 minutes of failures, then up to 60 minutes at most. The v3 API has no endpoint that
returns the end of a block.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/ThingiProvider/Status/EscalationBackOff.cs and
ProviderStatusServiceBase.cs, RecordFailure(); src/NzbDrone.Core/Download/DownloadClientStatusService.cs;
src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases()","evidence":"var minimumBackoff =
TimeSpan.FromHours(1);"},{"question":"4 diskspace: fields and coverage (Radarr)","answer":"GET
/api/v3/diskspace returns a plain array; item: path, label, freeSpace, totalSpace (bytes). id is missing,
label is missing if there is none. path is NOT the root folder but the drive or mount point: on Windows for
example D:\\ or \\\\server\\share, on Linux the mount point. Covered: (1) the path root of every existing root
folder used by at least one movie; (2) all mounted drives of type Fixed or Network. On Linux the path root is
always /, so (1) only yields / there, which in Docker is the container's own file system; the media drive only
appears through (2). Left out in (2): /boot, /etc, /var/lib, /snap, Docker's own mounts, .timemachine, and
every file system type the app does not know as fixed or network. The list is sorted by
path.","app":"radarr","oldest":"Different: v5.10.4.9218 takes only drives of type Fixed in (2), so cifs/nfs
mounts under Linux/Docker are missing completely; virtiofs is not recognised either. Movie drives come first
instead of sorting by
path.","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs,
GetFixedDisksRootPaths() and GetMoviesRootPaths(); src/Radarr.Api.V3/DiskSpace/DiskSpaceResource.cs;
src/NzbDrone.Mono/Disk/ProcMountProvider.cs and FindDriveType.cs","evidence":".Where(d => d.DriveType is
DriveType.Fixed or DriveType.Network)"},{"question":"4 diskspace: coverage (Sonarr)","answer":"Same fields and
same principle as in Radarr, with series instead of movies, but in ALL versions only mounted drives of type
Fixed. Under Linux/Docker a library on a network drive (cifs, nfs) therefore does not appear at all; its free
space is only available through GET /api/v3/rootfolder. On Windows a network path is included if at least one
series is stored there. Not sorted: drives with series first, then the others.","app":"sonarr","oldest":"Same
(DiskSpaceService is unchanged between v4.0.10.2544 and
v4.0.20.3014).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs,
GetFixedDisksRootPaths() and GetSeriesRootPaths()","evidence":".Where(d => d.DriveType ==
DriveType.Fixed)"},{"question":"4 diskspace: cost, unreadable paths, network drives","answer":"Nothing is
cached: every request reads all movie/series paths from the database, checks each root folder for existence
and queries all drives, some of them several times. There is no timeout in the code, so a hanging network
drive can hold up the answer; the tool needs its own timeout. A path that cannot be read is left out and only
logged; the others are still returned. A path whose size is unknown (null) is left out too. Exception on
Windows: if the system call fails, freeSpace and totalSpace are 0. So a missing entry means 'unknown', and
totalSpace 0 also means 'unknown', not 'full'.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103,
Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, GetDiskSpace();
src/NzbDrone.Windows/Disk/DiskProvider.cs, DriveFreeSpaceEx(); src/NzbDrone.Mono/Disk/DiskProvider.cs,
GetAvailableSpace()","evidence":"if (!freeSpace.HasValue || !totalSpace.HasValue)"},{"question":"4 disk full:
limit from which the app rejects releases","answer":"GET /api/v3/config/mediamanagement contains
minimumFreeSpaceWhenImporting (in MB, 1 MB = 1024*1024 bytes, default 100, smallest allowed value 100) and
skipFreeSpaceCheckWhenImporting (default false). During a search a release is rejected if free space on the
drive of the movie/series folder minus the release size is below this limit; on a full drive a search
therefore brings nothing. If the free space cannot be determined, the release is accepted. With
skipFreeSpaceCheckWhenImporting=true nothing is checked.","app":"both","oldest":"Same fields, defaults and
calculation. Radarr v5.10.4.9218 does not catch a missing drive in this check; v7.1.2 and both Sonarr versions
do.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs,
IsSatisfiedBy(); src/<App>.Api.V3/Config/MediaManagementConfigResource.cs;
src/NzbDrone.Core/Configuration/ConfigService.cs","evidence":"if (remainingSpace <
minimumSpace)"},{"question":"5 rootfolder: fields and cost","answer":"GET /api/v3/rootfolder returns a plain
array; item: id, path, accessible (bool, always present), freeSpace (bytes, optional), unmappedFolders
(optional array of name, path, relativePath). There is no totalSpace in the answer. Yes, it is expensive: for
every root folder the app checks the folder, determines the free space and lists ALL subfolders (one level
deeper for each path separator in the configured folder format), then compares them with all movie/series
paths. Nothing is cached and the listing cannot be switched off. The root folders are processed one after the
other with at most 5 s waiting time each, so the answer can take 5 s times the number of root folders. After
the limit the work goes on in the background. GET /api/v3/rootfolder/{id} does the same for one folder;
?timeout=false removes the limit. Query it rarely, not before every
search.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/RootFolders/RootFolderService.cs, AllWithUnmappedFolders(),
GetDetails(), GetUnmappedFolders(); src/<App>.Api.V3/RootFolders/RootFolderController.cs and
RootFolderResource.cs","evidence":"}).Wait(timeout ? 5000 : -1);"},{"question":"5 rootfolder: meaning of
accessible, when freeSpace is null","answer":"freeSpace is nullable internally; null means that the field is
MISSING in the JSON. It is missing if the folder does not exist (accessible=false, unmappedFolders missing
too), if the 5 s ran out before, if no matching mount was found (Linux), or if reading threw an exception
(accessible can then still be true and unmappedFolders is []). On Windows a failed system call gives 0
instead. accessible=true only means that the folder exists, not that it is writable. accessible=false can also
mean that the drive did not answer within 5 s. If a mount is gone but its empty folder still exists,
accessible stays true and freeSpace belongs to the disk underneath (follows from the plain existence check).
The type of the mount does not matter here, so network drives are included, unlike in
diskspace.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/RootFolders/RootFolderService.cs, GetDetails();
src/NzbDrone.Common/Disk/DiskProviderBase.cs, FolderExists() and GetMount()","evidence":"rootFolder.FreeSpace
= _diskProvider.GetAvailableSpace(rootFolder.Path);"},{"question":"6 movie/{id}: fields that
matter","answer":"GET /api/v3/movie/{id}: monitored (bool), hasFile (bool), movieFileId (0 = no file),
isAvailable (bool; already includes minimumAvailability and the availability delay from the settings),
minimumAvailability, qualityProfileId, lastSearchTime (missing if never searched), movieFile (missing without
a file) with id, quality, languages, size, dateAdded, qualityCutoffNotMet and
more.","app":"radarr","oldest":"Same
fields.","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Movies/MovieController.cs, GetResourceById() and
MapToResource(); src/Radarr.Api.V3/Movies/MovieResource.cs","evidence":"IsAvailable =
model.IsAvailable(availDelay),"},{"question":"6 movie/{id} versus list: file with its score?","answer":"No.
The list GET /api/v3/movie and the single GET /api/v3/movie/{id} are built the same way: BOTH contain
movieFile with qualityCutoffNotMet, and NEITHER contains the real custom format score. In 7.1.2
movieFile.customFormatScore and customFormats are missing. The real score is in GET
/api/v3/moviefile?movieId=<id> (repeatable: movieId=1&movieId=2; returns an array) or GET
/api/v3/moviefile/{movieFileId}, and in movieFile inside GET /api/v3/wanted/cutoff. moviefile without movieId
or movieFileIds answers 400.","app":"radarr","oldest":"Different in form: v5.10.4.9218 always returns
movieFile.customFormatScore = 0, which looks like a real score but is not. The moviefile endpoint is the same
and returns the real score.","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Movies/MovieController.cs,
MapToResource() and list method; src/Radarr.Api.V3/MovieFiles/MovieFileResource.cs, ToResource();
MovieFileController.cs, GetMovieFiles()","evidence":"movie.ToResource(availDelay, translation,
_qualityUpgradableSpecification)"},{"question":"6 episode/{id}: fields that matter","answer":"GET
/api/v3/episode/{id} always contains series (with monitored, qualityProfileId, seasons[] with seasonNumber and
monitored; without statistics), episodeFile (missing without a file) with the REAL customFormatScore,
customFormats and qualityCutoffNotMet, and images. Further fields: id, seriesId, episodeFileId (0 = no file),
seasonNumber, episodeNumber, airDate, airDateUtc, lastSearchTime (missing if never searched), hasFile,
monitored. There is no isAvailable; use airDateUtc. The monitored flag of the season is only in
series.seasons. The list GET /api/v3/episode needs seriesId (optionally with seasonNumber), episodeIds
(repeatable) or episodeFileId, otherwise 400; there series, episodeFile and images only come with
includeSeries, includeEpisodeFile, includeImages = true, and episodeFile then also has the real
score.","app":"sonarr","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/Sonarr.Api.V3/Episodes/EpisodeControllerWithSignalR.cs,
GetResourceById() and MapToResource(); EpisodeController.cs, GetEpisodes(); EpisodeResource.cs;
src/Sonarr.Api.V3/EpisodeFiles/EpisodeFileResource.cs","evidence":"var resource = MapToResource(episode, true,
true, true);"},{"question":"6 unknown id (Radarr)","answer":"GET /api/v3/movie/{id} answers 404. In 7.1.2 the
body is empty, so do not try to parse JSON. Only evaluate the status
code.","app":"radarr","oldest":"Different: v5.10.4.9218 also answers 404, but through the MVC method
NotFound(); its body is created by ASP.NET and not by the app (exact content
open).","newest":"v7.1.2.11103","source":"src/Radarr.Http/REST/RestController.cs,
GetResourceByIdWithErrorHandler(); src/NzbDrone.Core/Datastore/BasicRepository.cs, Get(int
id)","evidence":"return TypedResults.NotFound();"},{"question":"6 unknown id (Sonarr)","answer":"GET
/api/v3/episode/{id} answers 404 through the MVC method NotFound(). The body is created by ASP.NET and not by
the app (exact content open). Only evaluate the status code.","app":"sonarr","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/Sonarr.Http/REST/RestController.cs,
GetResourceByIdWithErrorHandler(); src/NzbDrone.Core/Datastore/BasicRepository.cs, Get(int
id)","evidence":"return NotFound();"},{"question":"6 episode list with an unknown id: HTTP 500","answer":"GET
/api/v3/episode?episodeIds=1&episodeIds=2 answers 500 (JSON with message and description) as soon as ONE of
the ids does not exist or an id is given twice, because the number of rows must match exactly. Safer: remove
duplicates and query by seriesId, or fetch single ids and handle 404.","app":"sonarr","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Datastore/BasicRepository.cs,
Get(IEnumerable<int> ids); src/Sonarr.Api.V3/Episodes/EpisodeController.cs, GetEpisodes()","evidence":"if
(result.Count != ids.Count())"},{"question":"6 qualityCutoffNotMet: what it says","answer":"It compares only
the quality of the file with the cutoff of the quality profile (if upgrades are not allowed: with the first
allowed quality). The custom format score plays no part. false therefore does not mean that the profile's
custom format target has been reached.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/UpgradableSpecification.cs,
QualityCutoffNotMet()","evidence":"var cutoff = profile.UpgradeAllowed ? profile.Cutoff :
profile.FirststAllowedQuality().Id;"},{"question":"7 command list and command/{id}: what is contained, for how
long","answer":"GET /api/v3/command returns ALL commands of every kind that are in the app's memory (searches,
RSS sync, refreshes, health checks and so on): running ones first, then queued, then ended ones; within a
status by priority. Plain array, not paged, cheap. Ended commands stay at least 5 minutes and are removed by a
clean-up that runs every 5 minutes, so they vanish after about 5 to 10 minutes. GET /api/v3/command/{id} looks
in memory first, then in the database, where an ended command is deleted by the clean-up one day after its
end; after that 404.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/<App>.Api.V3/Commands/CommandController.cs, GetStartedCommands();
src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs, CleanCommands(); CommandRepository.cs, Trim();
CommandPriorityComparer.cs","evidence":".Where(c => c.EndedAt <
DateTime.UtcNow.AddMinutes(-5))"},{"question":"7 command: fields and values","answer":"id, name, commandName,
message, body, priority (low, normal, high), status (queued, started, completed, failed, aborted, cancelled,
orphaned), result (unknown, successful, unsuccessful), queued, started, ended, duration, exception, trigger
(unspecified, manual, scheduled), clientUserAgent, stateChangeTime, sendUpdatesToClient, updateScheduledTask,
lastExecutionTime. Fields without a value are missing.","app":"both","oldest":"Same fields and
values.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/<App>.Api.V3/Commands/CommandResource.cs;
src/NzbDrone.Core/Messaging/Commands/CommandStatus.cs, CommandResult.cs, CommandTrigger.cs","evidence":"public
CommandResult Result { get; set; }"},{"question":"7 command: searches by people or other tools, ids in
body","answer":"Yes. Searches that a person starts in the UI or another tool starts as a command are in the
list, with their ids in body: MoviesSearch has body.movieIds; EpisodeSearch body.episodeIds; SeasonSearch
body.seriesId and body.seasonNumber; SeriesSearch body.seriesId. The general searches MissingMoviesSearch and
CutoffUnmetMoviesSearch (Radarr) and MissingEpisodeSearch and CutoffUnmetEpisodeSearch (Sonarr) appear too,
but without the ids of the single items. Everything started through the API has trigger manual, no matter
whether by a person, another tool or your own; searches the app starts itself have unspecified.
clientUserAgent is normally missing. So remember your own command ids to tell them apart. NOT in the list: the
interactive search in the UI (GET /api/v3/release), because it is not a
command.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs, EpisodeSearchCommand.cs,
SeasonSearchCommand.cs; src/<App>.Api.V3/Commands/CommandController.cs;
src/<App>.Api.V3/Indexers/ReleaseController.cs","evidence":"public List<int> MovieIds { get; set;
}"},{"question":"7 command: the same command twice","answer":"If an equal command (same name and same set of
ids; order and duplicates do not matter) is queued or running, POST creates nothing new and returns the
existing command with its id. [1] and [1,2] are not equal and run separately, so the same movie can be
searched twice. Before sending, compare the ids in body of all queued and started commands yourself. After the
end an equal command is created anew.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs, Push();
CommandEqualityComparer.cs, Equals()","evidence":"CommandEqualityComparer.Instance.Equals(c.Body,
command)"},{"question":"7 command: result gets lost later, behaviour after a restart","answer":"result and
message are only reliable while the command is still in memory (about 5 to 10 minutes after its end). At the
end only the end time, status, duration and exception are written to the database, and message is never
stored. Later GET /api/v3/command/{id} returns result unknown and no message, although status completed or
failed is right. After an app restart, commands that were running have the status orphaned (only found by id),
and queued ones are put back into the queue.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103,
Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs, End() and
OrphanStarted(); CommandQueueManager.cs, Requeue();
src/NzbDrone.Core/Datastore/TableMapping.cs","evidence":"SetFields(command, c => c.EndedAt, c => c.Status, c
=> c.Duration, c => c.Exception);"},{"question":"7 command: search without a usable indexer","answer":"If no
indexer is left (all blocked, none with automatic search, or none whose tags match the movie/series), the
search command still ends normally, without results. The app then does NOT update lastSearchTime. If at least
one indexer was used, lastSearchTime is set, even if the request to it failed. Comparing lastSearchTime before
and after therefore shows whether a search really took place.","app":"both","oldest":"Same.","newest":"Radarr
v7.1.2.11103, Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs,
Dispatch()","evidence":"if (indexers.Any())"},{"question":"8 ready: /ping","answer":"GET or HEAD /ping (not
under /api/v3, but below the URL base if one is set) needs no API key and is the cheapest check: 200 with
{\"status\":\"OK\"}, or 500 with {\"status\":\"Error\"} if the database cannot be read (result cached for 5
s). While the app is starting it answers 503. It does not prove that the API key is right, nor whether it is
Radarr or Sonarr that answers.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/<App>.Http/Ping/PingController.cs,
GetStatus()","evidence":"[HttpGet(\"/ping\")]"},{"question":"8 ready: system/status and version
header","answer":"GET /api/v3/system/status needs the API key, only reads values from memory and is therefore
cheap too. Useful fields: appName (Radarr or Sonarr), instanceName, version, startTime (changes with every
restart), migrationVersion, databaseType, urlBase, isDocker, isWindows, isLinux. It is the best single check,
because it proves key, app and version at the same time. In addition, API answers carry the header
X-Application-Version, also the 503 during start-up, but not a 401.","app":"both","oldest":"Same
(isContainerized exists only in Radarr v7.1.2).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/<App>.Api.V3/System/SystemController.cs, GetStatus();
src/<App>.Http/Middleware/VersionMiddleware.cs; src/NzbDrone.Host/Startup.cs, Configure()","evidence":"private
const string VERSIONHEADER = \"X-Application-Version\";"},{"question":"8 answers during start-up and database
migration","answer":"Two phases. (1) Database migration: it runs before the web server starts listening, so
there is no HTTP answer at all (connection refused). (2) Then, until start-up is finished: 503 for everything.
Paths under /api get JSON with the one field errorMessage (text: <App> is starting up, please try again
later), all others incl. /ping get the same text as text/plain. Authentication comes first: a wrong or missing
API key gives 401 even in phase 2. Right after phase 2 the queue and health are still empty (see questions 1
and 3), so wait a few minutes after startTime before trusting
them.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/<App>.Http/Middleware/StartingUpMiddleware.cs, InvokeAsync();
src/NzbDrone.Host/Startup.cs, Configure()","evidence":"context.Response.StatusCode = 503;"},{"question":"8
access: API key and missing URL base (Radarr)","answer":"API key as header X-Api-Key, as Authorization: Bearer
or as query parameter apikey; missing or wrong = 401 with an empty body. If a URL base is configured and the
tool leaves it out, the app redirects to the address with the URL base: 307 in 7.1.2, so the method is
kept.","app":"radarr","oldest":"Different: v5.10.4.9218 redirects with 302. Many HTTP clients then turn a POST
into a GET: POST /api/v3/command would end as GET with 200 and the command list, without any search being
started.","newest":"v7.1.2.11103","source":"src/Radarr.Http/Middleware/UrlBaseMiddleware.cs, InvokeAsync();
src/Radarr.Http/Authentication/ApiKeyAuthenticationHandler.cs","evidence":"context.Response.StatusCode =
307;"},{"question":"8 access: API key and missing URL base (Sonarr)","answer":"API key as header X-Api-Key, as
Authorization: Bearer or as query parameter apikey; missing or wrong = 401 with an empty body. A missing URL
base leads to a 307 redirect that keeps the method.","app":"sonarr","oldest":"Same (v4.0.10.2544,
307).","newest":"v4.0.20.3014","source":"src/Sonarr.Http/Middleware/UrlBaseMiddleware.cs, InvokeAsync();
src/Sonarr.Http/Authentication/ApiKeyAuthenticationHandler.cs","evidence":"context.Response.StatusCode =
307;"},{"question":"8 access: AllowedHosts filter in the newest versions","answer":"The newest versions of
both apps have a setting AllowedHosts. If it is filled, requests with another host name are rejected before
anything else happens, including the API and /ping. Always allowed are localhost, 127.0.0.1, [::1] and the
machine's own name; empty = everything allowed. A tool that uses a Docker service name or an IP address can be
locked out by this. If it is empty and login is not always required, health shows the permanent warning
AllowedHostsCheck.","app":"both","oldest":"Different: does not exist in v5.10.4.9218 and
v4.0.10.2544.","newest":"Radarr v7.1.2.11103, Sonarr v4.0.20.3014","source":"src/NzbDrone.Host/Startup.cs,
Configure(); src/NzbDrone.Core/HealthCheck/Checks/AllowedHostsCheck.cs;
src/NzbDrone.Core/Configuration/ConfigFileProvider.cs","evidence":"app.UseHostFiltering();"},{"question":"all
questions: format of the JSON answers","answer":"Field names and enum values in camelCase. Fields with the
value null are LEFT OUT completely, id also when it is 0; so always read with a default value. Times are UTC
in the form yyyy-MM-ddTHH:mm:ssZ without fractions. Durations (timeleft, duration, lastDuration) are .NET
texts: hh:mm:ss, with leading days (1.02:03:04) and possibly fractions of a second. Error answers: 500 as an
object with message and description; validation errors 400 as an array; 400 for missing parameters as an
object with message.","app":"both","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs, STJUtcConverter.cs,
STJTimeSpanConverter.cs;
src/<App>.Http/ErrorManagement/<App>ErrorPipeline.cs","evidence":"DefaultIgnoreCondition =
JsonIgnoreCondition.WhenWritingNull"}],"open":["Exact body of the 404 in Radarr 5.10.4 and in both Sonarr
versions: it is created by ASP.NET, not by the app's source. Only rely on the status code.","Exact answer when
the AllowedHosts filter rejects a request (probably 400): it comes from the framework, not from the app's
source.","How long GET /api/v3/diskspace hangs on a dead network drive: there is no timeout in the code, it
depends on the operating system.","That the path root on Linux is always / is behaviour of .NET, not visible
in the app's source. The statement about Docker in question 4 builds on it; one look at a real Linux
installation would confirm it.","Which messages and types the project's own server sends for
ServerSideNotificationService cannot be seen in the source.","Only the oldest and newest tags were read (plus
a comparison of the four Sonarr builds 4.0.10.2544, .2579, .2624, .2656). In which version in between
something changed, for example network drives in Radarr's diskspace, is open.","Nothing was tried on a running
installation; all statements come from reading the source.","Version tags: Radarr v5.10.4.9218 is the only
5.10.4 tag, v7.1.2.11103 the newest release tag. For Sonarr v4.0.20.3014 and v4.0.20.3012 point to the same
commit."],"surprises":["'No indexer can be searched' (IndexerSearchCheck) is only a warning, never an error. A
tool that reacts only to errors misses exactly the most important case.","IndexerSearchCheck has three reasons
under the same source and type. One of them (interactive search is off) does not concern the tool and hides
the serious one. Only the end of wikiUrl tells them apart; message is translated.","If all indexers are down
but some for less and some for more than 6 hours, both status checks report only a warning.","Health can be
outdated in both directions: the end of a block triggers no event (entry can stay for up to one RSS interval,
at worst 6 hours), and a vanished root folder may only be noticed after 6 hours. Do not use health as a hard
lock without a time limit.","An empty health list right after the start does not mean healthy, only not
checked yet. One check that throws discards the results of its whole run.","Do not treat 'health is not empty'
as a problem: the newest versions can show a permanent AllowedHostsCheck warning. Use a fixed list of
sources.","Queue 0 can mean 'download client not reachable': its downloads disappear from the queue instead of
being shown as an error.","totalCount also contains stuck imports and unknown downloads. A tool that waits for
an empty queue can wait forever because of one forgotten entry.","Sonarr counts episodes, not downloads: one
season pack can exceed a queue limit on its own, and its full size is repeated in every entry. Group by
downloadId.","Radarr's movie endpoints never return the real custom format score: 0 in 5.10.4 (looks real),
field missing in 7.1.2. Use /api/v3/moviefile.","Fields with null are missing instead of being null, for
example freeSpace, lastSearchTime, movieFile, trackedDownloadState.","The queue fields are called sizeleft and
timeleft, not sizeLeft and timeLeft.","queue/details in Sonarr ignores episodeIds as soon as seriesId is
given.","GET /api/v3/episode?episodeIds=... answers 500 if a single id is unknown or given twice.","diskspace
does not contain network drives under Linux/Docker, except in Radarr 7.1.2, and its path is the drive or mount
point, not the root folder. A missing entry means unknown, not full.","On Windows free space 0 can also mean
that the query failed; with totalSpace 0 it is certainly not a full disk.","rootfolder lists all subfolders on
disk at every request and can take 5 s per root folder. accessible=false can also just be a timeout.","A
search without a usable indexer ends as completed without an error. The only sign is that lastSearchTime has
not changed. Tags can cause this for single movies or series although health is fine.","Too many searches can
lock the tool out itself: after a request limit an indexer is blocked for at least 1 hour if it gives no time
of its own.","With a missing URL base Radarr 5.10.4 redirects with 302; a POST can silently become a GET, and
no search is started although the answer is 200.","During start-up even /ping answers 503, during the database
migration there is no answer at all, and a wrong API key gives 401 before the 503.","All API commands have
trigger manual, so the tool cannot tell its own searches from others by it; remember the command ids. The
interactive search in the UI is not in the command list at all.","The result of a command is only available
for about 5 to 10 minutes after its end; later it says unknown.","Commands are only merged if the set of ids
is exactly the same; [1] and [1,2] both run.","The Sonarr 4.0.10 builds are not all equal: up to .2579 a
pending release of a deleted series makes the queue endpoints answer 500; fixed from .2624 on.","The Sonarr
repository also contains Radarr tags (v4.1 to v4.7 and v5.*). For Sonarr v4 only v4.0.* counts; otherwise
'newest tag' picks the wrong app."]}

Read the source yourself, independently, and try to refute each entry. Look at the actual code of the named
files in both versions, not at the quotes in the report. Give one verdict for each entry, use its question
text as the name, and correct whatever is wrong or incomplete. Pay particular attention to exact format
strings, field names, values, and to differences between the two versions. Then list what is important and
missing. Also settle the points under "open" if the source allows it.
```
