/** Points out settings and entries that keep Radarr or Sonarr from upgrading. Changes nothing. */
import type { OutputOf } from '../shared/protocol.ts';
import { isLocked, type Entry, type Library } from './library.ts';

export type Hint = OutputOf<'hints'>['hints'][number];

const MAX_EXAMPLES = 200;

export function findHints(connection: string, library: Library): Hint[] {
  const hints: Hint[] = [];
  const add = (code: Hint['code'], count: number, extra: Partial<Hint> = {}) =>
    hints.push({ connection, code, count, unchecked: 0, profiles: [], examples: [], ...extra });

  const files = onePerFile(library.entries);

  const locked = files.filter(isLocked);
  for (const code of ['upgrades_off', 'quality_not_allowed'] as const) {
    const own = locked.filter(({ profile }) => profile.upgrades === (code === 'quality_not_allowed'));
    if (own.length > 0) add(code, own.length, { profiles: [...new Set(own.map(({ profile }) => profile.name))] });
  }

  if (library.prefersPropers) {
    const kept = files.filter(({ file, reason }) => reason && file.proper && !file.belowCutoff);
    if (kept.length > 0) add('propers_first', kept.length);
  }

  if (!library.analysis) add('analysis_off', 1);

  const wrong = files.filter(({ file }) => file.unheard?.length);
  const examples = wrong.slice(0, MAX_EXAMPLES).map(({ file, title, season, episode }) => ({
    title,
    season,
    episode,
    unheard: [...(file.unheard ?? [])],
    audio: file.audio ?? '',
  }));
  const unchecked = files.filter(({ file }) => file.unheard === null).length;
  if (wrong.length > 0) add('language_mismatch', wrong.length, { unchecked, examples });

  if (!library.recycleBin) add('no_recycle_bin', 1);
  return hints;
}

type WithFile = Entry & { file: NonNullable<Entry['file']> };

function onePerFile(entries: readonly Entry[]): WithFile[] {
  const seen = new Set<number>();
  return entries.filter((entry): entry is WithFile => {
    if (!entry.file || seen.has(entry.file.id)) return false;
    seen.add(entry.file.id);
    return true;
  });
}
