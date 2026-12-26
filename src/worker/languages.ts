/**
 * Compares the languages an app has stored for a file with the audio tracks that are really in it.
 * Radarr and Sonarr use different ids for the same language, so names are compared.
 */
const CODES: readonly (readonly [string, readonly string[]])[] = Object.entries({
  Afrikaans: ['afr'],
  Albanian: ['alb', 'sqi'],
  Arabic: ['ara'],
  Azerbaijani: ['aze'],
  Bengali: ['ben'],
  Bosnian: ['bos'],
  Bulgarian: ['bul'],
  Catalan: ['cat'],
  Chinese: ['chi', 'zho', 'cmn', 'yue'],
  Croatian: ['hrv', 'scr'],
  Czech: ['cze', 'ces'],
  Danish: ['dan'],
  Dutch: ['dut', 'nld', 'vls'],
  English: ['eng'],
  Estonian: ['est'],
  Finnish: ['fin'],
  Flemish: ['dut', 'nld', 'vls'],
  French: ['fre', 'fra'],
  Georgian: ['geo', 'kat'],
  German: ['ger', 'deu', 'gsw'],
  Greek: ['gre', 'ell'],
  Hebrew: ['heb'],
  Hindi: ['hin'],
  Hungarian: ['hun'],
  Icelandic: ['ice', 'isl'],
  Indonesian: ['ind'],
  Irish: ['gle'],
  Italian: ['ita'],
  Japanese: ['jpn'],
  Kannada: ['kan'],
  Korean: ['kor'],
  Latvian: ['lav'],
  Lithuanian: ['lit'],
  Macedonian: ['mac', 'mkd'],
  Malay: ['may', 'msa'],
  Malayalam: ['mal'],
  Marathi: ['mar'],
  Mongolian: ['mon', 'khk', 'mvf'],
  Norwegian: ['nor', 'nob', 'nno'],
  Persian: ['per', 'fas'],
  Polish: ['pol'],
  Portuguese: ['por', 'pob'],
  'Portuguese (Brazil)': ['por', 'pob'],
  Romanian: ['rum', 'ron', 'mol'],
  Romansh: ['roh'],
  Russian: ['rus'],
  Serbian: ['srp', 'scc'],
  Slovak: ['slo', 'slk'],
  Slovenian: ['slv'],
  Spanish: ['spa'],
  'Spanish (Latino)': ['spa'],
  Swedish: ['swe'],
  Tagalog: ['tgl', 'fil'],
  Tamil: ['tam'],
  Telugu: ['tel'],
  Thai: ['tha'],
  Turkish: ['tur'],
  Ukrainian: ['ukr'],
  Urdu: ['urd'],
  Uzbek: ['uzb'],
  Vietnamese: ['vie'],
});

const KNOWN = new Set(CODES.flatMap(([, codes]) => codes));

/**
 * Many versions of the apps leave out tracks without a language. Only the number of tracks gives them
 * away. A single track can name several languages, separated by commas.
 */
export function audioCodes(audioLanguages: string | null, tracks: number): string[] {
  const named = (audioLanguages ?? '').toLowerCase().split('/').filter((track) => /[a-z]/.test(track));
  const codes = named.flatMap((track) => track.split(/[^a-z]+/)).filter(Boolean);
  return [...new Set(named.length < tracks ? [...codes, 'und'] : codes)];
}

/**
 * Stored languages that no audio track is labelled with. Null means that it cannot be decided, because a
 * track has no language or one that is not in the list: it could be another name for the stored one. The
 * names in the result come from the list above, never from the app.
 */
export function storedButNotHeard(stored: readonly string[], audio: readonly string[]): string[] | null {
  if (audio.length === 0 || audio.some((code) => !KNOWN.has(code))) return null;
  const [names, heard] = [new Set(stored), new Set(audio)];
  return CODES.filter(([name, codes]) => names.has(name) && !codes.some((code) => heard.has(code))).map(([name]) => name);
}
