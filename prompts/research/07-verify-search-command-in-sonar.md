# Verify: Search command in Sonarr

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 10:02 (CET) |
| Runtime | 25 min |
| of which thinking | 11 min |
| Answers / tool calls | 39 / 125 |
| Output tokens | 145,945 |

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
Topic: the commands EpisodeSearch and SeasonSearch in Sonarr from the request to the result.
Files to start with (paths may differ between versions): src/Sonarr.Api.V3/Commands/CommandController.cs and
CommandResource.cs, src/NzbDrone.Core/Messaging/Commands/, src/NzbDrone.Core/IndexerSearch/
(EpisodeSearchCommand, EpisodeSearchService, SeasonSearchCommand, SeasonSearchService, ReleaseSearchService),
src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, src/NzbDrone.Core/ProgressMessaging/,
src/NzbDrone.Core/Housekeeping/.
Questions:
1. Exact JSON body for a search of one episode and for one season; how the name is matched to the command
   class; status code and body of the answer.
2. Which trigger and priority a command from the API gets, and whether anything (User-Agent, a field in the
   body such as "trigger") can change that from outside.
3. What happens if an equal command is already queued or running, and what counts as equal.
4. How many commands run at the same time, and whether these two are exclusive, long running or blocked by
   others.
5. EpisodeSearch: is an UNMONITORED episode (or one of an unmonitored series) searched when the command comes
   from the API? One without an air date, or whose file already meets the cutoff? What if the id does not
   exist any more?
6. SeasonSearch: which episodes of the season count (monitored only? aired only? also those that have a file
   which is fine already?), and exactly how many and which searches it sends to each indexer: one for the
   season, more because of scene numbering, or one for each episode (when: anime, daily shows, specials,
   season 0)? What if the season has no monitored episode?
7. When and where lastSearchTime is written: for which episodes (all of the season, or only the monitored
   ones, or those that are wanted), before or after asking the indexers, also if every indexer failed, also
   for interactive searches. Since which version does EpisodeResource carry lastSearchTime?
8. Which texts end up in the "message" field of the command, and exactly which text tells how many releases
   were grabbed at the end (exact format strings for both commands, singular/plural). Does it stay after the
   end? What do "status" and "result" say after success, after an exception, after a restart of the app in the
   middle?
9. How long GET /api/v3/command/{id} still finds a finished command, and what it answers when it is gone.
10. What happens if no indexer has automatic search enabled or all are temporarily disabled because of errors:
    does the command still end successfully with 0 reports?
11. A file with two episodes (S01E01E02): is one EpisodeSearch with the id of the first episode enough to find
    a release for both, and what does a search with both ids do (one or two searches)?

Their report:
{"facts":[{"question":"1. JSON body for one episode / one season, and how the name is matched","answer":"POST
/api/v3/command with Content-Type application/json. One episode:
{\"name\":\"EpisodeSearch\",\"episodeIds\":[123]}. One season:
{\"name\":\"SeasonSearch\",\"seriesId\":12,\"seasonNumber\":3}. The name is compared ignoring case with the
class name after removing the text \"Command\" (EpisodeSearchCommand -> EpisodeSearch); sending
\"EpisodeSearchCommand\" as name does not match. The raw body is then read a second time into the matched
class: property names ignore case, unknown or misspelled fields are silently ignored, ids must be real JSON
numbers (a number written as text makes the second reading fail -> 500). Missing fields get the default:
seriesId 0 (-> command fails later), seasonNumber 0 (= specials!), episodeIds null (-> command fails
later).","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/Sonarr.Api.V3/Commands/CommandController.cs
StartCommand; src/NzbDrone.Core/IndexerSearch/EpisodeSearchCommand.cs;
src/NzbDrone.Core/IndexerSearch/SeasonSearchCommand.cs;
src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs","evidence":".Equals(commandResource.Name,
StringComparison.InvariantCultureIgnoreCase));"},{"question":"1. Status code and body of the
answer","answer":"Success: 201 Created with a Location header pointing to GET /api/v3/command/{id}. Body =
CommandResource: id, name, commandName (name split at capitals, \"Episode Search\"), body (the command itself
incl. episodeIds or seriesId/seasonNumber), priority \"normal\", status \"queued\" (or already \"started\"),
result \"unknown\", queued, trigger \"manual\", sendUpdatesToClient (always true for these two),
updateScheduledTask; started, ended, duration, message, exception, stateChangeTime, clientUserAgent,
lastExecutionTime only when they have a value (null fields are left out). Enums are camelCase text, times are
UTC \"yyyy-MM-ddTHH:mm:ssZ\" without fractions. Errors: empty or missing name -> 400 with a JSON ARRAY of
validation errors; unknown name or unreadable values -> 500 with {\"message\",\"description\"}; while Sonarr
is starting -> 503 with {\"errorMessage\":\"Sonarr is starting up, please try again later\"}. The POST does
not check whether the ids exist.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/Sonarr.Api.V3/Commands/CommandController.cs
StartCommand; src/Sonarr.Api.V3/Commands/CommandResource.cs CommandResourceMapper.ToResource;
src/Sonarr.Http/REST/RestController.cs Created; src/Sonarr.Http/ErrorManagement/SonarrErrorPipeline.cs;
src/Sonarr.Http/Middleware/StartingUpMiddleware.cs;
src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs","evidence":"return
CreatedAtAction(nameof(GetResourceByIdWithErrorHandler), new { id = id }, result);"},{"question":"2. Trigger
and priority of an API command, changeable from outside?","answer":"Always trigger Manual and priority Normal
(only ManualImport gets High). Nothing from outside changes that: a \"trigger\" field in the body is
overwritten, a \"priority\" field is not used (an invalid enum text in one of them gives 400). The user agent
is only stored in clientUserAgent for display, and it is read from a header literally named \"UserAgent\", not
the standard \"User-Agent\", so it is normally empty. What Manual changes in these two commands:
userInvokedSearch = true, so delay profiles are skipped and the release source is UserInvokedSearch. The
history check is skipped in every search, whatever the trigger.","app":"sonarr","oldest":"same result;
v4.0.10.2544 additionally sets command.Trigger = CommandTrigger.Manual in the controller, from tag
v4.0.10.2579 on the code is identical to the
newest","newest":"v4.0.20.3014","source":"src/Sonarr.Api.V3/Commands/CommandController.cs StartCommand;
src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Push;
src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/DelaySpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/HistorySpecification.cs","evidence":"var
trackedCommand = _commandQueueManager.Push(command, priority, CommandTrigger.Manual);"},{"question":"3. Equal
command already queued or running","answer":"Push looks (under a lock, in memory) for a queued or started
command of the same name with an equal body. If there is one, nothing new is queued and the EXISTING command
is returned: again 201, with the old id, old \"queued\" time, its current status and its trigger. There is no
flag for this; it can only be recognised by an id already known or a \"queued\" time before the request.
Finished commands do not count. Equal means: same class and equal values of all properties declared in that
class. EpisodeSearch: episodeIds compared as a set (order and repeats do not matter, [1] is not equal to
[1,2]). SeasonSearch: seriesId and seasonNumber. Trigger and priority are not compared. EpisodeSearch and
SeasonSearch are never equal to each other, so a season search does not stop an episode search of the same
season. Sonarr queues the same commands itself with trigger \"unspecified\" (after a failed download, and for
newly found missing episodes); if such a one is returned, it keeps its trigger, so delay profiles do apply to
it.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs
Push; src/NzbDrone.Core/Messaging/Commands/CommandEqualityComparer.cs Equals;
src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs;
src/NzbDrone.Core/Tv/EpisodeRefreshedService.cs","evidence":"var existing = existingCommands.FirstOrDefault(c
=> CommandEqualityComparer.Instance.Equals(c.Body, command));"},{"question":"4. How many commands run at once;
exclusive, long running, blocked by others?","answer":"3 worker threads for ALL commands; next is the one with
the highest priority, then the oldest queued time. EpisodeSearch and SeasonSearch override none of
IsExclusive, IsLongRunning, RequiresDiskAccess (all false), so up to three searches can run in parallel. They
wait only when all 3 threads are busy, when an exclusive command runs, or when an exclusive command is next in
line while something else still runs (only ApplicationUpdate is exclusive). Running long or disk-access
commands (RssSync, RefreshSeries, ProcessMonitoredDownloads, DownloadedEpisodesScan) do not block them beyond
using a thread. Scheduled tasks have priority Low (except RefreshMonitoredDownloads = High), so queued API
searches (Normal) go BEFORE RSS sync, housekeeping and cleanup.","app":"sonarr","oldest":"same (v4.0.10.2544),
incl. the lists of exclusive, long-running and disk-access
commands","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs;
src/NzbDrone.Core/Messaging/Commands/CommandQueue.cs TryGet; src/NzbDrone.Core/Messaging/Commands/Command.cs;
src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Jobs/ScheduledTask.cs","evidence":"private const int
THREAD_LIMIT = 3;"},{"question":"5. EpisodeSearch: unmonitored episode or unmonitored series","answer":"Yes,
it is searched and a release can be grabbed. EpisodeSearch passes monitoredOnly = false everywhere; nothing
looks at monitored before the search, and the monitored check on the found releases is skipped. The same holds
for an unmonitored series. The calling tool has to check episode.monitored and series.monitored itself. For
standard series an EpisodeSearch never takes a season pack (rejected with \"Full season
pack\").","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs
Execute(EpisodeSearchCommand); src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs EpisodeSearch;
src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/Search/SingleEpisodeSearchMatchSpecification.cs","evidence":"_logger.Debug(\"Skipping
monitored check during search\");"},{"question":"5. EpisodeSearch: no air date, not yet aired, file already
meets the cutoff","answer":"Standard and anime episodes are searched without any look at the air date (missing
or in the future makes no difference). Daily series: an episode without AirDate throws
SearchFailedException(\"Air date is missing\") and the command ends as failed. An existing file is NOT looked
at before the search: the indexers are asked and lastSearchTime is written; only afterwards the releases are
rejected one by one (\"Existing file meets cutoff: {0}\" and similar), so the command ends successful with \"0
reports downloaded\". If the file does not meet the cutoff, an upgrade can be
grabbed.","app":"sonarr","oldest":"same for the search. When the quality profile does not allow upgrades, the
reject reasons differ in detail (the newest has its own upgrades-not-allowed handling in the upgrade and queue
checks)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
EpisodeSearch; src/NzbDrone.Core/Exceptions/SearchFailedException.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs","evidence":"throw new
SearchFailedException(\"Air date is missing\");"},{"question":"5. EpisodeSearch: id no longer exists, list
empty or missing","answer":"The POST still answers 201. When the command runs, GetEpisode throws
ModelNotFoundException (\"Episode with ID ... does not exist\"): status \"failed\", message \"Failed\", the
text is in \"exception\". With several ids the ids after the bad one are not searched. episodeIds missing ->
null -> NullReferenceException -> failed. Empty list [] -> \"completed\"/\"successful\" without any search and
without a message. Episode ids can disappear when a series refresh deletes or recreates episodes, so ids
should be read freshly before sending.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs
Execute(EpisodeSearchCommand); src/NzbDrone.Core/Tv/EpisodeService.cs GetEpisode;
src/NzbDrone.Core/Datastore/BasicRepository.cs Get;
src/NzbDrone.Core/Datastore/ModelNotFoundException.cs","evidence":"throw new
ModelNotFoundException(typeof(TModel), id);"},{"question":"6. SeasonSearch, standard series: which episodes
and how many searches","answer":"Called with missingOnly = false and monitoredOnly = true. For the number of
searches ALL episodes of the season in the database count (also unmonitored, not aired, with a good file).
Normally exactly ONE season search per active indexer. The episodes are grouped by scene season number plus
season number and by the scene mappings (alternative titles/seasons, search mode); every group gives one
search, so there are more with scene numbering or alternative titles (project test: 2 searches for a season
split over two scene seasons). A group with exactly one episode is sent as a single-episode search (season +
episode) instead. Monitored only acts afterwards on the found releases (\"Series is not monitored\", \"Episode
is not monitored\", \"One or more episodes is not monitored\"). The season's own monitored flag is not looked
at.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs
Execute; src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SeasonSearch, GetSceneSeasonMappings;
src/NzbDrone.Core/IndexerSearch/Definitions/SceneSeasonMapping.cs","evidence":"_releaseSearchService.SeasonSearch(message.SeriesId,
message.SeasonNumber, false, true, message.Trigger == CommandTrigger.Manual, false)"},{"question":"6.
SeasonSearch, anime","answer":"Only episodes that are monitored AND already aired (AirDateUtc before now)
count; existing files are not considered. Per active indexer: one anime season search per distinct scene
season among these episodes, and then one single search for EVERY one of these episodes, one after another. So
a season with 24 monitored aired episodes means 1 + 24 searches per indexer. Season 0 of an anime series goes
the same way. (A single EpisodeSearch of an anime special without absolute number uses the special search
instead.)","app":"sonarr","oldest":"same number of searches; v4.0.10.2544 only lacks the extra de-duplication
of results per single search (added in
v4.0.10.2579)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
SearchAnimeSeason, SearchAnime","evidence":".Where(ep => ep.AirDateUtc.HasValue &&
ep.AirDateUtc.Value.Before(DateTime.UtcNow))"},{"question":"6. SeasonSearch, daily series","answer":"Only
monitored episodes with an AirDate count (not yet aired ones are included, existing files are not considered).
They are grouped by calendar year of the air date: more than one episode in a year -> one search for the whole
year; exactly one -> one search for that date. A season that crosses new year therefore gives two searches per
indexer. Season 0 of a daily series goes the same way.","app":"sonarr","oldest":"same (v4.0.10.2544), only
without the extra de-duplication for a single
date","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
SearchDailySeason, SearchDaily","evidence":"foreach (var yearGroup in episodesToSearch.GroupBy(v =>
DateTime.ParseExact(v.AirDate, Episode.AIR_DATE_FORMAT, CultureInfo.InvariantCulture).Year))"},{"question":"6.
SeasonSearch, season 0 / specials of a standard series","answer":"One special search with text queries
\"<series title> <episode title>\" for the monitored episodes, plus one normal single search (season 0 +
episode number, more with scene mappings) for each monitored episode. Specials are thus searched one by one,
not as a pack. An EpisodeSearch of one special does the same for that one episode: 2
searches.","app":"sonarr","oldest":"different: the text queries contain the titles of ALL episodes of season
0, also the unmonitored ones. The monitored filter (and removing duplicate titles) is first in tag
v4.0.12.2892","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
SearchSpecial, SearchSingle","evidence":".Where(e => interactiveSearch || !monitoredOnly ||
e.Monitored)"},{"question":"6. SeasonSearch: no monitored episode, unmonitored series, unknown season or
series","answer":"Standard season without a monitored episode: the indexers are asked anyway, every release is
rejected, lastSearchTime is written for the whole season, end \"0 reports downloaded\". Season 0 of a standard
series without monitored episode: the special search is still dispatched and lastSearchTime written for all
its episodes. Anime and daily without a matching episode: no search at all, lastSearchTime unchanged, still
completed/successful with 0. Unmonitored series: for a standard series searched, then everything is rejected
(\"Series is not monitored\"). Season number without episodes: no search, completed/successful with 0. Unknown
seriesId: ModelNotFoundException -> failed.","app":"sonarr","oldest":"same, except season 0 without monitored
episode: the oldest sends the title queries of all specials, the newest has no titles left and sends no
Newznab/Torznab request for that
part","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SeasonSearch,
SearchSpecial, SearchAnimeSeason, SearchDailySeason;
src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs","evidence":"return
DownloadSpecDecision.Reject(DownloadRejectionReason.EpisodeNotMonitored, \"One or more episodes is not
monitored\");"},{"question":"6. HTTP requests behind one search (Newznab/Torznab)","answer":"One \"search\"
can be several HTTP requests. First by id (t=tvsearch with tvdbid etc. and &season=N, or &season=N&ep=E;
daily: &season=YYYY, or with &ep=MM/DD), page by page (up to 100 per page) until a page is not full, 1000
results or 30 pages. Only if nothing came back, a second step with one request per title. Anime season
request: only when the indexer option for standard format search is on and the season is above 0. Anime
episode: one request by id with q=<absolute number> plus one per title (plus season/ep requests with that
option). Special: one text request per series title and episode title. Between two requests to the same
indexer there are at least 2 seconds, so a season search of a long anime season or of many specials runs for
minutes.","app":"sonarr","oldest":"same, except which title list is used for indexers with a \"raw\" text
search engine","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Indexers/Newznab/NewznabRequestGenerator.cs
GetSearchRequests; src/NzbDrone.Core/Indexers/HttpIndexerBase.cs FetchReleases, FetchIndexerResponse;
src/NzbDrone.Common/TPL/RateLimitService.cs","evidence":"public virtual TimeSpan RateLimit =>
TimeSpan.FromSeconds(2);"},{"question":"6. SeasonSearch: when a season pack can be taken","answer":"A pack is
only accepted if all episodes in it are monitored, all have an air date not later than 24 hours from now
(\"Full season release rejected. All episodes haven't aired yet.\"), and for every existing file of these
episodes the release is an upgrade and the cutoff is not met yet. One file that already meets the cutoff is
enough to reject the whole pack. Otherwise only single-episode releases found by the season search remain;
several of them can be grabbed in one command, so the number in the message can be greater than
1.","app":"sonarr","oldest":"same in effect (v4.0.10.2544); details for profiles without upgrades
differ","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/FullSeasonSpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs;
src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs ProcessDecisions","evidence":"foreach (var file in
subject.Episodes.Where(c => c.EpisodeFileId != 0).Select(c => c.EpisodeFile.Value))"},{"question":"7. When and
where lastSearchTime is written","answer":"Only in ReleaseSearchService.Dispatch: after all indexers have
answered or failed, before the releases are judged and grabbed, and only if at least one indexer was active
(automatic search on, valid settings, not temporarily disabled, tags fit the series). It is also written when
every active indexer failed, because their errors are caught. It is NOT written when no indexer was active. An
interactive search (GET /api/v3/release) uses the same method and writes it too, judged by the indexers with
interactive search on. RSS sync does not write it.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
Dispatch, DispatchIndexer; src/NzbDrone.Core/Tv/EpisodeService.cs UpdateLastSearchTime;
src/Sonarr.Api.V3/Indexers/ReleaseController.cs","evidence":"// Update the last search time for all episodes
if at least 1 indexer was searched."},{"question":"7. For which episodes lastSearchTime is
written","answer":"For all episodes of the search criteria. EpisodeSearch: only the one episode of the id (not
the second episode of a double-episode file). SeasonSearch standard: all episodes of the season, also
unmonitored, not aired and with a good file. Anime: all episodes of the season as soon as at least one
monitored aired one exists, then again each searched one. Daily: only the monitored ones with an air date.
Season 0 of a standard series: all, then again the monitored ones.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
Get<TSpec>, Dispatch","evidence":"criteriaBase.Episodes.ForEach(e => e.LastSearchTime =
lastSearchTime);"},{"question":"7. Since which version EpisodeResource carries lastSearchTime","answer":"First
in tag v4.0.9.2332 (v4.0.9.2300 and the older 4.0 tags checked do not have it), so every supported version
(4.0.10 and newer) returns it. The database column exists since migration 130. JSON field \"lastSearchTime\",
UTC, whole seconds; the field is left out when the episode was never searched.","app":"sonarr","oldest":"same,
field present in
v4.0.10.2544","newest":"v4.0.20.3014","source":"src/Sonarr.Api.V3/Episodes/EpisodeResource.cs;
src/NzbDrone.Core/Datastore/Migration/130_episode_last_searched_time.cs","evidence":"public DateTime?
LastSearchTime { get; set; }"},{"question":"8. Texts that appear in message while the command
runs","answer":"Each progress log line of the command overwrites message. In order: \"Searching indexers for
{0}. {1} active indexers\"; \"Total of {0} reports were found for {1} from {2} indexers\"; \"Processing {0}
releases\" or \"No results found\"; \"Processing release {0}/{1}\"; per grab \"Report sent to {0}. Indexer
{1}. {2}\" (download client, indexer, release title); then the final text; after an exception \"Failed\". The
search description looks like \"[Title : S01E02]\", \"[Title : S01]\", \"[Title : 2024-05-13]\", \"[Title :
2024]\", \"[Title : S01E02 (14)]\" or \"[Title] Specials\". All texts are fixed English, not translated. While
the command is only queued there is no message field.","app":"sonarr","oldest":"same texts
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/ProgressMessaging/ProgressMessageTarget.cs;
src/NzbDrone.Common/Instrumentation/Extensions/LoggerExtensions.cs;
src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs Dispatch;
src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs; src/NzbDrone.Core/Download/DownloadService.cs;
src/NzbDrone.Core/IndexerSearch/Definitions/*.cs","evidence":"_logger.ProgressInfo(\"Searching indexers for
{0}. {1} active indexers\", criteriaBase, indexers.Count);"},{"question":"8. Exact final text with the number
grabbed (EpisodeSearch)","answer":"Exactly \"Episode search completed. {0} reports downloaded.\" There is no
singular form: one grab gives \"Episode search completed. 1 reports downloaded.\" {0} is the number of
releases successfully handed to a download client. The line is written inside the loop over the ids, so with
several ids the final message only has the number of the LAST id, not the sum. It stays as message after the
end (the command has no CompletionMessage), but only in memory.","app":"sonarr","oldest":"same text
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs
Execute(EpisodeSearchCommand); src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs
ExecuteCommand","evidence":"_logger.ProgressInfo(\"Episode search completed. {0} reports downloaded.\",
processed.Grabbed.Count);"},{"question":"8. Exact final text with the number grabbed
(SeasonSearch)","answer":"Exactly \"Season search completed. {0} reports downloaded.\" Also without a singular
form (\"1 reports downloaded.\"). {0} is the sum for the whole command (all searches of the season are judged
together). It stays as message after the end, but only in memory.","app":"sonarr","oldest":"same text
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs
Execute","evidence":"_logger.ProgressInfo(\"Season search completed. {0} reports downloaded.\",
processed.Grabbed.Count);"},{"question":"8. What the number in the message does not count","answer":"Not
counted are: rejected releases; releases the indexer no longer has; releases the download client refused with
another error (only a warning in the log); and releases PARKED as pending. Parked are: (a) download client
unavailable or login failed -> reason DownloadClientUnavailable; (b) releases whose only rejections are
temporary, above all the minimum age for Usenet (\"Only {0} minutes old, minimum age is {1} minutes\") or an
indexer that was blocked meanwhile -> reason Delay. A parked release is judged again at the next RSS sync and
can be grabbed then, although the command said 0. Parked releases (except those stored as fallback) are shown
in Sonarr's queue.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs
ProcessDecisions, PreparePending, ProcessDecisionInternal;
src/NzbDrone.Core/DecisionEngine/Specifications/MinimumAgeSpecification.cs;
src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs GetPendingQueue;
src/NzbDrone.Core/Indexers/RssSyncService.cs Sync","evidence":"PreparePending(pendingAddQueue, grabbed,
pending, report, PendingReleaseReason.DownloadClientUnavailable);"},{"question":"8. status and result after
success, exception, restart in the middle","answer":"Success: status \"completed\", result \"successful\",
also with 0 reports. Exception: status \"failed\", message \"Failed\", field exception with the full text and
stack trace, result stays \"unknown\" (never \"unsuccessful\" for these two). Sonarr ended in the middle: at
the next start a command that was running becomes \"orphaned\" (ended = time of the start, result \"unknown\",
no message) and is not repeated; commands that were only queued are queued again with the same id and do run.
All values of status: queued, started, completed, failed, aborted, cancelled, orphaned (aborted and cancelled
are never set in the files read); of result: unknown, successful, unsuccessful.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs
ExecuteCommand; src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Complete, Fail, Requeue,
Handle(ApplicationStartedEvent); src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs OrphanStarted;
CommandStatus.cs; CommandResult.cs","evidence":"_commandQueueManager.Fail(commandModel, \"Failed\",
ex);"},{"question":"8./9. What is lost once the command is no longer in memory","answer":"The database row has
neither the message (excluded from the mapping) nor the final result (at the end only EndedAt, Status,
Duration and Exception are written; Result keeps the value from the insert). After the memory cleanup or a
restart, GET /api/v3/command/{id} therefore shows status \"completed\" but result \"unknown\" and no message.
The number grabbed can then no longer be read from the command.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs
End; src/NzbDrone.Core/Datastore/TableMapping.cs","evidence":"SetFields(command, c => c.EndedAt, c =>
c.Status, c => c.Duration, c => c.Exception);"},{"question":"9. How long GET /api/v3/command/{id} finds a
finished command","answer":"Complete with message and result: at least 5 minutes after the end. The cleanup
runs as the scheduled command MessagingCleanup (every 5 minutes, scheduler tick 30 seconds, priority Low) and
in the daily housekeeping, so it usually disappears from memory about 5 to 11 minutes after the end, later if
the command queue is busy. After that the row still comes from the database (without message and result) until
1 day after the end; the same cleanup deletes it then. Afterwards the answer is 404 Not Found. GET
/api/v3/command (the list) only shows commands that are still in memory.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs
Get, All, CleanCommands; src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs Trim;
src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Jobs/Scheduler.cs;
src/NzbDrone.Core/Housekeeping/Housekeepers/CleanupCommandQueue.cs; src/Sonarr.Http/REST/RestController.cs
GetResourceByIdWithErrorHandler","evidence":".Where(c => c.EndedAt <
DateTime.UtcNow.AddMinutes(-5))"},{"question":"10. No indexer with automatic search, or all temporarily
disabled","answer":"Yes, it still ends as \"completed\"/\"successful\" with \"... search completed. 0 reports
downloaded.\" The list of indexers leaves out those with invalid settings, those without automatic search,
those temporarily disabled after failures, and those whose tags do not fit the series. With none left the
messages are \"Searching indexers for ... 0 active indexers\" and \"No results found\". The only lasting sign
is that lastSearchTime does NOT change. To see it beforehand: the health check IndexerSearchCheck warns when
no indexer has automatic search on or when all of them are unavailable because of
failures.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
Dispatch; src/NzbDrone.Core/Indexers/IndexerFactory.cs AutomaticSearchEnabled, FilterBlockedIndexers;
src/NzbDrone.Core/ThingiProvider/ProviderFactory.cs Active;
src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs","evidence":"_indexerFactory.AutomaticSearchEnabled();"},{"question":"10.
Indexers active, but every request fails","answer":"Every error (timeout, request limit, wrong key, ...) is
caught, logged and recorded for the indexer; the command ends \"completed\"/\"successful\" with \"0 reports
downloaded\" and lastSearchTime IS written. So neither the command nor lastSearchTime shows that nothing was
really searched. The failing indexers are then left out for a while: back-off steps 0, 1 min, 5 min, 15 min,
30 min, 1 h, 3 h, 6 h, 12 h, 24 h; after a request limit at least 1 hour or the Retry-After
time.","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/Indexers/HttpIndexerBase.cs FetchReleases;
src/NzbDrone.Core/ThingiProvider/Status/ProviderStatusServiceBase.cs;
src/NzbDrone.Core/ThingiProvider/Status/EscalationBackOff.cs;
src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs DispatchIndexer","evidence":"_logger.Warn(\"API
Request Limit reached for {0}. Disabled for {1}\", this, retryTime);"},{"question":"11. File with two episodes
(S01E01E02): is one EpisodeSearch with the first id enough?","answer":"On Sonarr's side yes. It searches
S01E01; a release S01E01E02 is accepted because its episode numbers only have to CONTAIN the searched one, it
is mapped to both episodes, and one common episode with the request is enough. It then replaces the double
file. A release with only one of the two episodes is rejected: \"Episode file on disk contains more episodes
than this release contains\". Only the searched id gets a new lastSearchTime, the second episode keeps its old
one. Whether the indexer returns double-episode releases for ep=1 depends on the indexer
(open).","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/DecisionEngine/Specifications/Search/SingleEpisodeSearchMatchSpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/Search/EpisodeRequestedSpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/SameEpisodesGrabSpecification.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/SameEpisodesSpecification.cs;
src/NzbDrone.Core/Parser/ParsingService.cs GetStandardEpisodes","evidence":"if
(!remoteEpisode.ParsedEpisodeInfo.EpisodeNumbers.Contains(singleEpisodeSpec.EpisodeNumber))"},{"question":"11.
File with two episodes: what a search with both ids does","answer":"Two separate searches one after the other,
each with its own requests, decisions and grabs; nothing recognises that both ids are one file. The final
message only has the number of the second search; an exception in the first prevents the second; both episodes
get a lastSearchTime. Risk of taking the same release twice: the second search is compared with Sonarr's
queue, which is refreshed at the earliest 5 seconds after a grab, and the history check is skipped in
searches. If the second search is judged before that refresh, the same release can be grabbed again (concluded
from the code, not tested).","app":"sonarr","oldest":"same
(v4.0.10.2544)","newest":"v4.0.20.3014","source":"src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs
Execute(EpisodeSearchCommand); src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs;
src/NzbDrone.Core/Queue/QueueService.cs;
src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs","evidence":"_refreshDebounce = new
Debouncer(QueueRefresh, TimeSpan.FromSeconds(5));"}],"open":["Everything was read from the source, nothing was
run and no Sonarr was contacted. Tags read: v4.0.10.2544 (first 4.0.10 build) and v4.0.20.3014 (newest v4.0.*
tag, exists). The main branch has the same six core files as v4.0.20.3014.","The exact JSON body of the 404
answer (and of the framework's own 400 answers) comes from ASP.NET, not from Sonarr's source: rely on the
status code only.","Whether an indexer returns S01E01E02 releases for a request with ep=1 depends on the
indexer.","The possible double grab when both ids of a double-episode file are sent is concluded from the code
(5 second delay of the queue refresh), not tested.","Sending a \"body\" field in the POST (for example by
posting a received command back): the reading side of the JSON converter seems to call itself endlessly; not
tested, so never send that field.","The requests of indexer types other than Newznab/Torznab were not
read.","lastSearchTime in Sonarr v3 and in tags with build numbers 5xxx (for example v4.0.0.5745, no
EpisodeResource.cs at that path) was not checked; not relevant for 4.0.10 and newer.","Radarr's MoviesSearch
is not part of this topic and was not read here."],"surprises":["\"completed\" + \"successful\" + \"0 reports
downloaded\" is also the result when no indexer was active, when every indexer failed, when all releases were
rejected and when the download client was unavailable. A changed lastSearchTime only proves that at least one
indexer was active, not that one answered.","message and result exist only in memory (at least 5 minutes after
the end). Poll until the end and store them; read later, the same command shows status completed, result
unknown and no message.","With several episodeIds the final message has only the number of the last id, and
one bad id stops the rest. Send one id per command.","201 is also returned for ids that do not exist and for
an equal command that was already queued or running (then with the old id and the old queued
time).","EpisodeSearch ignores monitored completely, for the episode and for the series. The tool must check
both itself, plus the season if it wants to respect it (SeasonSearch does not look at the season
flag).","SeasonSearch of a standard season asks the indexers even if nothing in it is monitored or wanted, and
sets lastSearchTime for all episodes of the season.","SeasonSearch is not a \"missing only\" search: existing
files do not reduce the searches, and one file that meets the cutoff, one unmonitored or one not yet aired
episode is enough to reject every season pack.","SeasonSearch of an anime season sends one extra search per
monitored aired episode, with at least 2 seconds between requests to the same indexer: many requests, minutes
of runtime, so use generous time limits and count it as many searches against indexer limits.","A missing or
misspelled seasonNumber becomes 0 = specials, without an error. A missing episodeIds fails, an empty list
\"succeeds\" without a message.","API commands count as started by the user (trigger manual): delay profiles
are skipped. This cannot be changed from outside.","0 in the message does not mean that nothing will come:
releases parked because the download client was unavailable or because of the minimum age (Usenet) can be
grabbed by a later RSS sync. Look at the queue as well.","If no indexer is active, lastSearchTime does not
change: a tool that always takes the item with the oldest lastSearchTime would pick the same item for ever.
Keep an own record of what was sent.","Interactive searches by the user in Sonarr also change
lastSearchTime.","For a double-episode file only the searched id gets a new lastSearchTime; the second id
would look as if it was never searched.","The text has no singular: \"1 reports downloaded.\" A pattern must
accept a number followed by \"reports downloaded.\"","\"failed\" comes with result \"unknown\", not
\"unsuccessful\"; decide by status first, then result.","Times have whole seconds only (fractions are cut
off): allow tolerance when comparing queued or lastSearchTime with the own send time.","Only 3 threads for
everything, and RSS sync, housekeeping and cleanup have a lower priority than API commands: many queued
searches hold these back. Send one search at a time and wait for its end.","DELETE /api/v3/command/{id} only
works for a queued command (409 otherwise) and removes it only from memory: its database row stays queued and
the search is run after the next restart of Sonarr.","The standard User-Agent header is not recorded (the code
reads a header named \"UserAgent\").","When Sonarr is ended, a running search is cut off and shows as
\"orphaned\" after the start; it is not repeated. While starting, the API answers 503.","Coming version
(branch develop, not released, read as an outlook): an anime season in which all episodes have aired or air
within 24 hours gets only the season search and no longer one search per episode; a season without episodes
returns early with 0, before the series is loaded, so an unknown seriesId would no longer fail there.
CommandController and CommandQueueManager are unchanged there."]}

Read the source yourself, independently, and try to refute each entry. Look at the actual code of the named
files in both versions, not at the quotes in the report. Give one verdict for each entry, use its question
text as the name, and correct whatever is wrong or incomplete. Pay particular attention to exact format
strings, field names, values, and to differences between the two versions. Then list what is important and
missing. Also settle the points under "open" if the source allows it.
```
