/** Invented movies and series in the format of the Radarr and Sonarr API. No real titles or files. */
const DAY = 86_400_000;
/** One moment for all, or two titles of the same day would differ by a millisecond now and then. */
const NOW = Date.now();
export const daysAgo = (days: number): string => new Date(NOW - days * DAY).toISOString();

type Json = Record<string, unknown>;

export interface Data {
  profiles: Json[];
  mediaManagement: Json;
  /** Radarr */
  movies: Json[];
  movieFiles: Json[];
  /** Sonarr */
  series: Json[];
  episodes: Json[];
}

const QUALITIES: Readonly<Record<string, number>> = {
  SDTV: 1,
  'WEBDL-1080p': 3,
  'HDTV-720p': 4,
  'WEBDL-720p': 5,
  'Bluray-720p': 6,
  'Bluray-1080p': 7,
  'Bluray-2160p': 19,
};

export function profile(changes: Json = {}): Json {
  const single = (name: string, allowed = true) => ({ quality: { id: QUALITIES[name], name }, items: [], allowed });
  return {
    id: 9,
    name: 'Deutsch 1080p',
    upgradeAllowed: true,
    // A quality group, not a single quality. Newtarr does not find anything in this case.
    cutoff: 1000,
    minFormatScore: 7000,
    cutoffFormatScore: 11_000,
    minUpgradeFormatScore: 1,
    // Only Radarr has this. Every release fits then, also one without a language.
    language: { id: -1, name: 'Any' },
    items: [
      single('SDTV'),
      { id: 1001, name: '720p', items: ['HDTV-720p', 'WEBDL-720p', 'Bluray-720p'].map((name) => single(name)), allowed: true },
      { id: 1000, name: '1080p', items: ['WEBDL-1080p', 'Bluray-1080p'].map((name) => single(name)), allowed: true },
      single('Bluray-2160p', false),
    ],
    ...changes,
  };
}

export function emptyData(changes: Partial<Data> = {}): Data {
  return {
    profiles: [profile()],
    mediaManagement: { id: 1, recycleBin: '/trash', enableMediaInfo: true, downloadPropersAndRepacks: 'doNotPrefer' },
    movies: [],
    movieFiles: [],
    series: [],
    episodes: [],
    ...changes,
  };
}

export interface FileOptions {
  score?: number;
  belowCutoff?: boolean;
  quality?: string;
  languages?: string[];
  audio?: string | null;
  /** Number of audio tracks, if some of them have no language. */
  tracks?: number;
  /** 2 stands for a PROPER or REPACK. */
  revision?: number;
}

let nextId = 1;

export function file(options: FileOptions = {}): Json {
  const { score = 12_000, belowCutoff = false, quality = 'WEBDL-1080p', languages = ['German'], audio = 'ger', revision = 1 } = options;
  const { tracks = audio?.split('/').length } = options;
  return {
    id: nextId++,
    path: '/media/private/path/that/must/not/appear.mkv',
    sceneName: 'Scene.Name.That.Must.Not.Appear',
    customFormatScore: score,
    qualityCutoffNotMet: belowCutoff,
    quality: { quality: { id: QUALITIES[quality] ?? 3, name: quality }, revision: { version: revision, real: 0, isRepack: false } },
    languages: languages.map((name, index) => ({ id: index + 1, name })),
    ...(audio === null ? {} : { mediaInfo: { audioLanguages: audio, audioStreamCount: tracks, audioCodec: 'EAC3' } }),
  };
}

export interface ItemOptions {
  file?: FileOptions | null;
  monitored?: boolean;
  /** Days ago. Null: the app knows no date. */
  released?: number | null;
  year?: number;
  available?: boolean;
  lastSearch?: number | null;
  profile?: number;
}

export function addMovie(data: Data, title: string, options: ItemOptions = {}): number {
  const { monitored = true, released = 400, year = 2020, lastSearch = 100, available = true, profile: qualityProfileId = 9 } = options;
  const id = nextId++;
  const made = options.file === null ? null : file(options.file);
  data.movies.push({
    id,
    title,
    year,
    monitored,
    hasFile: made !== null,
    movieFileId: made?.id ?? 0,
    isAvailable: available,
    qualityProfileId,
    ...(released === null ? {} : { digitalRelease: daysAgo(released), releaseDate: daysAgo(released) }),
    ...(lastSearch === null ? {} : { lastSearchTime: daysAgo(lastSearch) }),
    path: '/media/private/path/that/must/not/appear',
  });
  if (made) data.movieFiles.push({ movieId: id, ...made });
  return id;
}

export function addSeries(data: Data, title: string, options: { monitored?: boolean; type?: string } = {}): number {
  const { monitored = true, type: seriesType = 'standard' } = options;
  const id = nextId++;
  data.series.push({ id, title, monitored, seriesType, qualityProfileId: 9, path: '/media/private' });
  return id;
}

export function addEpisode(data: Data, series: number, season: number, episode: number, options: ItemOptions = {}): Json {
  const { monitored = true, released = 400, lastSearch = 100 } = options;
  const made = options.file === null ? null : file(options.file);
  const added: Json = {
    id: nextId++,
    seriesId: series,
    seasonNumber: season,
    episodeNumber: episode,
    title: `Folge ${episode}`,
    ...(released === null ? {} : { airDateUtc: daysAgo(released) }),
    monitored,
    hasFile: made !== null,
    episodeFileId: made?.id ?? 0,
    ...(lastSearch === null ? {} : { lastSearchTime: daysAgo(lastSearch) }),
    ...(made ? { episodeFile: made } : {}),
  };
  data.episodes.push(added);
  return added;
}

const HOSTILE = '<img src=x onerror="document.title=\'hacked\'"><script>document.title="hacked"</script>';

const MOVIES = [
  'The Silent Harbor', 'Paper Kites over Fenwick', 'Seven Bridges North', 'The Clockmaker', 'Beneath the Ice of Lake Orrin',
  'The House on the Old Canal', 'Night Train to Aldermoor', 'Two Suitcases of Summer', 'The Glass Garden', 'Smoke over Redmere',
  'The Last Ferry', 'Tomorrow Is Monday', 'Salt and Stars', 'The Mapmaker', 'Eighteen Meters of Silence', 'The Bees of Block 9',
  'A Winter in Kalmar', 'Cold Water', 'The Woman in the Lighthouse', 'A Hundred Days of Rain', 'The Wrong Doctor Marten', 'Message in a Bottle',
  'Café Meridian', 'The Tower of Doves', 'Quietly through Lübeck', 'The Echo of the Alps', 'Three Keys', 'The Return of the Cranes',
];
const SERIES = ['Harborside South', 'The Archivist', 'Small Town, Big Trouble', 'Station North Sea', 'Four Paws, One Case', 'Kitchen 7'];

/** Enough of everything to fill each page of the demo. One title tries to smuggle in a script. */
export function demoData(): Data {
  const data = emptyData({
    profiles: [profile(), profile({ id: 10, name: 'Archive (no upgrades)', upgradeAllowed: false })],
    mediaManagement: { id: 1, recycleBin: '', enableMediaInfo: true, downloadPropersAndRepacks: 'preferAndUpgrade' },
  });
  const pick = <T>(items: readonly T[], index: number): T => items[index % items.length] as T;

  for (let i = 0; i < 260; i++) {
    const title = pick(MOVIES, i) + (i >= MOVIES.length ? ` ${Math.floor(i / MOVIES.length) + 1}` : '');
    // Someone has searched for every ninth one a few days ago.
    const lastSearch = i % 9 === 0 ? 1 + ((i * 5) % 6) : 20 + ((i * 37) % 300);
    const kind = (i * 7) % 20;
    if (kind < 9) addMovie(data, title, { lastSearch });
    else if (kind < 14) addMovie(data, title, { file: null, lastSearch, released: 60 + i * 3 });
    else if (kind < 16) {
      addMovie(data, title, { lastSearch, file: { score: -25_000, languages: ['English'], audio: 'eng' } });
    } else if (kind < 17) addMovie(data, title, { lastSearch, file: { belowCutoff: true, quality: 'Bluray-720p' } });
    else if (kind < 19) addMovie(data, title, { lastSearch, file: { score: 10_400 } });
    else addMovie(data, title, { file: null, available: false, released: -120, lastSearch: null });
  }
  addMovie(data, HOSTILE, { file: null, lastSearch: null });
  addMovie(data, 'The New Neighbor', { file: null, released: 3, lastSearch: 1 });
  addMovie(data, 'Surveying the Heath', { file: { languages: ['German'], audio: 'eng/fre' } });
  addMovie(data, 'Old Tape', { profile: 10, file: { score: 100 } });
  addMovie(data, 'The Great Mudflats', { file: { quality: 'Bluray-2160p', score: 9000 } });
  addMovie(data, 'Second Version', { file: { revision: 2, score: 9000 } });

  SERIES.forEach((title, index) => {
    const series = addSeries(data, title);
    for (let season = 1; season <= 3 + (index % 3); season++) {
      for (let episode = 1; episode <= 10; episode++) {
        const kind = (index + season) % 5;
        const recently = index === 1 ? 2.5 : null;
        const lastSearch = recently ?? (kind === 1 ? null : 15 + ((index * 53 + season * 17) % 200));
        if (kind === 0) addEpisode(data, series, season, episode, { lastSearch });
        else if (kind === 1) addEpisode(data, series, season, episode, { file: null, lastSearch });
        else if (kind === 2) {
          const foreign = { score: -33_500, languages: ['French', 'English'], audio: 'fre/eng' };
          addEpisode(data, series, season, episode, { lastSearch, file: foreign });
        } else if (kind === 3 && episode <= 2) {
          addEpisode(data, series, season, episode, { lastSearch, file: { belowCutoff: true, quality: 'HDTV-720p' } });
        } else addEpisode(data, series, season, episode, { lastSearch, file: { score: episode % 4 ? 11_500 : 10_400 } });
      }
    }
  });
  const anime = addSeries(data, 'Moon Cats', { type: 'anime' });
  for (let episode = 1; episode <= 5; episode++) addEpisode(data, anime, 1, episode, { file: null, lastSearch: 30 + episode });
  addSeries(data, 'Not Monitored', { monitored: false });
  return data;
}
