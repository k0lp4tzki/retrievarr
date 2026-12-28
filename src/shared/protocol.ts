/**
 * The complete list of what the web process may ask the worker. There is no command that returns an
 * API key, none that takes a path for Radarr or Sonarr, and none that names what to search: searching
 * can only be switched on and off. An address is accepted only to create or change a connection,
 * within the limits of address.ts. Both sides check input and output against these definitions.
 */
import {
  bool,
  clip,
  first,
  int,
  list,
  matching,
  nullable,
  oneOf,
  optional,
  pick,
  strict,
  text,
  type Check,
  type Infer,
} from './schema.ts';

export const VERSION = '0.4.0';

/**
 * Page and worker are updated one after the other. Every request names the version of the page here, and the
 * worker carries out a command only if it is its own, because the same name could mean something else.
 */
export const VERSION_HEADER = 'X-Retrievarr-Version';
/** The answer to a page of another version. */
export const OTHER_VERSION = 426;
/** The emergency stop always works. That is why its request and its answer must stay as they are for good. */
export const FOR_EVERY_VERSION: Command = 'search.stop';

export const KINDS = ['radarr', 'sonarr'] as const;
export type Kind = (typeof KINDS)[number];

/** Why something needs a search, in order of importance. */
export const REASONS = ['violates', 'missing', 'quality', 'score'] as const;
export type Reason = (typeof REASONS)[number];

export const SCAN_ERRORS = [
  'unreachable',
  'timeout',
  'key_rejected',
  'key_unreadable',
  'unexpected_answer',
  'wrong_app',
  'too_old',
  'too_large',
  'blocked_address',
] as const;
export type ScanError = (typeof SCAN_ERRORS)[number];

/** Why no search is started at the moment, although one is due. */
export const PAUSES = [
  'own_error',
  'files_lost',
  'not_checked',
  'no_answer',
  'refused',
  'busy',
  'queue_full',
  'no_indexer',
  'no_client',
  'no_folder',
  'no_space',
] as const;
export type PauseCode = (typeof PAUSES)[number];

/** How a search ended. "unknown" means that the app may or may not have carried it out. */
export const OUTCOMES = ['running', 'done', 'no_indexer', 'refused', 'failed', 'unknown'] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Answers to a request that was understood but not carried out. */
export const REFUSALS = [
  'bad_address',
  'no_contact',
  'too_many_failures',
  'key_required',
  'key_misplaced',
  'already_connected',
  'same_key',
  'too_many_connections',
  'not_found',
  'changed_meanwhile',
  'not_checked',
  'no_recycle_bin',
  'more_lost',
  'not_stored',
] as const;
export type Refusal = (typeof REFUSALS)[number];

export class Refused extends Error {
  constructor(readonly code: Refusal) {
    super(code);
    this.name = 'Refused';
  }
}

export const PAGE_SIZE = 50;

/** No setting can exceed these limits, so that a typo cannot overload the indexers. */
export const LIMITS = {
  perHour: { min: 1, max: 20 },
  perDay: { min: 1, max: 200 },
  /** Downloads in the queue of the app, see countDownloads. From this number on, nothing is searched. */
  maxQueue: { min: 1, max: 1000 },
  /** GB that have to stay free. 0 switches this off. */
  minFree: { min: 0, max: 10_000 },
  freshDays: { min: 0, max: 90 },
  seasonFrom: { min: 2, max: 50 },
  weight: { min: 0, max: 10 },
} as const;
const within = ({ min, max }: { min: number; max: number }) => int(min, max);
const weight = within(LIMITS.weight);
export const settings = strict({
  perHour: within(LIMITS.perHour),
  perDay: within(LIMITS.perDay),
  maxQueue: within(LIMITS.maxQueue),
  minFree: within(LIMITS.minFree),
  freshDays: within(LIMITS.freshDays),
  seasonFrom: within(LIMITS.seasonFrom),
  weights: strict({ violates: weight, missing: weight, quality: weight, score: weight }),
});
export type Settings = Infer<typeof settings>;

export const DEFAULT_SETTINGS: Settings = {
  perHour: 5,
  perDay: 50,
  maxQueue: 20,
  minFree: 50,
  freshDays: 14,
  seasonFrom: 4,
  weights: { violates: 4, missing: 3, quality: 2, score: 1 },
};

const connectionId = matching(/^[a-z0-9-]{1,40}$/);
const connectionName = matching(/^[^\p{C}]{1,40}$/u);
const apiKey = matching(/^[A-Za-z0-9_-]{16,128}$/);
const address = text(200, 1);
const page = int(1, 100_000);

const count = int(0, 1e9);
/** The same for as long as a list stays the same. Pages with different marks do not belong together. */
const mark = text(20);
const time = int(-8.64e15, 8.64e15);
/** Radarr and Sonarr store scores in 32 bits, and some people really use the largest one as target. */
export const score = int(-(2 ** 31), 2 ** 31 - 1);
const title = text(400);
const reason = oneOf(REASONS);
const reasonCounts = pick({ violates: count, missing: count, quality: count, score: count });

/** The same checks as for the input. If one were stricter here, an accepted name could break every page. */
const connection = pick({ id: connectionId, name: connectionName, kind: oneOf(KINDS), url: address });

const scan = pick({
  state: oneOf(['waiting', 'running', 'done', 'failed']),
  error: nullable(oneOf(SCAN_ERRORS)),
  /** Time of the last complete check. Older results stay visible when a new check fails. */
  checkedAt: nullable(time),
});

/** One search, as it appears in lists. */
const what = {
  scope: oneOf(['movie', 'episode', 'season']),
  title,
  season: nullable(count),
  episodes: first(2000, count),
  reason,
} as const;

const pause = pick({ code: oneOf(PAUSES), error: nullable(oneOf(SCAN_ERRORS)), found: nullable(count), limit: nullable(count) });

const search = pick({
  /** Switched on by the user. The emergency stop does not change this. */
  active: bool,
  state: oneOf(['off', 'waiting', 'searching', 'paused', 'idle']),
  /** What is being searched at the moment. */
  now: nullable(pick(what)),
  /** From when on the next search may start. Null if at once, or not known. */
  next: nullable(time),
  pause: nullable(pause),
  /** Why some items are left out, although the search goes on with others. */
  skipped: nullable(pause),
  /** So many files have vanished at once that nothing is searched until someone has had a look. */
  lost: count,
  /** Counted against the limits: the last 60 minutes and the last 24 hours. */
  used: pick({ hour: count, day: count }),
  /** When the last search started. */
  last: nullable(time),
});

/** What was searched on each day, and what is planned as things stand now. Null as long as there is no plan. */
const calendar = pick({
  days: first(40, pick({ searches: count, grabbed: count, planned: count })),
  /** Planned as well, but not before the last of these days. */
  later: count,
});

const range = pick({ min: count, max: count });
const saved = pick({ id: connectionId });
const named = pick({ name: connectionName });
const changed = pick({ changed: bool });
const nothing = pick({});

export const COMMANDS = {
  overview: {
    /** Where the days begin that the page wants to see. Only the browser knows its time zone. */
    input: strict({ days: optional(list(time, 41)) }),
    output: pick({
      /** After an update, a page that is still open belongs to the version before. */
      version: text(20),
      /** What the clock of the server says. All dates come from there, and the device may have another opinion. */
      now: time,
      /** The emergency stop. It applies to all apps and stays until someone lifts it. */
      stopped: bool,
      /** False if it could not be written to the disk. Then it would be gone after a restart. */
      stopStored: bool,
      perHour: count,
      perDay: count,
      connections: first(
        50,
        pick({
          connection,
          scan,
          search,
          appVersion: nullable(text(40)),
          recycleBin: nullable(bool),
          totals: nullable(
            pick({ monitored: count, settled: count, locked: count, upcoming: count, reasons: reasonCounts, fresh: count }),
          ),
          plan: nullable(
            pick({
              due: count,
              loading: count,
              waiting: count,
              days: count,
              nextDue: nullable(time),
              /** When something is due again, if nothing is now. The first of those that wait does not say it, because new releases join in later. */
              dueAgain: nullable(time),
            }),
          ),
          calendar: nullable(calendar),
          hints: count,
        }),
      ),
    }),
  },
  findings: {
    input: strict({ connection: connectionId, reason: optional(reason), search: optional(text(100)), page }),
    output: pick({
      mark,
      total: count,
      pageSize: count,
      rows: list(
        pick({
          title,
          season: nullable(count),
          episode: nullable(count),
          episodeTitle: nullable(title),
          reason,
          quality: nullable(text(60)),
          score: nullable(score),
          lastSearch: nullable(time),
          /** From when on it may be searched again. Null if at once, or if its reason is switched off. */
          due: nullable(time),
          loading: bool,
          released: nullable(time),
          fresh: bool,
        }),
        PAGE_SIZE,
      ),
    }),
  },
  plan: {
    input: strict({ connection: connectionId, page }),
    output: pick({
      mark,
      total: count,
      pageSize: count,
      /** So many of them may run now. The others are being loaded, or were searched not long ago. */
      due: count,
      perDay: count,
      days: count,
      rows: list(
        pick({
          ...what,
          /** Null for those that wait. */
          position: nullable(count),
          day: nullable(count),
          /** From when on it may run. */
          due: nullable(time),
          loading: bool,
          counts: reasonCounts,
          quality: nullable(text(60)),
          cutoff: nullable(text(60)),
          score: nullable(score),
          minScore: score,
          targetScore: score,
          lastSearch: nullable(time),
        }),
        PAGE_SIZE,
      ),
    }),
  },
  history: {
    /** With "grabbed", only searches after which the app has loaded something. */
    input: strict({ connection: connectionId, grabbed: optional(bool), page }),
    output: pick({
      mark,
      total: count,
      pageSize: count,
      rows: list(
        pick({ ...what, at: time, outcome: oneOf(OUTCOMES), /** Releases that the app has sent to its client. */ grabbed: nullable(count) }),
        PAGE_SIZE,
      ),
    }),
  },
  hints: {
    input: strict({}),
    output: pick({
      hints: first(
        400,
        pick({
          connection: connectionId,
          code: oneOf(['upgrades_off', 'quality_not_allowed', 'propers_first', 'language_mismatch', 'analysis_off', 'no_recycle_bin']),
          count,
          unchecked: count,
          profiles: first(200, text(100)),
          examples: first(
            200,
            pick({
              title,
              season: nullable(count),
              episode: nullable(count),
              unheard: first(100, text(60)),
              audio: clip(500),
            }),
          ),
        }),
      ),
    }),
  },
  'connections.list': { input: strict({}), output: pick({ connections: first(50, connection) }) },
  'connections.create': {
    input: strict({ name: connectionName, kind: oneOf(KINDS), url: address, key: apiKey }),
    output: saved,
  },
  'connections.update': {
    input: strict({ id: connectionId, name: connectionName, url: address, key: optional(apiKey) }),
    /** Behind another address, nothing is searched until someone switches it on again. */
    output: pick({ id: connectionId, switchedOff: bool }),
  },
  'connections.delete': { input: strict({ id: connectionId }), output: named },
  'scan.start': { input: strict({}), output: nothing },
  /** Without a recycle bin in the app, every upgrade destroys the old file. That has to be confirmed. */
  'search.on': { input: strict({ connection: connectionId, withoutRecycleBin: bool }), output: named },
  'search.off': { input: strict({ connection: connectionId }), output: named },
  /** The waiting times get shorter again, but never shorter than after the first search. */
  'waits.reset': { input: strict({ connection: connectionId }), output: named },
  /** Many files have vanished at once, and someone says that this is right. For as many as they were shown. */
  'files.accept': { input: strict({ connection: connectionId, lost: int(1, Number.MAX_SAFE_INTEGER) }), output: named },
  'search.stop': { input: strict({}), output: changed },
  'search.resume': { input: strict({}), output: changed },
  'settings.get': {
    input: strict({}),
    output: pick({
      settings,
      defaults: settings,
      limits: pick({
        perHour: range,
        perDay: range,
        maxQueue: range,
        minFree: range,
        freshDays: range,
        seasonFrom: range,
        weight: range,
      }),
    }),
  },
  'settings.set': { input: settings, output: changed },
} as const satisfies Record<string, { input: Check<unknown>; output: Check<unknown> }>;

export type Command = keyof typeof COMMANDS;
export type InputOf<C extends Command> = Infer<(typeof COMMANDS)[C]['input']>;
export type OutputOf<C extends Command> = Infer<(typeof COMMANDS)[C]['output']>;

export type ConnectionView = Infer<typeof connection>;
export type ScanView = Infer<typeof scan>;
export type SearchView = Infer<typeof search>;
export type Pause = Infer<typeof pause>;
