# Verify: Decisions of the apps

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 10:07 (CET) |
| Runtime | 39 min |
| of which thinking | 11 min |
| Answers / tool calls | 81 / 189 |
| Output tokens | 178,195 |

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

Their report:
{"facts":[{"question":"0a. Is a command from POST /api/v3/command user invoked?","app":"both","answer":"Yes:
user invoked, but NOT interactive. The controller pushes every command with CommandTrigger.Manual; a 'trigger'
value sent in the request body is overwritten. The handlers of MoviesSearch, EpisodeSearch and SeasonSearch
compute userInvokedSearch = (message.Trigger == CommandTrigger.Manual) and always pass interactiveSearch =
false. Answer: 201 Created with the command object.","oldest":"Same effect. Radarr v5.10.4.9218 and Sonarr
v4.0.10.2544 set command.Trigger in the controller; Sonarr from v4.0.10.2579 on and Radarr v7.1.2 set it in
CommandQueueManager.Push.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/Radarr.Api.V3/Commands/CommandController.cs and
src/Sonarr.Api.V3/Commands/CommandController.cs (POST handler);
src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs,
Push","evidence":"_commandQueueManager.Push(command, priority, CommandTrigger.Manual);"},{"question":"0b. What
MoviesSearch does","app":"radarr","answer":"Takes movieIds and searches ALL of them: the filter 'monitored and
available' is bypassed for a user invoked command. Order: oldest lastSearchTime first. Per movie:
MovieSearch(id, userInvokedSearch=true, interactiveSearch=false), then the accepted releases are processed in
order of preference. An exception while searching one movie is caught (log 'Unable to search for movie:
[{0}]') and the next movie follows. Final command message: 'Completed search for {0} movies. {1} reports
downloaded.'","oldest":"Same
(v5.10.4.9218).","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs,
Execute(MoviesSearchCommand) and SearchForBulkMovies","evidence":".Where(m => (m.Monitored && m.IsAvailable())
|| userInvokedSearch)"},{"question":"0c. What EpisodeSearch does","app":"sonarr","answer":"Takes episodeIds
and handles them one after the other: EpisodeSearch(id, userInvokedSearch=true, interactiveSearch=false);
monitoredOnly is false inside. There is no try/catch: an exception, for example a daily series episode without
air date ('Air date is missing'), makes the whole command fail and the remaining ids are not searched. The
message 'Episode search completed. {0} reports downloaded.' is written per episode, so at the end only the one
of the LAST episode is visible. One episode per command gives a usable count.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs,
Execute(EpisodeSearchCommand); src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs,
EpisodeSearch","evidence":"_releaseSearchService.EpisodeSearch(episodeId, message.Trigger ==
CommandTrigger.Manual, false)"},{"question":"0d. What SeasonSearch does","app":"sonarr","answer":"Takes
seriesId and seasonNumber and calls SeasonSearch(seriesId, seasonNumber, missingOnly=false,
monitoredOnly=true, userInvokedSearch=true, interactiveSearch=false). So episodes that already have a file are
searched too (upgrades possible), and unmonitored episodes are refused later by the decision engine. Final
message: 'Season search completed. {0} reports downloaded.'","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs,
Execute(SeasonSearchCommand)","evidence":"SeasonSearch(message.SeriesId, message.SeasonNumber, false, true,
message.Trigger == CommandTrigger.Manual, false)"},{"question":"0e. Equal command already queued or
running","app":"both","answer":"If an equal command is already queued or started, nothing new is created and
the EXISTING command (its id) is returned. Equality looks only at the type and the properties declared in the
command class itself (movieIds / episodeIds compared as sets, seriesId, seasonNumber) and ignores the trigger.
The app pushes the same commands itself after a failed download, without a trigger (Unspecified). If such a
command is still waiting or running, the tool gets that one back and it runs as NOT user invoked: the delay
profile applies, in Radarr also the monitored and availability checks. Check the field 'trigger' in the
answer: 'manual' or 'unspecified'.","oldest":"Same (comparer file identical in all versions
read).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandEqualityComparer.cs, Equals;
CommandQueueManager.cs, Push; src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs","evidence":"if
(xProperty.DeclaringType == typeof(Command))"},{"question":"0f. Spelling of names and values in the
answers","app":"both","answer":"Property names and enum values are camelCase. Properties that are null are
left out completely, not sent as null. Command status: queued, started, completed, failed, aborted, cancelled,
orphaned. result: unknown, successful, unsuccessful. trigger: unspecified, manual, scheduled. A search that
ends normally is completed / successful with the last progress message, also when nothing was found or
grabbed. An exception gives status failed, message 'Failed' and the full text in
'exception'.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs, ApplySerializerSettings
(used in src/NzbDrone.Host/Startup.cs, AddJsonOptions); src/Radarr.Api.V3/Commands/CommandResource.cs,
src/Sonarr.Api.V3/Commands/CommandResource.cs","evidence":"serializerSettings.DefaultIgnoreCondition =
JsonIgnoreCondition.WhenWritingNull;"},{"question":"1a. Delay profile","app":"both","answer":"Skipped
completely for a user invoked search (log 'Ignoring delay for user invoked search'). The best accepted release
is grabbed at once. Only the preferred protocol of the delay profile still counts, as a sort
criterion.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/DelaySpecification.cs,
IsSatisfiedBy; src/NzbDrone.Core/DecisionEngine/DownloadDecisionComparer.cs,
CompareProtocol","evidence":"Radarr: if (information.SearchCriteria is { UserInvokedSearch: true }) / Sonarr:
if (searchCriteria != null && searchCriteria.UserInvokedSearch)"},{"question":"1b. Can an unmonitored movie be
downloaded?","app":"radarr","answer":"YES. The monitored check is skipped for a user invoked search (log
'Skipping monitored check during search'). MoviesSearch downloads an unmonitored movie like any other. The
tool must check 'monitored' itself right before sending.","oldest":"Same
(v5.10.4.9218).","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredMovieSpecification.cs,
IsSatisfiedBy","evidence":"if (information.SearchCriteria is { UserInvokedSearch: true })"},{"question":"1c.
Availability (minimum availability)","app":"radarr","answer":"Skipped for a user invoked search (log 'Skipping
availability check during search'). A movie that is not yet available according to its minimum availability
can be downloaded. The tool must check 'isAvailable' itself. Sonarr has no such specification.","oldest":"Same
(v5.10.4.9218).","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/AvailabilitySpecification.cs,
IsSatisfiedBy","evidence":"if (information.SearchCriteria is { UserInvokedSearch: true })"},{"question":"1d.
Can an unmonitored episode be downloaded by EpisodeSearch?","app":"sonarr","answer":"YES. EpisodeSearch sets
MonitoredEpisodesOnly = false, and then the monitored check is skipped (log 'Skipping monitored check during
search'). This holds even if the whole series is unmonitored. The tool must check the monitored flag of the
episode AND of the series itself.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs,
IsSatisfiedBy; src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, EpisodeSearch","evidence":"if
(!searchCriteria.MonitoredEpisodesOnly)"},{"question":"1e. Can unmonitored episodes be downloaded by
SeasonSearch?","app":"sonarr","answer":"NO. SeasonSearch sets MonitoredEpisodesOnly = true, so the check
applies although the search is user invoked: 'Series is not monitored', 'Episode is not monitored', 'One or
more episodes is not monitored'. For a standard series the indexers are asked anyway, even if everything is
unmonitored; only the results are refused.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs,
IsSatisfiedBy","evidence":"\"One or more episodes is not monitored\""},{"question":"1f. History (grabbed in
the last 12 hours), Proper and deleted-file checks","app":"both","answer":"HistorySpecification (protects
against grabbing again within 12 hours) is skipped for EVERY search, not only user invoked ones (log 'Skipping
history check during search'). ProperSpecification (propers switched off, file older than 7 days) and the
deleted-file check are skipped for every search too. So the app has no protection against grabbing a second
time shortly after the first grab other than the queue check.","oldest":"Same for History and Proper.
DeletedEpisodeFileSpecification exists in both Sonarr versions; DeletedMovieFileSpecification and
PendingSpecification exist only in Radarr v7.1.2, not in v5.10.4 (both have no effect on a user invoked
search).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/HistorySpecification.cs,
ProperSpecification.cs, DeletedMovieFileSpecification.cs (Radarr), DeletedEpisodeFileSpecification.cs
(Sonarr), PendingSpecification.cs (Radarr)","evidence":"Radarr: if (information.SearchCriteria != null) /
Sonarr: if (searchCriteria != null)"},{"question":"1g. Blocklist, minimum age and everything else that still
applies","app":"both","answer":"No exception for searches in: AcceptableSize, AlreadyImported, BlockedIndexer,
Blocklist, CustomFormatAllowedByProfile, FreeSpace, MaximumSize, MinimumAge, NotSample, Protocol,
QualityAllowedByProfile, Queue, RawDisk, ReleaseRestrictions, Repack, Retention, IndexerTag, TorrentSeeding,
UpgradeAllowed, UpgradeDisk; Radarr also HardcodeSubs, Language, RequiredIndexerFlags; Sonarr also
AnimeVersionUpgrade, FullSeason, MultiSeason, SameEpisodesGrab, SplitEpisode. Blocklist: 'Release is
blocklisted' (permanent). MinimumAge: usenet only, in minutes, 0 = off: 'Only {0} minutes old, minimum age is
{1} minutes'. MinimumAge and BlockedIndexer are TEMPORARY rejections: the release goes to the pending list
(reason Delay) and the next accepted release is still tried in the same run. Reasons for a rejection are only
written to the debug log, never to the command.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/BlocklistSpecification.cs,
MinimumAgeSpecification.cs and the other files of that folder;
src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, ProcessDecisions","evidence":"\"Release is
blocklisted\""},{"question":"2a. What decides if the item is already in the
queue","app":"both","answer":"QueueSpecification applies to searches without exception. For every queue entry
of the same movie (Radarr) or of the same series with an overlapping episode (Sonarr) the new release must be
an upgrade over the queued one. Entries in state failedPending are ignored. Rejected if the queued release
already meets the cutoff (Radarr 'Quality for release in queue already meets cutoff: {0}', Sonarr 'Release in
queue already meets cutoff: {0}') or if the new one is no upgrade by the same logic as for files: 'Release in
queue is of equal or higher preference: {0}', 'Release in queue is of equal or higher revision: {0}', 'Release
in queue meets quality cutoff: {0}', 'Release in queue meets Custom Format cutoff: {0}', 'Release in queue has
an equal or higher Custom Format score: {0}', 'Release in queue has Custom Format score within Custom Format
score increment: {0}', 'Release in queue and Quality Profile '{0}' does not allow upgrades', 'Proper
downloading is disabled'.","oldest":"Same logic. The text 'Release in queue and Quality Profile '{0}' does not
allow upgrades' does not exist there; instead 'Another release is queued and the Quality profile does not
allow upgrades'.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs,
IsSatisfiedBy","evidence":"var queue = _queueService.GetQueue();"},{"question":"2b. Can a search lead to two
downloads of the same item?","app":"both","answer":"YES. A release that is better than the one being
downloaded is grabbed on top of it, and nothing cancels or removes the first download. Within one command run
only one release per movie or per overlapping episode is grabbed. The app's own 'missing' searches leave out
everything that is in the queue; MoviesSearch, EpisodeSearch and SeasonSearch do NOT. To avoid double
downloads the tool must itself refuse to search while the item is in the
queue.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs;
src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, IsMovieProcessed / IsEpisodeProcessed; comparison:
MoviesSearchService.cs, Execute(MissingMoviesSearchCommand)","evidence":"var missing = movies.Where(e =>
!queue.Contains(e.Id)).ToList();  (only in the 'missing' search)"},{"question":"2c. Blind spots of the queue
check","app":"both","answer":"The check uses an in-memory list that is only replaced after the download
clients were asked. After a grab the refresh is queued 5 seconds later (RefreshMonitoredDownloads, priority
High), otherwise every minute (Sonarr fixed 1; Radarr setting checkForFinishedDownloadInterval, default 1, at
least 1). Until then another search does not see the first grab, and because the 12 hour history check is
skipped the SAME release can be grabbed twice. This also concerns several ids in one EpisodeSearch and
commands running in parallel. The list is empty after an app start until the first refresh. If a client cannot
be reached during a refresh, its entries disappear ('Unable to retrieve queue and history items from <name>');
clients in backoff are not asked at all. Imported, failed and ignored items are not in the list; with
completed download handling switched off finished ones are missing too.","oldest":"Same.","newest":"Radarr
v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs (constructor,
Refresh, ProcessClientDownloads, DownloadIsTrackable); src/NzbDrone.Core/Queue/QueueService.cs;
src/NzbDrone.Core/Jobs/TaskManager.cs","evidence":"_refreshDebounce = new Debouncer(QueueRefresh,
TimeSpan.FromSeconds(5));"},{"question":"2d. Queue as shown by the API versus queue as used by the
engine","app":"both","answer":"GET /api/v3/queue (paged), /api/v3/queue/details (not paged) and
/api/v3/queue/status return the tracked downloads PLUS the pending releases (only the best pending one per
movie/episode, without reason Fallback). The decision engine looks only at the tracked downloads. An entry
with status 'delay' or 'downloadClientUnavailable' is a pending release: nothing is downloading yet, and a
search can still grab. /queue leaves out entries without a known item unless includeUnknownMovieItems /
includeUnknownSeriesItems = true (default false). /queue/details filters by movieId (Radarr) or seriesId /
episodeIds (Sonarr, seriesId wins). status: unknown, queued, paused, downloading, completed, failed, warning,
delay, downloadClientUnavailable, fallback. trackedDownloadState: downloading, importBlocked, importPending,
importing, imported, failedPending, failed, ignored. Sonarr has one entry per episode, so a pack gives several
entries with the same downloadId.","oldest":"Same content and same spelling of status (there a string with
lower-case first letter, in the newest an enum; Sonarr changed this within 4.0.10, from build .2624 on).
/queue has fewer filters there (single quality, no status filter).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/Radarr.Api.V3/Queue/ and src/Sonarr.Api.V3/Queue/: QueueController.cs,
QueueDetailsController.cs, QueueStatusController.cs;
src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, GetPendingQueue","evidence":"var fullQueue =
queue.Concat(pending);  (QueueDetailsController)"},{"question":"2e. Same release grabbed again after its
import (same download id, e.g. torrent hash)","app":"both","answer":"Radarr v7.1.2 forgets the old entry when
the same download id is grabbed again (states imported, failed, ignored), so the download is tracked as new.
Sonarr (both versions) and Radarr v5.10.4 have no such handler: the cached entry stays in state imported, so
the second download is not in the queue, is not imported again and is invisible to the queue check until the
app is restarted or the entry is removed.","oldest":"Radarr v5.10.4.9218: DIFFERENT, no handler. Sonarr
v4.0.10.2544: same as v4.0.20.3014, no handler.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownloadService.cs,
Handle(MovieGrabbedEvent) (Radarr v7.1.2 only) and
TrackDownload","evidence":"_cache.Remove(message.DownloadId);"},{"question":"2f. The queue request can fail in
old builds","app":"both","answer":"If one pending release belongs to a movie/series that was deleted and is
not cleaned up yet, old builds return null for the whole pending list and then loop over it, which throws.
Everything that calls GetPendingQueue, i.e. the three queue endpoints, then fails until housekeeping has
removed the entry. The tool must treat a failing queue request as 'unknown, do not search', never as
'empty'.","oldest":"DIFFERENT: Radarr v5.10.4.9218 and Sonarr v4.0.10.2544 and .2579 have 'return
null'.","newest":"Radarr v7.1.2.11103, Sonarr v4.0.20.3014 (fixed with 'continue'; Sonarr already from
v4.0.10.2624 on)","source":"src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, IncludeRemoteMovies /
IncludeRemoteEpisodes and GetPendingQueue","evidence":"return null;  (old, after 'if (movie == null)' / 'if
(series == null)')"},{"question":"3a. Free space: rule at the time of the grab","app":"both","answer":"Free
space of the LIBRARY folder (movie.path / series.path, not the download folder) minus the size reported by the
indexer. Result <= 0: 'Importing after download will exceed available disk space'. Result below
minimumFreeSpaceWhenImporting (MB): 'Not enough free space ({minimum}) to import after download: {remaining}.
(Settings: Media Management: Minimum Free Space)'. Both are permanent rejections.
skipFreeSpaceCheckWhenImporting = true switches the check off completely. Unknown free space means accepted
('Unable to get available space for {0}. Skipping'). Defaults: minimumFreeSpaceWhenImporting 100,
skipFreeSpaceCheckWhenImporting false. Windows: free space of the drive or share root; Linux: of the mount
that holds the path.","oldest":"Same rule, texts and defaults (only evaluated at a different
priority).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs,
IsSatisfiedBy; src/NzbDrone.Windows/Disk/DiskProvider.cs, src/NzbDrone.Mono/Disk/DiskProvider.cs; defaults:
src/NzbDrone.Core/Configuration/ConfigService.cs","evidence":"var remainingSpace = freeSpace.Value -
size;"},{"question":"3b. Is the free space check enough to rely on?","app":"both","answer":"NO. It ignores the
disk of the download client, ignores downloads that are queued or running, reserves nothing, and compares each
release of a SeasonSearch or of several commands with the same free space. The size comes from the indexer and
may be 0 or wrong. The limit is only 100 MB by default. The tool needs its own check: library disk and
download disk, minus the remaining size (sizeleft) of the queue, with its own
reserve.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs,
IsSatisfiedBy","evidence":"var remainingSpace = freeSpace.Value - size;"},{"question":"3c. Free space at
import","app":"both","answer":"Second, separate check with the PARENT of the item folder: refused with 'Not
enough free space' if free space < file size + minimumFreeSpaceWhenImporting. Skipped with
skipFreeSpaceCheckWhenImporting = true. All errors while checking lead to 'accept'. If refused, the finished
download stays in the queue with a warning (no blocklist entry, no new search) and the import is tried again
at each queue refresh, so it goes through by itself once there is space.","oldest":"Same.","newest":"Radarr
v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/MediaFiles/MovieImport/Specifications/FreeSpaceSpecification.cs
(Radarr), src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/FreeSpaceSpecification.cs
(Sonarr)","evidence":"if (freeSpace < localMovie.Size +
_configService.MinimumFreeSpaceWhenImporting.Megabytes())"},{"question":"3d. Library folder or disk
missing","app":"both","answer":"If the free space cannot be read because the root of the library path does not
exist (DirectoryNotFoundException), Radarr v7.1.2 and both Sonarr versions ACCEPT the release: a library disk
that is not connected does not stop a download. On Linux the figure of the mount that then holds the path is
used, i.e. possibly that of another disk. The tool must check itself that the root folder is
accessible.","oldest":"Radarr v5.10.4.9218: DIFFERENT, no catch; the exception becomes a rejection
'FreeSpaceSpecification: {message}' and nothing is grabbed. Sonarr v4.0.10.2544: same as
newest.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs,
IsSatisfiedBy; src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs (exception in a specification =
rejection)","evidence":"catch (DirectoryNotFoundException)"},{"question":"4a. Season pack when some episodes
already have a good file","app":"sonarr","answer":"The pack is refused AS A WHOLE. UpgradeDiskSpecification
goes through the files of all episodes in the release; the first file that already meets the cutoff or would
not be improved rejects the complete release: 'Existing file meets cutoff: {0}', 'Existing file on disk is of
equal or higher preference: {0}', 'Existing file on disk is of equal or higher revision: {0}', 'Existing file
on disk meets quality cutoff: {0}', 'Existing file on disk meets Custom Format cutoff: {0}', 'Existing file on
disk has a equal or higher Custom Format score: {0}' (spelled like this), 'Existing file on disk has Custom
Format score within Custom Format score increment: {0}'. Episodes without a file do not matter. So one good
file is enough to block every equal pack; the missing episodes then only come as single
releases.","oldest":"Same; the additional text 'Existing file on disk and Quality Profile '{0}' does not allow
upgrades' exists only in the newest
version.","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs,
IsSatisfiedBy","evidence":"foreach (var file in subject.Episodes.Where(c => c.EpisodeFileId != 0).Select(c =>
c.EpisodeFile.Value))"},{"question":"4b. Season pack with unmonitored
episodes","app":"sonarr","answer":"SeasonSearch: a single unmonitored episode in the pack is enough to refuse
the whole pack ('One or more episodes is not monitored'); single releases of the monitored episodes are still
possible. EpisodeSearch: the monitored check is skipped, so a multi-episode release that contains the wanted
episode may also bring unmonitored ones.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs,
IsSatisfiedBy","evidence":"\"One or more episodes is not monitored\""},{"question":"4c. Import of a pack: are
good files replaced?","app":"sonarr","answer":"The import decides PER FILE. Files that are better than the
ones in the pack are kept; the others are imported. But then not all expected episodes were imported, so the
download is not finished for Sonarr: state importBlocked with 'One or more episodes expected in this release
were not imported or missing from the release'; it stays in the queue until somebody deals with
it.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/MediaFiles/EpisodeImport/ImportDecisionMaker.cs;
src/NzbDrone.Core/Download/CompletedDownloadService.cs, Import / VerifyImport","evidence":"foreach (var file
in newFiles)"},{"question":"4d. Pack or single episodes: what is grabbed, and how many
downloads","app":"sonarr","answer":"Accepted releases are sorted by: quality (with revision, unless propers
are set to DoNotPrefer), custom format score, preferred protocol, episode count (full season first; otherwise
fewer episodes first, for anime more first), episode number, indexer priority, peers (torrent), age (usenet),
size. A pack is therefore only preferred at EQUAL quality, score and protocol. If a single episode has a
higher score it is grabbed first, the overlapping pack is then skipped, and all other episodes are fetched one
by one. One SeasonSearch can thus start as many downloads as the season has episodes.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/DownloadDecisionComparer.cs,
Compare; src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs,
IsEpisodeProcessed","evidence":"CompareQuality, CompareCustomFormatScore, CompareProtocol,
CompareEpisodeCount, CompareEpisodeNumber, CompareIndexerPriority"},{"question":"4e. Other rules for
packs","app":"sonarr","answer":"FullSeason: 'Full season release rejected. All episodes haven't aired yet.'
(an episode without air date or more than 24 hours in the future). MultiSeason: 'Multi-season releases are not
supported'. SeasonPackOnly: 'Last episode in this season aired more than {0} days ago, season pack required.'
(only if the indexer setting seasonSearchMaximumSingleEpisodeAge is > 0, standard series, season search).
EpisodeSearch never takes a pack: 'Full season pack', 'Wrong season', 'Wrong episode'. SameEpisodesGrab:
'Episode file on disk contains more episodes than this release contains'.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/:
FullSeasonSpecification.cs, MultiSeasonSpecification.cs, SeasonPackOnlySpecification.cs,
SameEpisodesGrabSpecification.cs, Search/SingleEpisodeSearchMatchSpecification.cs","evidence":"\"Full season
release rejected. All episodes haven't aired yet.\""},{"question":"4f. What SeasonSearch asks the
indexers","app":"sonarr","answer":"Standard series: one season request per scene season mapping. If a mapping
contains exactly ONE episode, it is searched as a single episode, so packs are refused there. Season 0: a
title query plus one search per monitored special. Anime: one per scene season plus one per monitored aired
episode. Daily: one per year. For anime, daily and specials one command can therefore cause many indexer
requests.","oldest":"Small difference: in v4.0.10.2544 the results of the single searches for daily and anime
are not de-duplicated (from build .2579 on they are), and the title queries for specials also include
unmonitored ones.","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs,
SeasonSearch, SearchSpecial, SearchAnimeSeason, SearchDailySeason","evidence":"if (mapping.Episodes.Count ==
1)"},{"question":"5a. Can something be grabbed that is worse than the existing
file?","app":"both","answer":"Never a lower QUALITY according to the order of the profile, but a lower custom
format SCORE is possible. Order in IsUpgradable: (1) higher quality and cutoff not met: accepted WITHOUT
looking at the score; (2) lower quality: rejected; (3) same quality, higher revision (PROPER/REPACK) and
propers not set to DoNotPrefer: accepted WITHOUT looking at the score; (4) upgrades not allowed: rejected; (5)
lower revision: rejected; (6) higher quality but cutoff met: rejected; (7) new score <= current score:
rejected; (8) current score >= cutoffFormatScore: rejected; (9) below current score + minUpgradeFormatScore:
rejected; (10) otherwise accepted. Qualities in one group of the profile count as equal. So a release without
the wanted language can replace a good one if it has a higher quality or is a PROPER.","oldest":"Same, but
step (4) does not exist there; upgradeAllowed = false is only handled by the separate check 'Existing file and
the Quality profile does not allow upgrades'. In Radarr v5.10.4 that check has no exception for revision
upgrades.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/UpgradableSpecification.cs,
IsUpgradable and IsUpgradeAllowed; UpgradeDiskSpecification.cs; UpgradeAllowedSpecification.cs","evidence":"if
(qualityCompare > 0 && QualityCutoffNotMet(qualityProfile, currentQuality, newQuality))"},{"question":"5b. Can
the import replace a file by a worse one?","app":"both","answer":"Import rules: lower quality is refused ('Not
an upgrade for existing movie file. Existing quality: {0}. New Quality {1}.' / '... existing episode file(s).
...'); same quality with lower revision is refused ('Not a quality revision upgrade for existing movie
file(s)' / '... episode file(s)'); same quality with LOWER score is refused ('Not a Custom Format upgrade for
existing movie file(s)' / '... episode file(s)' plus details). But an EQUAL score is accepted (file replaced
by an equal one), and higher quality with a lower score is accepted. The cutoff and 'upgrades allowed' are not
checked at import.","oldest":"Same logic.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/MediaFiles/MovieImport/Specifications/UpgradeSpecification.cs
(Radarr), src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/UpgradeSpecification.cs
(Sonarr)","evidence":"if (qualityCompare == 0 && newFormatScore < currentFormatScore)"},{"question":"5c. What
reliably keeps out releases with a low score","app":"both","answer":"Only the minimum custom format score of
the profile (minFormatScore): it applies to every release, also when quality or revision is higher. Texts:
Radarr 'Custom Formats {0} have score {1} below Movie's profile minimum {2}', Sonarr 'Custom Formats {0} have
score {1} below Series profile minimum {2}'. The setting 'DoNotUpgrade' for propers does not stop a PROPER in
a search (ProperSpecification is skipped); it only stops REPACKs ('Repack downloading is disabled') and
propers for items in the queue.","oldest":"Same check; text in Radarr v5.10.4.9218: 'Custom Formats {0} have
score {1} below Movie's minimum {2}'.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/CustomFormatAllowedByProfileSpecification.cs,
RepackSpecification.cs, RssSync/ProperSpecification.cs","evidence":"\"Custom Formats {0} have score {1} below
Movie's profile minimum {2}\""},{"question":"5d. Which name the score at import is based
on","app":"radarr","answer":"Radarr v7.1.2 also calculates the score of the new file with the name it will
have AFTER renaming and compares that with the existing file; if the naming scheme drops parts that custom
formats look for, a release that was better before can be refused at import (text with 'AfterRename: ... even
though BeforeRename: ... did.'). For an existing file the scene name is used, else the original file path,
else the relative path.","oldest":"DIFFERENT: v5.10.4.9218 uses the original file name, no calculation after
renaming.","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/MediaFiles/MovieImport/LocalMovieCustomFormatCalculationService.cs;
src/NzbDrone.Core/CustomFormats/CustomFormatCalculationService.cs","evidence":"_fileNameBuilder.BuildFileName(localMovie.Movie,
localMovie.ToMovieFile())"},{"question":"5d. Which name the score at import is based
on","app":"sonarr","answer":"Sonarr calculates the score of the new file from the original name, the languages
of the file and its size, not from the name after renaming. For an existing file the scene name is used, else
the original file path, else the relative path.","oldest":"Same
(v4.0.10.2544).","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/CustomFormats/CustomFormatCalculationService.cs;
src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/UpgradeSpecification.cs","evidence":"if
(qualityCompare == 0 && newFormatScore < currentFormatScore)"},{"question":"5e. What happens to the old file
on an upgrade","app":"both","answer":"The old file is deleted BEFORE the new one is moved or copied. It only
goes to the recycle bin if one is configured; the default of the setting recycleBin is empty, i.e. deleted for
good. An upgrade started by the tool therefore cannot be undone without a recycle
bin.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/MediaFiles/UpgradeMediaFileService.cs; default:
src/NzbDrone.Core/Configuration/ConfigService.cs","evidence":"recycleBinPath =
_recycleBinProvider.DeleteFile(movieFilePath, subfolder);"},{"question":"6a. Can the same release be grabbed
again and again?","app":"both","answer":"YES, if the file has a lower SCORE after import than the release had.
AlreadyImportedSpecification does apply to searches, but it only looks at the last 'grabbed' event and the
import with the same download id, and it stops at once if quality and revision of both are equal. Only if the
quality differs does it compare: 'Has same torrent hash as a grabbed and imported release' or 'Has same
release name as a grabbed and imported release'. A score that dropped because of language, name or size is not
noticed: the release counts as an upgrade again at every search, is downloaded and, with an equal score,
imported again. Two alternating releases are not noticed either. The check is off if completed download
handling is off or if there is no file. The tool needs its own memory: do not search an item again if the last
grab brought no improvement.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/AlreadyImportedSpecification.cs,
IsSatisfiedBy; src/NzbDrone.Core/Qualities/QualityModel.cs, Equals (quality and revision)","evidence":"if
(lastGrabbed.Quality.Equals(imported.Quality))"},{"question":"6b. Which protections against repetition apply
to searches","app":"both","answer":"Apply to searches and RSS: AlreadyImported, Blocklist, Queue, UpgradeDisk,
UpgradeAllowed. Apply only to RSS, not to any search: History (12 hours), Proper, deleted file. Blocklist
matching per movie/series: torrent by hash, without hash by title and same indexer; usenet by title and (same
publish date, or other indexer with publish date +-2 minutes and size +-2 MB). A release posted again under
another date on the same indexer is therefore not recognised.","oldest":"Same rules (in Radarr v7.1.2 moved to
ReleaseComparer.cs, before inside BlocklistService.cs).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/ (files named above);
src/NzbDrone.Core/Blocklisting/BlocklistService.cs; Radarr v7.1.2:
src/NzbDrone.Core/Parser/ReleaseComparer.cs","evidence":"if (item.PublishedDate ==
release.PublishDate)"},{"question":"6c. Refused import","app":"both","answer":"No blocklist entry, no failure,
no new search. The finished download stays in the queue with a warning, and the import is tried again at every
refresh (about every minute), because state importBlocked is checked again and set back to importPending. The
state shown can therefore change between importBlocked, importPending and importing. If exactly one file was
refused, the newest versions keep importPending and show the reason; with several files, and usually in the
old versions, it is importBlocked with 'One or more movies expected in this release were not imported or
missing' / 'One or more episodes expected in this release were not imported or missing from the release'.
While it is in the queue it blocks equal and worse releases. If it is removed without blocklisting, the same
release can be grabbed again at the next search. Typical case: a PROPER with a lower score is grabbed but
refused at import.","oldest":"Same, except for the case of exactly one refused file: RejectedImportService
exists only in the newest versions.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs,
ProcessClientItem; src/NzbDrone.Core/Download/CompletedDownloadService.cs, Check and Import;
src/NzbDrone.Core/Download/DownloadProcessingService.cs","evidence":"if (trackedDownload is { State:
TrackedDownloadState.Downloading or TrackedDownloadState.ImportBlocked })"},{"question":"6d. Failed download:
the app searches again by itself","app":"both","answer":"A download that failed (or is encrypted) is put on
the blocklist, and with autoRedownloadFailed (default true) the app pushes a new MoviesSearch / EpisodeSearch
/ SeasonSearch itself, without trigger Manual. The tool must not send its own search on top; one try by the
tool can lead to several downloads one after the other.","oldest":"Same.","newest":"Radarr v7.1.2.11103,
Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs,
Handle(DownloadFailedEvent)","evidence":"_commandQueueManager.Push(new MoviesSearchCommand { MovieIds = new
List<int> { message.MovieId } });"},{"question":"7a. Which indexers are asked","app":"both","answer":"Those
that are enabled with enableAutomaticSearch = true and are not blocked at the moment, and of these only
indexers without tags or with a tag in common with the movie/series. enableInteractiveSearch does not matter.
Progress message: 'Searching indexers for {0}. {1} active indexers'. With 0 active indexers the command still
ends normally with 0 reports. lastSearchTime of the item is set as soon as at least one indexer was asked,
even if all of them failed; with 0 active indexers it is not set.","oldest":"Same.","newest":"Radarr
v7.1.2.11103, Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs,
Dispatch; src/NzbDrone.Core/Indexers/IndexerFactory.cs,
AutomaticSearchEnabled","evidence":"_indexerFactory.AutomaticSearchEnabled();"},{"question":"7b. Indexers
temporarily disabled after errors","app":"both","answer":"They are left out silently (only debug log
'Temporarily ignoring indexer {0} till {1} due to recent failures.'). A user invoked search does NOT override
this. Duration per level in seconds: 0, 60, 300, 900, 1800, 3600, 10800, 21600, 43200, 86400. The first
failure gives level 1 (1 minute), each further one +1 up to 24 hours. In the first 15 minutes after an app
start the level does not rise and the block lasts at most 5 minutes (except for 429). A success lowers the
level by one and lifts the block at once.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/ThingiProvider/Status/ProviderStatusServiceBase.cs, RecordFailure
and RecordSuccess; EscalationBackOff.cs; src/NzbDrone.Core/Indexers/IndexerFactory.cs,
FilterBlockedIndexers","evidence":"status.DisabledTill = now +
CalculateBackOffPeriod(status);"},{"question":"7c. Indexer answers 429 (too many
requests)","app":"both","answer":"The indexer is blocked at once: for the time in the Retry-After header,
without header for 1 hour. The level is raised until its duration is at least that long (at most 24 hours), so
the block can be longer than requested. Log: Warn 'API Request Limit reached for {0}. Disabled for {1}'. The
same happens if the indexer reports its limit in the answer itself (RequestLimitReachedException). The other
indexers continue; the command ends as completed / successful and does not mention the
error.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases","evidence":"var
retryTime = ex.RetryAfter != TimeSpan.Zero ? ex.RetryAfter : minimumBackoff;"},{"question":"7d. Internet or
indexer not reachable","app":"both","answer":"Counts as a normal failure and raises the level each time. There
is a milder branch for connection and name resolution failures (RecordConnectionFailure, level does not rise),
but it only reacts to a WebException with status ConnectFailure or NameResolutionFailure, and the apps' own
HTTP layer creates WebExceptions only with the status Timeout or ReceiveFailure. So a series of searches
during an internet outage can block all indexers for longer and longer. The tool should stop its run as soon
as the health check reports indexer problems.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases;
src/NzbDrone.Common/Http/Dispatchers/ManagedHttpDispatcher.cs, GetResponseAsync","evidence":"throw new
WebException(\"Http request timed out\", ex, WebExceptionStatus.Timeout, null);"},{"question":"7e. Indexer
gets blocked between search and grab","app":"both","answer":"If the indexer of a release is blocked when the
results are judged, the release is rejected temporarily ('Indexer {name} is blocked till {time} due to
failures, cannot grab release.') and goes to the pending list; the status is cached for 15 seconds. If the
indexer refuses the .nzb/.torrent file itself (e.g. 429), a failure with Retry-After is recorded for the
indexer, the release is skipped and the next one is tried.","oldest":"Same.","newest":"Radarr v7.1.2.11103,
Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/BlockedIndexerSpecification.cs;
src/NzbDrone.Core/Download/DownloadService.cs,
DownloadReport","evidence":"_indexerStatusService.RecordFailure(remoteMovie.Release.IndexerId,
http429.RetryAfter);"},{"question":"7f. How to see blocked indexers or clients before
sending","app":"both","answer":"The v3 API has no endpoint for the block status of indexers or clients; only
GET /api/v3/health shows it, as entries with source, type, message, wikiUrl. Use 'source' (class name) and
'type'; 'message' is translated into the language of the user interface. IndexerStatusCheck: type error = ALL
enabled indexers blocked, warning = some (failures that began less than 6 hours ago; older ones are in
IndexerLongTermStatusCheck). IndexerSearchCheck: warning = no indexer with automatic search, none with
interactive search, or none available at the moment. DownloadClientStatusCheck: error = all clients blocked,
warning = some. DownloadClientCheck: warning = no client, error = a client does not answer.","oldest":"Same
logic.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/Radarr.Api.V3/Health/HealthResource.cs,
src/Sonarr.Api.V3/Health/HealthResource.cs; src/NzbDrone.Core/HealthCheck/Checks/IndexerStatusCheck.cs,
IndexerSearchCheck.cs, DownloadClientStatusCheck.cs, DownloadClientCheck.cs","evidence":"Source =
model.Source.Name,"},{"question":"8a. Grab fails because of the download client: the two
ways","app":"both","answer":"It depends on the type of the exception. (A) DownloadClientUnavailableException
or DownloadClientAuthenticationException: the release goes to the pending list with reason
DownloadClientUnavailable; all further accepted releases of the same protocol go there without being tried
(for the same item with reason Fallback); the other protocol is still tried. Only a debug log: 'Failed to send
release '{0}' from Indexer {1} to download client, storing until later.' (B) Any other exception: Warn
'Couldn't add release '{0}' from Indexer {1} to download queue.', the release is dropped, NOT stored, and the
NEXT accepted release is tried. Release no longer at the indexer: Warn 'Failed to download release '{0}' from
Indexer {1}. Release not available', next one.","oldest":"Same ('no longer available' is HTTP 404; Radarr
v7.1.2 also 410).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, ProcessDecisions and
ProcessDecisionInternal","evidence":"if (ex is DownloadClientUnavailableException || ex is
DownloadClientAuthenticationException)"},{"question":"8b. What the command shows when the client is
down","app":"both","answer":"Nothing of it. In both cases the command ends with status completed, result
successful and '... 0 reports downloaded.' There is no error in the command, neither for client errors nor for
indexer errors. The number counts only direct grabs, not releases stored as pending. The tool must look at
health before sending and at queue and history afterwards.","oldest":"Same.","newest":"Radarr v7.1.2.11103,
Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, ProcessDecisions;
MoviesSearchService.cs, EpisodeSearchService.cs, SeasonSearchService.cs","evidence":"downloadedCount +=
processDecisions.Grabbed.Count;"},{"question":"8c. Which client falls into which case when it is not
reachable","app":"both","answer":"SABnzbd: connection refused and timeout -> pending. NZBGet in Radarr:
timeout -> pending, refused -> dropped, next release; NZBGet in Sonarr: refused -> pending, timeout ->
dropped, next release. Transmission and Deluge: timeout -> pending, refused -> dropped, next release.
qBittorrent: nearly always DownloadClientException ('Failed to connect to qBittorrent, check your settings.' /
'... please check your settings.') -> dropped, next release; only a timeout at login or wrong credentials ->
pending. Wrong credentials in general -> pending.","oldest":"Same for these clients. qBittorrent: only Radarr
v7.1.2 turns HTTP 409 (torrent already there) into DownloadClientRejectedReleaseException; the result is the
same (dropped, next release).","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/Clients/: Sabnzbd/SabnzbdProxy.cs, Nzbget/NzbgetProxy.cs,
Transmission/TransmissionProxy.cs, Deluge/DelugeProxy.cs, QBittorrent/QBittorrentProxyV2.cs","evidence":"throw
new DownloadClientException(\"Failed to connect to qBittorrent, please check your settings.\",
ex);"},{"question":"8d. Side effect: downloads at the indexer although the client is
down","app":"both","answer":"The .nzb/.torrent file is fetched from the indexer BEFORE the client is
contacted. In case (B) of 8a this is repeated for EVERY accepted release, 2 seconds apart per host, and each
one counts towards the grab limit at the indexer. One search with an unreachable qBittorrent can use up dozens
of grabs without a single download. So never send a search while health reports DownloadClientCheck or
DownloadClientStatusCheck.","oldest":"Same.","newest":"Radarr v7.1.2.11103, Sonarr
v4.0.20.3014","source":"src/NzbDrone.Core/Download/UsenetClientBase.cs, Download; TorrentClientBase.cs,
DownloadFromWebUrl; DownloadService.cs, DownloadReport (rate limit)","evidence":"return
AddFromNzbFile(remoteMovie, filename, nzbData);  (last line, after the file was fetched)"},{"question":"8e.
What happens to pending releases","app":"both","answer":"They are judged again together with the new releases
at every RSS sync (rssSyncInterval, default Radarr 30, Sonarr 15 minutes; values 1 to 9 become 10; with 0 the
task never runs by itself and pending releases stay where they are). Then the RSS rules apply: monitored,
availability, delay profile and 12 hour history. So a download can start much later although the command
reported 0; for unmonitored items the pending release is rejected and removed. A release with reason
DownloadClientUnavailable is not sent to a client that is still blocked.","oldest":"Same.","newest":"Radarr
v7.1.2.11103, Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/Indexers/RssSyncService.cs, Sync;
src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs;
src/NzbDrone.Core/Jobs/TaskManager.cs","evidence":"var reports =
rssReleases.Concat(pendingReleases).ToList();"},{"question":"8f. No suitable client, or client in
backoff","app":"both","answer":"No client for the protocol: '{protocol} Download client isn't configured yet'
-> pending. Only clients with other tags: 'No download client was found without tags or a matching movie tag.
Please check your settings.' (Sonarr: 'series tag') -> pending. Client set at the indexer does not exist:
'Indexer specified download client does not exist for {name}' -> pending. A client in backoff is used by a
search all the same if there is no other one. The backoff of clients is recorded by the queue refresh (not by
a failed grab), starts after 5 minutes of failures and is at most 1 hour.","oldest":"Radarr v5.10.4.9218 and
Sonarr v4.0.10.2544: with only wrongly tagged clients the text is '{protocol} Download client isn't configured
yet'; the new text exists in Sonarr from build v4.0.10.2579 on. Result the same (pending).","newest":"Radarr
v7.1.2.11103, Sonarr v4.0.20.3014","source":"src/NzbDrone.Core/Download/DownloadClientProvider.cs,
GetDownloadClient; DownloadService.cs, DownloadReport;
DownloadClientStatusService.cs","evidence":"_logger.Trace(\"No non-blocked Download Client available, retrying
blocked one.\");"}],"open":["That a refused connection or a DNS error reaches the code as HttpRequestException
(and not as WebException) is behaviour of .NET and not visible in the two repositories. The statements on
refused connections in 7d and 8c depend on it; the statements on timeouts are visible in
ManagedHttpDispatcher.cs.","Download clients other than SABnzbd, NZBGet, qBittorrent, Transmission and Deluge
were not traced, so it is open for them whether an unreachable client leads to 'pending' or to 'dropped, next
release'.","Sonarr 4.0.10 is not one single state: there are the builds v4.0.10.2544, .2579, .2624 and .2656.
.2544 was read in full and .2656 compared with it for the search, decision, download, queue and status files;
.2579 and .2624 were only checked for the files that differ. Known differences: trigger set in
CommandQueueManager instead of the controller, de-duplication of daily/anime results and the message for
wrongly tagged clients (from .2579), pending list of deleted series and queue status as enum (from .2624). The
app version alone (4.0.10) does not tell them apart; the fourth number is needed.","Tags used: Radarr
v5.10.4.9218 and v7.1.2.11103, Sonarr v4.0.10.2544 and v4.0.20.3014. All exist; v7.1.2.11103 and v4.0.20.3014
were the newest tags. Versions between the oldest and the newest were not read (except the Sonarr 4.0.10
builds named above).","Everything was read from the source code only; nothing was tried on a running Radarr or
Sonarr.","How quickly a newly added download shows up in the list of the download client itself is decided by
the client and not by these repositories; the 5 seconds in 2c are only the earliest moment at which the app
asks."],"surprises":["MoviesSearch and EpisodeSearch download UNMONITORED items, in Radarr also movies that
are not available yet. Only SeasonSearch respects the monitored flag. The tool must check monitored (Sonarr:
episode AND series) and isAvailable itself, right before sending.","'Completed / successful / 0 reports
downloaded' does not mean that nothing was found or that nothing will come: it also appears when all indexers
failed, when no indexer was active, when the download client is down, or when the release was stored as
pending and is downloaded later.","The answer to the POST can be a foreign command: if the app has already
queued the same search itself after a failed download, its command is returned, and that one is not user
invoked. Look at 'trigger' in the answer.","A queue check right after a grab is worthless: for at least 5
seconds neither the app nor the API sees the new download, and the same release can be grabbed twice. Never
send two searches for the same item in quick succession, and do not put episodes into one EpisodeSearch that
may come in the same multi-episode release.","An empty queue does not prove that nothing is downloading: if
the download client is unreachable or blocked, or right after an app start, its entries are simply missing.
Read health together with the queue; treat a failing queue request as 'unknown', not as 'empty'.","The queue
API also shows pending releases (status 'delay' or 'downloadClientUnavailable'), the decision engine ignores
them. In Sonarr a pack gives one entry per episode with the same downloadId, so sizes must be counted once per
downloadId.","Nothing cancels a running download: if a better release turns up, both are downloaded.","A
higher quality or a PROPER is accepted even with a lower custom format score, e.g. without the wanted audio
language. Only the minimum custom format score of the profile prevents that reliably.","A PROPER with a lower
score is downloaded but refused at import; it then stays in the queue and is tried again every minute.","The
same release can be downloaded endlessly if its file scores lower after import than the release did. The apps'
own check only notices a different quality, not a different score, and the 12 hour history check does not
apply to searches. The tool needs its own memory and a limit per item.","One single good file or one single
unmonitored episode blocks the whole season pack. The missing episodes then have to be found as single
releases.","One SeasonSearch can start as many downloads as the season has episodes, and for anime, daily
series and specials it can cause many indexer requests. Limits in the tool must count downloads and requests,
not commands.","A season with exactly one episode (or one episode per scene season) is searched as a single
episode; packs are refused there.","The apps' free space check only looks at the library folder and at one
release at a time. It knows neither the download disk nor running downloads, and a library disk that is not
connected does not stop the download (except in Radarr 5.10.4).","A 429 blocks an indexer for at least 1 hour
if there is no Retry-After header, and a manual search does not get around it. An internet outage raises the
block with every further search, up to 24 hours. Stop the run at the first indexer problem.","With an
unreachable qBittorrent (and with a refused connection for Transmission, Deluge and NZBGet in Radarr) every
accepted release is fetched from the indexer one after the other. That uses up the grab limit without any
download, and nothing is stored as pending.","lastSearchTime is not proof of a successful search: it is set
even if every indexer failed. With 0 active indexers it is not set.","After a failed download the app starts a
new search by itself (autoRedownloadFailed, default true). A tool that reacts to the failure as well causes
double searches.","On an upgrade the old file is deleted before the new one is moved, and the recycle bin is
off by default. Check the setting recycleBin before allowing upgrade searches.","One episode of a daily series
without air date makes the whole EpisodeSearch fail, and the remaining ids of the command are not
searched.","Fields that are null are missing in the JSON answers (e.g. message, exception, ended). Health
messages are translated, so only 'source' and 'type' can be evaluated.","CutoffSpecification, named in the
question, does not exist in any of the versions read; that logic is in UpgradeDiskSpecification and
UpgradableSpecification."]}

Read the source yourself, independently, and try to refute each entry. Look at the actual code of the named
files in both versions, not at the quotes in the report. Give one verdict for each entry, use its question
text as the name, and correct whatever is wrong or incomplete. Pay particular attention to exact format
strings, field names, values, and to differences between the two versions. Then list what is important and
missing. Also settle the points under "open" if the source allows it.
```
