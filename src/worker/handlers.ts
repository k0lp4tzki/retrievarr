/** What happens for each command of the web process. */
import {
  DEFAULT_SETTINGS,
  LIMITS,
  PAGE_SIZE,
  Refused,
  VERSION,
  type Command,
  type ConnectionView,
  type InputOf,
  type OutputOf,
} from '../shared/protocol.ts';
import type { Log } from '../shared/log.ts';
import type { Connections } from './connections.ts';
import { findHints } from './hints.ts';
import { isLocked } from './library.ts';
import { buildCalendar, compare, countReasons, dailyBudget, datesOf, isFresh } from './plan.ts';
import type { Scanner } from './scanner.ts';
import type { Searcher } from './searcher.ts';
import type { WorkerStore } from './store.ts';

export type Handlers = {
  [C in Command]: (input: InputOf<C>) => OutputOf<C> | Promise<OutputOf<C>>;
};

interface Parts {
  readonly store: WorkerStore;
  readonly connections: Connections;
  readonly scanner: Pick<Scanner, 'library' | 'view' | 'scan' | 'scanAll' | 'forget'>;
  readonly searcher: Omit<Searcher, 'start' | 'stop' | 'step'>;
  readonly log: Log;
}

export function createHandlers({ store, connections, scanner, searcher, log }: Parts): Handlers {
  /** One library that cannot be evaluated must not break the pages: then nobody could remove it any more. */
  const evaluate = <T>(connection: string, work: () => T, otherwise: T): T => {
    try {
      return work();
    } catch (error) {
      log('evaluation_crashed', { connection, error: String(error) });
      return otherwise;
    }
  };

  const known = (id: string): ConnectionView => {
    const found = connections.list().find((c) => c.id === id);
    if (!found) throw new Refused('not_found');
    return found;
  };

  type Summary = OutputOf<'overview'>['connections'][number];
  const unknown = { appVersion: null, recycleBin: null, totals: null, plan: null, calendar: null, hints: 0 };
  /** Also when nothing else about an app can be worked out, the page has to show whether it is searched. */
  const base = (connection: ConnectionView) => ({ connection, search: searcher.view(connection.id), ...unknown });

  const summary = (connection: ConnectionView, starts: readonly number[]): Summary => {
    const library = scanner.library(connection.id);
    const scan = scanner.view(connection.id);
    if (!library) return { ...base(connection), scan };
    const { entries } = library;
    const { freshDays } = store.settings();
    const open = entries.filter((entry) => entry.reason);
    const upcoming = entries.filter((entry) => !entry.file && !entry.available).length;
    const locked = entries.filter(isLocked).length;
    const plan = searcher.plan(connection.id);
    const { due, loading, waiting } = plan;
    const [begin] = starts;
    return {
      ...base(connection),
      scan,
      appVersion: library.version,
      recycleBin: library.recycleBin,
      totals: {
        monitored: entries.length,
        settled: entries.length - open.length - upcoming - locked,
        locked,
        upcoming,
        reasons: countReasons(entries),
        fresh: open.filter((entry) => isFresh(entry, freshDays, Date.now())).length,
      },
      plan: {
        due: due.length,
        loading: loading.length,
        waiting: waiting.length,
        days: Math.ceil(due.length / dailyBudget(store.settings())),
        nextDue: waiting[0]?.due ?? null,
        dueAgain: due.length > 0 ? null : searcher.dueAgain(connection.id, plan),
      },
      calendar: begin === undefined ? null : buildCalendar(starts, store.broughtSince(connection.id, begin), store.searchTimes(connection.id, Date.now()), plan, store.settings(), Date.now()),
      hints: evaluate(connection.id, () => findHints(connection.id, library).length, 0),
    };
  };

  return {
    overview: ({ days = [] }) => ({
      version: VERSION,
      now: Date.now(),
      stopped: searcher.isStopped(),
      stopStored: searcher.isStopStored(),
      perHour: store.settings().perHour,
      perDay: store.settings().perDay,
      connections: connections.list().map((connection) => {
        const failed = { state: 'failed', error: 'unexpected_answer', checkedAt: null } as const;
        return evaluate<Summary>(connection.id, () => summary(connection, days), { ...base(connection), scan: failed });
      }),
    }),

    findings: ({ connection, reason, search, page }) => {
      const { freshDays, weights } = store.settings();
      const needle = search?.trim().toLowerCase() ?? '';
      const library = scanner.library(known(connection).id);
      const memory = searcher.memory(connection);
      const found = (library?.entries ?? []).flatMap((entry) => {
        if (!entry.reason || (reason && entry.reason !== reason)) return [];
        if (needle && !`${entry.title} ${entry.episodeTitle ?? ''}`.toLowerCase().includes(needle)) return [];
        return { entry, reason: entry.reason, name: nameToSort(entry.title) };
      });
      found.sort(
        (a, b) =>
          compare(a.name, b.name) ||
          compare(a.entry.title, b.entry.title) ||
          (a.entry.season ?? 0) - (b.entry.season ?? 0) ||
          (a.entry.episode ?? 0) - (b.entry.episode ?? 0),
      );
      const rows = pageOf(found, page).map(({ entry, reason }) => ({
        title: entry.title,
        season: entry.season,
        episode: entry.episode,
        episodeTitle: entry.episodeTitle,
        reason,
        quality: entry.file?.quality ?? null,
        score: entry.file?.score ?? null,
        lastSearch: entry.lastSearch,
        due: weights[reason] > 0 ? datesOf(entry, memory, Date.now()).due : null,
        loading: library?.loading.has(entry.id) ?? false,
        released: entry.released,
        fresh: isFresh(entry, freshDays, Date.now()),
      }));
      return { mark: markOf(found, ({ entry }) => entry.id), total: found.length, pageSize: PAGE_SIZE, rows };
    },

    plan: ({ connection, page }) => {
      const plan = searcher.plan(known(connection).id);
      const perDay = dailyBudget(store.settings());
      const due = plan.due.length;
      const all = [...plan.due, ...plan.loading, ...plan.waiting];
      const rows = pageOf(all, page).map((search, index) => {
        const place = (page - 1) * PAGE_SIZE + index + 1;
        const position = place <= due ? place : null;
        return { ...search, episodes: [...search.episodes], position, day: position && Math.ceil(position / perDay) };
      });
      // It can change without a check: something stops being too new, and joins a season that is planned already.
      const mark = markOf(all, ({ title, season, episodes }) => [title, season, episodes], perDay + due);
      return { mark, total: all.length, pageSize: PAGE_SIZE, due, perDay, days: Math.ceil(due / perDay), rows };
    },

    history: ({ connection, grabbed: onlyGrabbed = false, page }) => {
      const { id } = known(connection);
      const { total, newest } = store.searchCount(id, onlyGrabbed);
      const some = store.searches(id, { onlyGrabbed, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE });
      const rows = some.map((search) => ({ ...search, episodes: [...search.episodes] }));
      return { mark: `${total}-${newest}`, total, pageSize: PAGE_SIZE, rows };
    },

    hints: () => ({
      hints: connections.list().flatMap(({ id }) => {
        const library = scanner.library(id);
        return library ? evaluate(id, () => findHints(id, library), []) : [];
      }),
    }),

    'connections.list': () => ({ connections: connections.list() }),

    'connections.create': async (input) => {
      const saved = await connections.create(input);
      log('connection_created', { connection: saved.id });
      void scanner.scan(saved.id);
      return saved;
    },

    'connections.update': async (input) => {
      const wasActive = store.isActive(input.id);
      const saved = await connections.update(input);
      const switchedOff = wasActive && !store.isActive(saved.id);
      log('connection_changed', { connection: saved.id, switchedOff });
      // A new address always comes with a new key. Without one, only the name has changed.
      if (input.key) {
        searcher.forget(saved.id);
        scanner.forget(saved.id);
        void scanner.scan(saved.id);
      }
      return { ...saved, switchedOff };
    },

    'connections.delete': ({ id }) => {
      const removed = connections.remove(id);
      log('connection_deleted', { connection: id });
      searcher.forget(id);
      scanner.forget(id);
      return removed;
    },

    'scan.start': () => {
      scanner.scanAll();
      searcher.wake();
      return {};
    },

    'search.on': ({ connection, withoutRecycleBin }) => {
      const { id, name } = known(connection);
      const library = scanner.library(id);
      // Whoever switches this on should have seen first what will be searched.
      if (!library) throw new Refused('not_checked');
      if (!library.recycleBin && !withoutRecycleBin) throw new Refused('no_recycle_bin');
      store.setActive(id, true);
      log('search_on', { connection: id });
      searcher.wake();
      return { name };
    },

    'search.off': ({ connection }) => {
      const { id, name } = known(connection);
      store.setActive(id, false);
      log('search_off', { connection: id });
      return { name };
    },

    'waits.reset': ({ connection }) => {
      const { id, name } = known(connection);
      store.resetAttempts(id);
      log('waits_reset', { connection: id });
      searcher.wake();
      return { name };
    },

    'files.accept': ({ connection, lost }) => {
      const { id, name } = known(connection);
      const answer = searcher.acceptLoss(id, lost);
      if (answer !== 'accepted') throw new Refused(answer);
      log('files_accepted', { connection: id });
      return { name };
    },

    'search.stop': () => {
      const changed = searcher.emergencyStop();
      log('search_stopped', { changed, stored: searcher.isStopStored() });
      return { changed };
    },

    'search.resume': () => {
      const changed = searcher.resume();
      log('search_resumed', { changed });
      return { changed };
    },

    'settings.get': () => ({ settings: store.settings(), defaults: DEFAULT_SETTINGS, limits: LIMITS }),

    'settings.set': (settings) => {
      const changed = !Bun.deepEquals(settings, store.settings());
      if (changed) {
        store.saveSettings(settings);
        searcher.wake();
      }
      return { changed };
    },
  };
}

/**
 * Accents and capitals do not count, as in a dictionary. Worked out once per title and from its beginning
 * only. Not NFKD, which turns some characters into eighteen.
 */
export const nameToSort = (title: string): string => title.slice(0, 60).normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();

/** The same for as long as a list has the same rows in the same order. Only then do its pages fit together. */
const markOf = <T>(rows: readonly T[], name: (row: T) => unknown, start = 0): string =>
  rows.reduce<number | bigint>((mark, row) => Bun.hash(String(name(row)), mark), start).toString(36);

function pageOf<T>(rows: readonly T[], page: number): T[] {
  return rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
}
