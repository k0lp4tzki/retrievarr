/**
 * What the worker keeps on disk: connections with sealed keys, the settings, and what it has searched.
 * Of the library, that is only the titles of these searches.
 */
import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { DEFAULT_SETTINGS, settings, type Kind, type Outcome, type Reason, type Settings } from '../shared/protocol.ts';
import { privateDir, privateFile } from '../shared/guard.ts';
import { nextSlot, NO_CREDIT, SHORTEST_WAIT, startOf, type Attempt, type Attempts, type Brought, type Credit, type Search } from './plan.ts';

export interface StoredConnection {
  id: string;
  name: string;
  kind: Kind;
  url: string;
  sealedKey: string;
}

/** A search that was handed over to an app, or was about to be. */
export interface StoredSearch {
  readonly id: number;
  readonly at: number;
  readonly scope: Search['scope'];
  /** The movie, or the first episode. */
  readonly item: number;
  readonly series: number | null;
  readonly title: string;
  readonly season: number | null;
  readonly episodes: readonly number[];
  readonly reason: Reason;
  /** The number of the search in the app. Null until the app has answered. */
  readonly command: number | null;
  readonly outcome: Outcome;
  readonly grabbed: number | null;
}

type SearchRow = Omit<StoredSearch, 'episodes'> & { episodes: string };
const opened = (row: SearchRow): StoredSearch => ({ ...row, episodes: JSON.parse(row.episodes) as number[] });

interface NewSearch {
  readonly search: Search;
  readonly attempts: readonly (Attempt & { item: number })[];
  /** Whose turn it is afterwards. */
  readonly credit: Credit;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** For each connection. Many times what the highest limit allows in a day, because the limits are counted from these. */
const KEEP_SEARCHES = 10_000;
/**
 * What is remembered about single items, for each connection: the newest ones, as many as items are read at
 * most. Not up to an age: a clock that is wrong for an hour would make the program forget what it has done.
 */
const KEEP_ITEMS = 200_000;
/** Enough for any real season. Only a hostile app names more. */
const MAX_EPISODES = 200;

/** What says nothing about another app. The limits are not among it. */
const FORGET = ['lanes', 'attempts', 'queued', 'files'].map((table) => `DELETE FROM ${table} WHERE connection = ?`);
/** An app that names other items with every check must not fill the disk. */
const [TRIM_ATTEMPTS, TRIM_QUEUED] = ['attempts', 'queued'].map(
  (table) => `DELETE FROM ${table} WHERE connection = $connection
    AND item IN (SELECT item FROM ${table} WHERE connection = $connection ORDER BY at DESC LIMIT -1 OFFSET $keep)`,
) as [string, string];
const NOTICE = ['searches', 'spent', 'attempts'].flatMap((table) => [
  `UPDATE ${table} SET met = $now WHERE at > $soon AND IFNULL(met, $soon + 1) > $soon`,
  // Its date is right again. If the clock is set back once more, that has to be noticed anew.
  `UPDATE ${table} SET met = NULL WHERE met IS NOT NULL AND at <= $soon`,
]);

/** Searches nothing at all. */
const NOTHING: Settings = { ...DEFAULT_SETTINGS, weights: { violates: 0, missing: 0, quality: 0, score: 0 } };

export class WorkerStore {
  readonly #db: Database;

  constructor(dir: string) {
    privateDir(dir);
    const file = join(dir, 'worker.db');
    this.#db = new Database(file, { create: true, strict: true });
    privateFile(file);
    // First of all: otherwise anything that reads the file for a moment makes the next change fail.
    this.#db.run('PRAGMA busy_timeout = 3000');
    // Not WAL: its side file would keep what was deleted until the program ends.
    this.#db.run('PRAGMA journal_mode = DELETE');
    this.#db.run('PRAGMA secure_delete = ON');
    // Not even for a moment in another file.
    this.#db.run('PRAGMA temp_store = MEMORY');
    // With a connection, everything about it goes, and nothing can be noted for one that is gone.
    this.#db.run('PRAGMA foreign_keys = ON');
    this.#db.run(`CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('radarr', 'sonarr')),
      url TEXT NOT NULL,
      sealedKey TEXT NOT NULL
    ) STRICT`);
    this.#db.run(`CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      json TEXT NOT NULL
    ) STRICT`);
    this.#db.run(`CREATE TABLE IF NOT EXISTS emergencyStop (
      id INTEGER PRIMARY KEY CHECK (id = 1)
    ) STRICT`);
    this.#db.run(`CREATE TABLE IF NOT EXISTS lanes (
      connection TEXT PRIMARY KEY REFERENCES connections (id) ON DELETE CASCADE,
      active INTEGER NOT NULL DEFAULT 0,
      credit TEXT
    ) STRICT`);
    // "met" is when a date was found to lie in the future. See noticeFuture.
    this.#db.run(`CREATE TABLE IF NOT EXISTS searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      connection TEXT NOT NULL REFERENCES connections (id) ON DELETE CASCADE,
      at INTEGER NOT NULL,
      met INTEGER,
      scope TEXT NOT NULL,
      item INTEGER NOT NULL,
      series INTEGER,
      title TEXT NOT NULL,
      season INTEGER,
      episodes TEXT NOT NULL,
      reason TEXT NOT NULL,
      command INTEGER,
      outcome TEXT NOT NULL DEFAULT 'running',
      grabbed INTEGER
    ) STRICT`);
    this.#db.run('CREATE INDEX IF NOT EXISTS searchesOf ON searches (connection, id)');
    this.#db.run('CREATE INDEX IF NOT EXISTS searchesAt ON searches (at)');
    // Searches of deleted connections, without a word about what was searched.
    this.#db.run('CREATE TABLE IF NOT EXISTS spent (kind TEXT NOT NULL, at INTEGER NOT NULL, met INTEGER) STRICT');
    this.#db.run(`CREATE TABLE IF NOT EXISTS attempts (
      connection TEXT NOT NULL REFERENCES connections (id) ON DELETE CASCADE,
      item INTEGER NOT NULL,
      at INTEGER NOT NULL,
      met INTEGER,
      count INTEGER NOT NULL,
      cause TEXT NOT NULL,
      PRIMARY KEY (connection, item)
    ) STRICT`);
    // When an item was last seen in the queue of the app.
    this.#db.run(`CREATE TABLE IF NOT EXISTS queued (
      connection TEXT NOT NULL REFERENCES connections (id) ON DELETE CASCADE,
      item INTEGER NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (connection, item)
    ) STRICT`);
    // The numbers of all items that had a file, those whose file has vanished lately, each with the time when
    // that was first seen, and how many have vanished at once.
    this.#db.run(`CREATE TABLE IF NOT EXISTS files (
      connection TEXT PRIMARY KEY REFERENCES connections (id) ON DELETE CASCADE,
      items TEXT NOT NULL,
      vanished TEXT NOT NULL DEFAULT '[]',
      lost INTEGER NOT NULL DEFAULT 0
    ) STRICT`);
  }

  connections(): StoredConnection[] {
    return this.#db
      .query<StoredConnection, []>('SELECT id, name, kind, url, sealedKey FROM connections ORDER BY kind, name, id')
      .all();
  }

  add(connection: StoredConnection): void {
    this.#db
      .query('INSERT INTO connections (id, name, kind, url, sealedKey) VALUES ($id, $name, $kind, $url, $sealedKey)')
      .run({ ...connection });
  }

  /**
   * False if the connection was deleted or got another key since it was read. A sealed key is never the
   * same twice. Behind another address, there may be another app: nothing is searched there until
   * someone switches it on, and what is known about the old one does not count. The limits still do.
   */
  replace(before: StoredConnection, { name, url, sealedKey }: Omit<StoredConnection, 'id' | 'kind'>): boolean {
    return this.#db.transaction(() => {
      const { changes } = this.#db
        .query('UPDATE connections SET name = $name, url = $url, sealedKey = $sealedKey WHERE id = $id AND sealedKey = $before')
        .run({ name, url, sealedKey, id: before.id, before: before.sealedKey });
      if (changes > 0 && url !== before.url) {
        for (const sql of FORGET) this.#db.query(sql).run(before.id);
        this.#db.query(`UPDATE searches SET outcome = 'unknown' WHERE connection = ? AND outcome = 'running'`).run(before.id);
      }
      return changes > 0;
    })();
  }

  /** Whoever deletes a connection and adds it again must not get a second budget by that. */
  remove(id: string, now: number): void {
    this.#db.transaction(() => {
      this.#db.query('DELETE FROM spent WHERE at < ?').run(now - DAY);
      this.#db
        .query(
          `INSERT INTO spent (kind, at, met) SELECT kind, at, met FROM searches
           JOIN connections ON connections.id = connection WHERE connection = ? AND at >= ?`,
        )
        .run(id, now - DAY);
      this.#db.query('DELETE FROM connections WHERE id = ?').run(id);
    })();
    try {
      // Rows move while a table grows, and an old copy of one can stay behind. This writes the file anew.
      this.#db.run('VACUUM');
    } catch {
      // It needs space on the disk. Without it, the connection is deleted all the same.
    }
  }

  settings(): Settings {
    const row = this.#db.query<{ json: string }, []>('SELECT json FROM settings WHERE id = 1').get();
    if (!row) return DEFAULT_SETTINGS;
    try {
      // Version 0.1 did not have these two yet. If anything else is missing, something is wrong.
      const { maxQueue, minFree } = DEFAULT_SETTINGS;
      return settings({ maxQueue, minFree, ...JSON.parse(row.json) }, 'settings');
    } catch {
      // Changed by hand, or by a newer version. Nobody knows what was meant, so nothing is searched until
      // someone saves them again. An error would break the page on which that can be done.
      return NOTHING;
    }
  }

  saveSettings(value: Settings): void {
    this.#db
      .query('INSERT INTO settings (id, json) VALUES (1, $json) ON CONFLICT (id) DO UPDATE SET json = $json')
      .run({ json: JSON.stringify(value) });
  }

  isStopped(): boolean {
    return this.#db.query('SELECT 1 FROM emergencyStop').get() !== null;
  }

  /** False if it was like that already. */
  setStopped(stopped: boolean): boolean {
    const sql = stopped ? 'INSERT INTO emergencyStop (id) VALUES (1) ON CONFLICT DO NOTHING' : 'DELETE FROM emergencyStop';
    return this.#db.query(sql).run().changes > 0;
  }

  /** Whether searches are switched on for this connection. Nobody has done that for a new one. */
  isActive(connection: string): boolean {
    return this.#db.query('SELECT 1 FROM lanes WHERE connection = ? AND active = 1').get(connection) !== null;
  }

  setActive(connection: string, active: boolean): void {
    this.#db
      .query(
        `INSERT INTO lanes (connection, active) VALUES ($connection, $active)
         ON CONFLICT (connection) DO UPDATE SET active = $active`,
      )
      .run({ connection, active: active ? 1 : 0 });
  }

  credit(connection: string): Credit {
    const row = this.#db.query<{ credit: string | null }, [string]>('SELECT credit FROM lanes WHERE connection = ?').get(connection);
    return row?.credit ? (JSON.parse(row.credit) as Credit) : NO_CREDIT;
  }

  attempts(connection: string): Attempts {
    const rows = this.#db
      .query<Attempt & { item: number }, [string]>('SELECT item, at, met, count, cause FROM attempts WHERE connection = ?')
      .all(connection);
    return new Map(rows.map((row) => [row.item, row]));
  }

  /** Someone has asked to start the waiting times anew. The date of the last search stays. */
  resetAttempts(connection: string): void {
    this.#db.query('UPDATE attempts SET count = 0 WHERE connection = ?').run(connection);
  }

  /** Items that stand in the queue of the app right now. */
  sawQueued(connection: string, items: Iterable<number>, now: number): void {
    this.#db.transaction(() => {
      const note = this.#db.query(
        `INSERT INTO queued (connection, item, at) VALUES (?, ?, ?) ON CONFLICT (connection, item) DO UPDATE SET at = excluded.at`,
      );
      for (const item of items) note.run(connection, item, now);
      this.#db.query(TRIM_QUEUED).run({ connection, keep: KEEP_ITEMS });
    })();
  }

  /** When items were last seen in the queue. */
  queued(connection: string): ReadonlyMap<number, number> {
    const rows = this.#db
      .query<{ item: number; at: number }, [string]>('SELECT item, at FROM queued WHERE connection = ?')
      .all(connection);
    return new Map(rows.map(({ item, at }) => [item, at]));
  }

  /** The items that had a file at the last check that was believed. Empty before the first one. */
  files(connection: string): ReadonlySet<number> {
    const row = this.#db.query<{ items: string }, [string]>('SELECT items FROM files WHERE connection = ?').get(connection);
    return new Set(row ? (JSON.parse(row.items) as number[]) : []);
  }

  /** The items whose file has vanished lately, and when that was first seen. */
  vanished(connection: string): ReadonlyMap<number, number> {
    const row = this.#db.query<{ vanished: string }, [string]>('SELECT vanished FROM files WHERE connection = ?').get(connection);
    return new Map(row ? (JSON.parse(row.vanished) as [number, number][]) : []);
  }

  saveFiles(connection: string, items: readonly number[], vanished: ReadonlyMap<number, number> = new Map()): void {
    this.#db
      .query(
        `INSERT INTO files (connection, items, vanished) VALUES ($connection, $items, $vanished)
         ON CONFLICT (connection) DO UPDATE SET items = $items, vanished = $vanished, lost = 0`,
      )
      .run({ connection, items: JSON.stringify(items), vanished: JSON.stringify([...vanished]) });
  }

  /**
   * So many files have vanished at once that someone should have a look before anything is searched.
   * Until then, all of them count as files that should be there. That can take weeks, and an app that names
   * other files with every check must not fill the disk: the first ones are kept.
   */
  setLost(connection: string, vanished: ReadonlyMap<number, number>, items: Iterable<number>): void {
    this.#db
      .query('UPDATE files SET lost = $lost, items = $items, vanished = $vanished WHERE connection = $connection')
      .run({ connection, lost: vanished.size, items: JSON.stringify([...items].slice(0, KEEP_ITEMS)), vanished: JSON.stringify([...vanished]) });
  }

  lost(connection: string): number {
    return this.#db.query<{ lost: number }, [string]>('SELECT lost FROM files WHERE connection = ?').get(connection)?.lost ?? 0;
  }

  /**
   * With a wrong clock, searches can lie in the future. Not to count them would give a new budget after every
   * start with a wrong date. To count them until their date has passed could end all searches for years. So
   * they count from the moment they were noticed. Their own date stays, because the clock may be set right.
   */
  noticeFuture(now: number): void {
    for (const sql of NOTICE) this.#db.query(sql).run({ now, soon: now + HOUR });
  }

  /** When searches were started, to count them against the limits. */
  searchTimes(connection: string, now: number): number[] {
    return this.#db
      .query<{ at: number }, { connection: string; now: number; soon: number; before: number }>(
        `SELECT CASE WHEN at > $soon THEN IFNULL(met, $now) ELSE at END AS at FROM (
           SELECT at, met FROM searches WHERE connection = $connection AND at > $before
           UNION ALL
           SELECT at, met FROM spent WHERE at > $before AND kind = (SELECT kind FROM connections WHERE id = $connection)
         )`,
      )
      .all({ connection, now, soon: now + HOUR, before: now - DAY })
      .map(({ at }) => at);
  }

  /** The search that is not over yet. There is never more than one for a connection. */
  running(connection: string): StoredSearch | null {
    const row = this.#db
      .query<SearchRow, [string]>(`SELECT * FROM searches WHERE connection = ? AND outcome = 'running' ORDER BY id DESC LIMIT 1`)
      .get(connection);
    return row && opened(row);
  }

  /** The newest first. */
  searches(connection: string, { onlyGrabbed = false, offset = 0, limit = -1 } = {}): StoredSearch[] {
    return this.#db
      .query<SearchRow, { connection: string; least: number; offset: number; limit: number }>(
        `SELECT * FROM searches WHERE connection = $connection AND IFNULL(grabbed, 0) >= $least
         ORDER BY id DESC LIMIT $limit OFFSET $offset`,
      )
      .all({ connection, least: onlyGrabbed ? 1 : 0, offset, limit })
      .map(opened);
  }

  /** How many there are, and the number of the newest one. */
  searchCount(connection: string, onlyGrabbed = false): { readonly total: number; readonly newest: number } {
    const row = this.#db
      .query<{ total: number; newest: number }, [string, number]>(
        `SELECT COUNT(*) AS total, IFNULL(MAX(id), 0) AS newest FROM searches
         WHERE connection = ? AND IFNULL(grabbed, 0) >= ?`,
      )
      .get(connection, onlyGrabbed ? 1 : 0);
    return row ?? { total: 0, newest: 0 };
  }

  /** What the searches since then have brought. Not those that the app has turned down. */
  broughtSince(connection: string, since: number): Brought[] {
    return this.#db
      .query<Brought, [string, number]>(
        `SELECT at, IFNULL(grabbed, 0) AS grabbed FROM searches WHERE connection = ? AND at >= ? AND outcome <> 'refused'`,
      )
      .all(connection, since);
  }

  /** When the newest search started. */
  lastSearch(connection: string): number | null {
    return this.#db.query<{ at: number }, [string]>('SELECT at FROM searches WHERE connection = ? ORDER BY id DESC LIMIT 1').get(connection)?.at ?? null;
  }

  /**
   * Notes a search right before it goes out, and everything that follows from it. What could forbid it
   * is asked once more, in the same step: not even two programs with the same data could together
   * exceed a limit. Null if it must not go out.
   */
  begin(connection: string, now: number, { search, attempts, credit }: NewSearch): number | null {
    return this.#db
      .transaction(() => {
        if (this.isStopped() || !this.isActive(connection) || this.running(connection)) return null;
        if (this.lost(connection) > 0) return null;
        if (nextSlot(this.searchTimes(connection, now), this.settings(), now) > now) return null;
        // Whatever the plan says: never the same again within a week, not even as a part of a season.
        const known = this.attempts(connection);
        const isRecent = ({ item }: { item: number }) => {
          const before = known.get(item);
          return before !== undefined && startOf(before, now) > now - SHORTEST_WAIT;
        };
        if (attempts.some(isRecent)) return null;
        const { lastInsertRowid } = this.#db
          .query(
            `INSERT INTO searches (connection, at, scope, item, series, title, season, episodes, reason)
             VALUES ($connection, $now, $scope, $item, $series, $title, $season, $episodes, $reason)`,
          )
          .run({
            connection,
            now,
            scope: search.scope,
            item: search.ids[0] ?? 0,
            series: search.series,
            title: search.title,
            season: search.season,
            episodes: JSON.stringify(search.episodes.slice(0, MAX_EPISODES)),
            reason: search.reason,
          });
        for (const attempt of attempts) this.#remember(connection, attempt);
        this.#db.query('UPDATE lanes SET credit = ? WHERE connection = ?').run(JSON.stringify(credit), connection);
        this.#db
          .query(
            `DELETE FROM searches WHERE connection = $connection
             AND id <= (SELECT id FROM searches WHERE connection = $connection ORDER BY id DESC LIMIT 1 OFFSET $keep)`,
          )
          .run({ connection, keep: KEEP_SEARCHES });
        this.#db.query(TRIM_ATTEMPTS).run({ connection, keep: KEEP_ITEMS });
        return Number(lastInsertRowid);
      })
      .immediate();
  }

  #remember(connection: string, { item, at, met, count, cause }: Attempt & { item: number }): void {
    this.#db
      .query(
        `INSERT INTO attempts (connection, item, at, met, count, cause) VALUES ($connection, $item, $at, $met, $count, $cause)
         ON CONFLICT (connection, item) DO UPDATE SET at = $at, met = $met, count = $count, cause = $cause`,
      )
      .run({ connection, item, at, met, count, cause });
  }

  /** The app has taken the search, under this number. */
  accepted(id: number, command: number): void {
    this.#db.query('UPDATE searches SET command = ? WHERE id = ?').run(command, id);
  }

  end(id: number, outcome: Exclude<Outcome, 'running'>, grabbed: number | null = null): void {
    this.#db.query(`UPDATE searches SET outcome = ?, grabbed = ? WHERE id = ? AND outcome = 'running'`).run(outcome, grabbed, id);
  }

  /** No indexer was asked. The items wait as long as after a search, but not longer the next time. */
  notAsked(connection: string, at: number): void {
    this.#db.query('UPDATE attempts SET count = MAX(count - 1, 0) WHERE connection = ? AND at = ?').run(connection, at);
  }

  /** The app has turned the search down. It counts for the limits, but its items do not have to wait for that. */
  refused(id: number, connection: string, items: readonly number[], before: Attempts): void {
    this.#db.transaction(() => {
      this.end(id, 'refused');
      for (const item of items) {
        const attempt = before.get(item);
        if (attempt) this.#remember(connection, { ...attempt, item });
        else this.#db.query('DELETE FROM attempts WHERE connection = ? AND item = ?').run(connection, item);
      }
    })();
  }

  close(): void {
    this.#db.close();
  }
}
