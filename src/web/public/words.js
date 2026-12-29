/** Every text of the program in German and English, and how numbers and times are written. */
import { language, translator } from './shared.js';

const format = new Intl.NumberFormat(language);
const share = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat(language, { dateStyle: 'medium' });
const timeOnly = new Intl.DateTimeFormat(language, { timeStyle: 'short' });
const dayAndTime = new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric', month: 'long', hour: language === 'de' ? '2-digit' : 'numeric', minute: '2-digit' });
const shortDay = new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric', month: 'short' });
/** Always with a number. "Yesterday" would often be wrong, because only the time that has passed is known. */
const relative = new Intl.RelativeTimeFormat(language, { numeric: 'always' });

/** @param {number} value */
export const number = (value) => format.format(value);

/** @param {number} part @param {number} all */
export function percent(part, all) {
  if (all === 0 || part === 0) return share.format(0);
  // Something that exists should not read as 0 %.
  return part / all < 0.005 ? `< ${share.format(0.01)}` : share.format(part / all);
}

/** How much has reached its target. Rounded down, because 100 % would mean that nothing is left. @param {number} part @param {number} all */
export function reached(part, all) {
  const whole = Math.floor((part * 100) / all) / 100;
  return part > 0 && whole === 0 ? `< ${share.format(0.01)}` : share.format(whole);
}

/** @param {number} time */
export const moment = (time) => dateTime.format(here(time));
/** Release dates are the same everywhere. @param {number | null} time */
export const day = (time) => (time === null ? '–' : dateOnly.format(time));
/** By how much the clock of the server is ahead of the one in this device. */
let ahead = 0;
/** All dates come from the server. So what is left until one of them, or has passed since, goes by its clock. */
export const serverNow = () => Date.now() + ahead;
/**
 * The server has written the time somewhere between the question and now. As long as the difference that is known fits
 * to that, it stays. Otherwise one slow answer would move every countdown.
 * @param {number} there @param {number} asked
 */
export function compareClocks(there, asked) {
  const [least, most] = [there - Date.now(), there - asked];
  if (ahead < least - 2000 || ahead > most + 2000) ahead = least > 2000 || most < -2000 ? (least + most) / 2 : 0;
}
/** The same moment on the clock of this device: whoever reads a time of day compares it with that one. @param {number} time */
const here = (time) => time - ahead;
/** @param {number} time */
const isToday = (time) => dateOnly.format(here(time)) === dateOnly.format(Date.now());
/** Something that is still to come. The day is only named if it is another one. @param {number} time */
export const clock = (time) => (isToday(time) ? timeOnly : dayAndTime).format(here(time));
/** @param {number} time */
export const dayName = (time) => shortDay.format(time);
/** How long it still takes. More than a day away, the hours are enough. @param {number} left */
export function duration(left) {
  const seconds = Math.floor(left / 1000);
  const [days, hours, minutes] = [Math.floor(seconds / 86_400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60];
  if (days > 0) return t('daysLeft', days, hours);
  return [hours, minutes, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}
/** The day on which something's turn comes. Of today, the time says more. @param {number} time */
const turn = (time) => (isToday(time) ? timeOnly : dateOnly).format(here(time));

/** @type {[Intl.RelativeTimeFormatUnit, number][]} */
const UNITS = [
  ['year', 365 * 86_400_000],
  ['month', 30 * 86_400_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];

/** @param {number} time @returns {string} */
export function ago(time) {
  const passed = serverNow() - time;
  for (const [unit, length] of UNITS) if (passed >= length) return relative.format(-Math.floor(passed / length), unit);
  return t('justNow');
}

/** @param {number} count @param {string} one @param {string} many */
const count = (count, one, many) => `${number(count)} ${count === 1 ? one : many}`;

/** @param {string[]} names */
const quoted = (names) => names.map((name) => (language === 'de' ? `„${name}“` : `“${name}”`)).join(', ');

/** @param {'radarr' | 'sonarr'} kind @param {number} n */
const items = (kind, n) => (kind === 'radarr' ? count(n, 'Film', 'Filme') : count(n, 'Folge', 'Folgen'));
/** @param {'radarr' | 'sonarr'} kind @param {number} n */
const itemsEnglish = (kind, n) => (kind === 'radarr' ? count(n, 'movie', 'movies') : count(n, 'episode', 'episodes'));

/**
 * So far apart are the searches of one app, as in nextSlot of the worker. Rounded down, because someone who has to keep
 * to the limit of a site must not be promised more.
 * @param {number} perHour
 */
const apart = (perHour) => ({ minutes: number(Math.floor(60 / perHour)), exact: 60 % perHour === 0 });

export const APP = { radarr: 'Radarr', sonarr: 'Sonarr' };

/** The number is missing if not even the app knows it. @param {string} app @param {number | null} free @param {number} limit */
const lacksSpace = (app, free, limit) =>
  free === null
    ? `${app} nicht weiß, wie viel Platz auf dem Laufwerk frei ist. Mit der Grenze 0 wird das nicht geprüft.`
    : `nach allen Downloads, die noch kommen, nur ${number(free)} GB frei bleiben. Nötig sind ${number(limit)} GB.`;
/** @param {string} app @param {number | null} free @param {number} limit */
const lacksSpaceEnglish = (app, free, limit) =>
  free === null
    ? `${app} does not know how much space is free on the disk. With the limit 0, this is not checked.`
    : `only ${number(free)} GB stay free after all downloads that are still to come. ${number(limit)} GB are needed.`;

export const t = translator({
  // Frame
  menu: ['Menü', 'Menu'],
  overview: ['Übersicht', 'Overview'],
  plan: ['Als Nächstes', 'Up next'],
  history: ['Verlauf', 'History'],
  open: ['Offen', 'Open'],
  hints: ['Hinweise', 'Hints'],
  connections: ['Verbindungen', 'Connections'],
  settings: ['Einstellungen', 'Settings'],
  account: ['Konto', 'Account'],
  appearance: ['Darstellung', 'Appearance'],
  theme_system: ['System', 'System'],
  theme_light: ['Hell', 'Light'],
  theme_dark: ['Dunkel', 'Dark'],
  search_off: ['Probelauf', 'Dry run'],
  search_on: ['Suche ist an', 'Searching is on'],
  search_stopped: ['Notstopp aktiv', 'Emergency stop is on'],
  search_unknown: ['Stand unbekannt', 'State unknown'],
  emergencyStop: ['Notstopp', 'Emergency stop'],
  stopArrived: ['Der Notstopp ist angekommen. Es startet keine neue Suche mehr.', 'The emergency stop got through. No new search starts any more.'],
  stopNotStored: [
    'Er ließ sich nicht speichern und wäre nach einem Neustart weg. Ist die Festplatte voll?',
    'It could not be stored and would be gone after a restart. Is the disk full?',
  ],
  resume: ['Fortsetzen', 'Resume'],
  resumeQuestion: ['Suche fortsetzen?', 'Resume searching?'],
  resumeText: [(names) => `Der Notstopp endet. Retrievarr löst dann wieder Suchen aus für ${quoted(names)}.`, (names) => `The emergency stop ends. Retrievarr then starts searches again for ${quoted(names)}.`],
  resumeNothing: [
    'Der Notstopp endet. Gesucht wird trotzdem nichts, denn die Suche ist zurzeit für keine App eingeschaltet.',
    'The emergency stop ends. Nothing is searched even so, because searching is switched on for no app at the moment.',
  ],
  yourPassword: ['Dein Passwort', 'Your password'],
  passwordWhy: [
    'Damit niemand, der nur an deine offene Anmeldung kommt, Suchen auslösen kann.',
    'So that nobody who only gets hold of your open session can start searches.',
  ],
  wrongConfirmation: ['Das Passwort stimmt nicht.', 'The password is wrong.'],
  understood: ['Verstanden', 'Understood'],
  logout: ['Abmelden', 'Sign out'],
  retry: ['Noch einmal versuchen', 'Try again'],
  cancel: ['Abbrechen', 'Cancel'],
  save: ['Speichern', 'Save'],
  saved: ['Gespeichert.', 'Saved.'],
  more: ['Weitere anzeigen', 'Show more'],
  justNow: ['gerade eben', 'just now'],
  never: ['nie', 'never'],
  neverSearched: ['nie gesucht', 'never searched'],
  someNeverSearched: ['mindestens eine Folge nie gesucht', 'at least one episode never searched'],
  oldestSearch: [(/** @type {number} */ time) => `älteste Suche ${ago(time)}`, (/** @type {number} */ time) => `oldest search ${ago(time)}`],
  searched: [(/** @type {number} */ time) => `zuletzt ${ago(time)}`, (/** @type {number} */ time) => `searched ${ago(time)}`],

  // Reasons and states
  violates: ['Verstößt gegen das Profil', 'Violates the profile'],
  missing: ['Fehlt', 'Missing'],
  quality: ['Qualität zu niedrig', 'Quality too low'],
  score: ['Score zu niedrig', 'Score too low'],
  locked: ['Kein Upgrade möglich', 'No upgrade possible'],
  upcoming: ['Erscheint noch', 'Not released yet'],
  settled: ['Am Ziel', 'On target'],
  scan_waiting: ['Wartet auf die erste Prüfung', 'Waiting for the first check'],
  scan_running: ['Wird gerade geprüft …', 'Checking …'],
  scan_done: [(/** @type {number} */ time) => `Geprüft ${ago(time)}`, (/** @type {number} */ time) => `Checked ${ago(time)}`],
  scan_failed: ['Die letzte Prüfung ist fehlgeschlagen', 'The last check failed'],
  error_unreachable: [
    'Nicht erreichbar. Läuft die App, und stimmt die Adresse noch? Mit https:// braucht sie ein gültiges Zertifikat.',
    'Not reachable. Is the app running, and is the address still right? With https://, it needs a valid certificate.',
  ],
  error_timeout: ['Die App hat nicht rechtzeitig geantwortet.', 'The app did not answer in time.'],
  error_key_rejected: ['Der API-Key wurde abgelehnt. Vielleicht wurde er in der App erneuert.', 'The API key was rejected. Perhaps it was renewed in the app.'],
  error_key_unreadable: [
    'Der gespeicherte API-Key lässt sich nicht mehr öffnen. Prüfe unter „Verbindungen“ zuerst die Adresse, denn vielleicht hat sie jemand geändert. Trage den Key danach neu ein.',
    'The stored API key can no longer be opened. Under “Connections”, check the address first, because someone may have changed it. Then enter the key again.',
  ],
  error_unexpected_answer: [
    'Unerwartete Antwort. Vielleicht führt die Adresse zu einem anderen Programm oder zu einer Anmeldeseite.',
    'Unexpected answer. Perhaps the address leads to another program or to a login page.',
  ],
  error_wrong_app: ['An dieser Adresse läuft eine andere App.', 'Another app runs at this address.'],
  error_too_old: [
    'Diese Version der App ist zu alt. Nötig ist mindestens Radarr 5.10.4 oder Sonarr 4.0.10.',
    'This version of the app is too old. At least Radarr 5.10.4 or Sonarr 4.0.10 is needed.',
  ],
  error_too_large: ['Die Antwort war ungewöhnlich groß und wurde abgebrochen.', 'The answer was unusually large and was cut off.'],
  error_blocked_address: ['Diese Adresse ist aus Sicherheitsgründen gesperrt.', 'This address is blocked for security reasons.'],
  olderResult: [(/** @type {number} */ time) => `Zu sehen ist der Stand vom ${moment(time)}.`, (/** @type {number} */ time) => `You see the result from ${moment(time)}.`],

  // Overview
  checkNow: ['Jetzt prüfen', 'Check now'],
  welcome: ['Verbinde Radarr oder Sonarr', 'Connect Radarr or Sonarr'],
  welcomeText: [
    'Danach siehst du, was in deiner Bibliothek fehlt oder noch nicht deinem Profil entspricht.',
    'After that you see what is missing in your library or does not match your profile yet.',
  ],
  onTarget: [(part) => `${part} am Ziel`, (part) => `${part} on target`],
  openOf: [
    (kind, open, all) => `${number(open)} von ${items(kind, all)}${kind === 'radarr' && all !== 1 ? 'n' : ''} offen`,
    (kind, open, all) => `${number(open)} of ${itemsEnglish(kind, all)} open`,
  ],
  nothingOpen: [(kind, all) => `Nichts offen, ${items(kind, all)} überwacht`, (kind, all) => `Nothing open, ${itemsEnglish(kind, all)} monitored`],

  // The pictures on the overview
  // A number stays with its unit if the line is too short.
  daysLeft: [
    (days, hours) => `${days}\u00a0${days === 1 ? 'Tag' : 'Tage'}${hours > 0 ? ` ${hours}\u00a0Std.` : ''}`,
    (days, hours) => `${days}\u00a0${days === 1 ? 'day' : 'days'}${hours > 0 ? ` ${hours}\u00a0h` : ''}`,
  ],
  soon: ['Gleich', 'Any moment'],
  hourShort: ['Stunde', 'Hour'],
  dayShort: ['24 Std.', '24 h'],
  usedHour: [(used, limit) => `In der letzten Stunde ${number(used)} von ${number(limit)} Suchen`, (used, limit) => `${number(used)} of ${number(limit)} searches in the last hour`],
  usedDay: [(used, limit) => `In den letzten 24 Stunden ${number(used)} von ${number(limit)} Suchen`, (used, limit) => `${number(used)} of ${number(limit)} searches in the last 24 hours`],
  searchedIn: [
    (searches, grabbed, days) => `Letzte ${days} Tage: ${searches === 0 ? 'keine Suche' : `${count(searches, 'Suche', 'Suchen')}, ${count(grabbed, 'Download', 'Downloads')}`}`,
    (searches, grabbed, days) => `Last ${days} days: ${searches === 0 ? 'no search' : `${count(searches, 'search', 'searches')}, ${count(grabbed, 'download', 'downloads')}`}`,
  ],
  plannedIn: [
    (planned, later, loading) => [`${number(planned)} geplant`, later > 0 && `${number(later)} später`, loading > 0 && `${number(loading)} in der Warteschlange`].filter(Boolean).join(', '),
    (planned, later, loading) => [`${number(planned)} planned`, later > 0 && `${number(later)} later`, loading > 0 && `${number(loading)} in the queue`].filter(Boolean).join(', '),
  ],
  dayPast: [(searches, grabbed) => `${count(searches, 'Suche', 'Suchen')}, ${count(grabbed, 'Download', 'Downloads')}`, (searches, grabbed) => `${count(searches, 'search', 'searches')}, ${count(grabbed, 'download', 'downloads')}`],
  dayNow: [(searches, planned) => `Heute: ${number(searches)} gesucht, ${number(planned)} geplant`, (searches, planned) => `Today: ${number(searches)} searched, ${number(planned)} planned`],
  dayAhead: [(planned) => `${number(planned)} geplant`, (planned) => `${number(planned)} planned`],
  daysAgo: [(/** @type {number} */ days) => relative.format(-days, 'day'), (/** @type {number} */ days) => relative.format(-days, 'day')],
  today: ['heute', 'today'],
  daysAhead: [(/** @type {number} */ days) => relative.format(days, 'day'), (/** @type {number} */ days) => relative.format(days, 'day')],
  due: [
    (searches, perDay, days) => `${count(searches, 'Suche ist', 'Suchen sind')} fällig. Bei höchstens ${number(perDay)} am Tag dauert das ${count(days, 'Tag', 'Tage')}.`,
    (searches, perDay, days) => `${count(searches, 'search is', 'searches are')} due. With at most ${number(perDay)} a day, that takes ${count(days, 'day', 'days')}.`,
  ],
  nothingDue: ['Gerade ist keine Suche fällig.', 'No search is due right now.'],
  alsoLoading: [
    (n) => `${number(n)} ${n === 1 ? 'steht' : 'stehen'} schon in der Warteschlange.`,
    (n) => `${number(n)} ${n === 1 ? 'is' : 'are'} in the queue already.`,
  ],
  alsoWaiting: [
    (n, time, more) => `${number(n)} ${more ? 'weitere ' : ''}${n === 1 ? 'wartet noch bis' : 'warten noch, die erste bis'} ${turn(time)}.`,
    (n, time, more) => `${number(n)} ${more ? 'more ' : ''}${n === 1 ? 'has to wait until' : 'have to wait, the first one until'} ${turn(time)}.`,
  ],
  dryRunWhy: [
    'Du siehst nur, was gesucht würde. Erst wenn du die Suche hier einschaltest, löst Retrievarr Suchen aus.',
    'You only see what would be searched. Retrievarr starts searches only after you have switched searching on here.',
  ],
  stoppedWhy: [
    'Notstopp: Retrievarr löst keine Suche mehr aus, bis du auf „Fortsetzen“ klickst. Was eine App schon übernommen hat, sucht und lädt sie noch zu Ende.',
    'Emergency stop: Retrievarr starts no more searches until you click “Resume”. What an app has already taken over, it still searches and downloads.',
  ],

  // Searching
  searchSwitch: ['Suche', 'Search'],
  sign_searching: ['Sucht', 'Searching'],
  sign_waiting: ['Wartet', 'Waiting'],
  sign_paused: ['Pausiert', 'Paused'],
  sign_stopped: ['Notstopp', 'Emergency stop'],
  sign_off: ['Probelauf', 'Dry run'],
  why: ['Warum?', 'Why?'],
  whatIsThat: ['Was heißt das?', 'What does that mean?'],
  isOff: ['Suche ist aus', 'Searching is off'],
  previewOnly: ['Nur Vorschau', 'Preview only'],
  isStopped: ['Angehalten', 'Halted'],
  noSearches: ['Keine Suchen', 'No searches'],
  switchOnStopped: [
    'Der Notstopp ist noch aktiv. Gesucht wird erst, wenn du auch ihn aufhebst.',
    'The emergency stop is still on. Nothing is searched until you lift it as well.',
  ],
  searching: ['Sucht gerade', 'Searching now'],
  nextSearch: ['Nächste Suche', 'Next search'],
  nothingDueShort: ['Nichts fällig', 'Nothing due'],
  searchedLately: [
    'Was noch offen ist, wurde erst vor Kurzem gesucht, egal von wem. Höhere Limits ändern daran nichts.',
    'What is still open was searched not long ago, no matter by whom. Higher limits do not change that.',
  ],
  nextTry: [(/** @type {number} */ time) => `Nächster Versuch: ${clock(time)}`, (/** @type {number} */ time) => `Next try: ${clock(time)}`],
  changeLimit: ['Grenze ändern', 'Change the limit'],
  // Why nothing is searched, as short as possible
  notNow: ['Keine neue Suche', 'No new search'],
  short_own_error: ['Fehler in Retrievarr', 'Error in Retrievarr'],
  short_files_lost: ['Wartet auf dich', 'Waiting for you'],
  short_not_checked: ['Prüfung nicht möglich', 'Check not possible'],
  short_no_answer: ['Keine richtige Antwort', 'No proper answer'],
  short_refused: ['Suche abgelehnt', 'Search turned down'],
  short_busy: ['Andere Suche läuft', 'Another search is running'],
  short_queue_full: ['Warteschlange voll', 'Queue is full'],
  short_no_indexer: ['Kein Indexer bereit', 'No indexer ready'],
  short_no_client: ['Download-Client gestört', 'Problem with download client'],
  short_no_folder: ['Ordner nicht erreichbar', 'Folder not reachable'],
  short_no_space: ['Zu wenig Platz', 'Not enough space'],
  big_queue_full: [(found, limit) => (found > limit ? count(found, 'Download', 'Downloads') : `${number(found)} von ${number(limit)}`), (found, limit) => (found > limit ? count(found, 'download', 'downloads') : `${number(found)} of ${number(limit)}`)],
  big_no_space: [(free) => (free === null ? 'Platz unbekannt' : `${number(free)} GB frei`), (free) => (free === null ? 'Space unknown' : `${number(free)} GB free`)],
  // And in a whole sentence
  pause_own_error: [
    'Wartet, weil in Retrievarr selbst etwas schiefging. Was genau, steht im Log.',
    'Waits because something went wrong in Retrievarr itself. The log says what.',
  ],
  pause_files_lost: [
    (app) => `Wartet auf dich, weil in ${app} viele Dateien auf einmal fehlen.`,
    (app) => `Waits for you because many files have vanished from ${app} at once.`,
  ],
  pause_not_checked: [
    (app) => `Wartet, weil sich ${app} zurzeit nicht prüfen lässt.`,
    (app) => `Waits because ${app} cannot be checked at the moment.`,
  ],
  pause_no_answer: [(app) => `Wartet, weil ${app} nicht richtig geantwortet hat.`, (app) => `Waits because ${app} did not answer properly.`],
  pause_refused: [(app) => `Wartet, weil ${app} eine Suche abgelehnt hat.`, (app) => `Waits because ${app} turned a search down.`],
  pause_busy: [(app) => `Wartet, weil in ${app} schon eine andere Suche läuft.`, (app) => `Waits because another search is already running in ${app}.`],
  pause_queue_full: [
    (app, found, limit) => `Wartet, weil in ${app} noch ${count(found, 'Download aussteht', 'Downloads ausstehen')}. Weiter geht es, sobald es weniger als ${number(limit)} sind. Kommt dort nichts voran, sieh in ${app} unter „Aktivität“ nach.`,
    (app, found, limit) => `Waits because ${count(found, 'download is', 'downloads are')} still pending in ${app}. It continues as soon as there are fewer than ${number(limit)}. If nothing moves there, look at “Activity” in ${app}.`,
  ],
  pause_no_indexer: [
    (app) => `Wartet, weil laut ${app} kein Indexer für automatische Suchen bereit ist.`,
    (app) => `Waits because ${app} says that no indexer is ready for automatic searches.`,
  ],
  pause_no_client: [
    (app) => `Wartet, weil ${app} ein Problem mit dem Download-Client meldet.`,
    (app) => `Waits because ${app} reports a problem with the download client.`,
  ],
  pause_no_folder: [
    (app) => `Wartet, weil ${app} nicht an den Ordner der Bibliothek kommt.`,
    (app) => `Waits because ${app} cannot reach the folder of the library.`,
  ],
  pause_no_space: [
    (app, found, limit) => `Wartet, weil ${lacksSpace(app, found, limit)}`,
    (app, found, limit) => `Waits because ${lacksSpaceEnglish(app, found, limit)}`,
  ],
  skippedNoFolder: [
    (app) => `Ein Teil bleibt zurzeit außen vor, weil ${app} nicht an seinen Ordner kommt.`,
    (app) => `Some of it is left out at the moment because ${app} cannot reach its folder.`,
  ],
  skippedNoSpace: [
    (app, found, limit) => `Ein Teil bleibt zurzeit außen vor, weil ${lacksSpace(app, found, limit)}`,
    (app, found, limit) => `Some of it is left out at the moment because ${lacksSpaceEnglish(app, found, limit)}`,
  ],
  lost: [
    (app, n) => `${number(n)} Dateien sind in ${app} kurz nacheinander verschwunden. Fehlt vielleicht nur ein Laufwerk? Damit nicht alles neu geladen wird, sucht Retrievarr hier nichts, bis das geklärt ist oder ${app} sie wieder findet.`,
    (app, n) => `${number(n)} files have vanished from ${app} within a short time. Is perhaps only a disk missing? So that not all of it is loaded again, Retrievarr searches nothing here until that is clear or ${app} finds them again.`,
  ],
  acceptLoss: ['Sie sind wirklich weg', 'They are really gone'],
  acceptLossQuestion: ['Sind diese Dateien wirklich weg?', 'Are these files really gone?'],
  acceptLossText: [
    (app, n) => `Es geht um ${number(n)} Dateien, die ${app} nicht mehr findet. Fehlt nur ein Laufwerk, brich hier ab und schließe es wieder an. Klicke danach in ${app} auf „Alle aktualisieren“, denn von selbst merkt die App es oft erst am nächsten Tag. Ist sie damit fertig, klicke hier auf „Jetzt prüfen“. Bestätigst du, sucht Retrievarr nach und nach alles neu, was davon noch überwacht wird.`,
    (app, n) => `This is about ${number(n)} files that ${app} no longer finds. If only a disk is missing, cancel this and connect it again. Then click “Update All” in ${app}, because the app itself often notices it only the next day. Once it is done, click “Check now” here. If you confirm, Retrievarr gradually searches again for everything among them that is still monitored.`,
  ],
  acceptLossButton: ['Ja, neu suchen', 'Yes, search again'],
  switchOn: ['Einschalten', 'Switch on'],
  switchOnQuestion: [(name) => `Suche für „${name}“ einschalten?`, (name) => `Switch searching on for “${name}”?`],
  switchOnText: [
    (app, perHour, perDay) => `Retrievarr beauftragt ${app} dann selbstständig mit Suchen, höchstens ${number(perHour)} pro Stunde und ${number(perDay)} am Tag. ${app} lädt, was zu deinem Profil passt, und ersetzt vorhandene Dateien durch bessere.`,
    (app, perHour, perDay) => `Retrievarr then has ${app} search on its own, at most ${number(perHour)} times an hour and ${number(perDay)} times a day. ${app} downloads what fits your profile and replaces existing files with better ones.`,
  ],
  switchOnOthers: [
    'Läuft noch Newtarr, Huntarr oder etwas Ähnliches? Schalte es vorher ab, sonst wird doppelt gesucht.',
    'Is Newtarr, Huntarr or something similar still running? Switch it off first, otherwise everything is searched twice.',
  ],
  noBin: [
    (app) => `In ${app} ist kein Papierkorb eingerichtet. Jede ersetzte Datei ist sofort und endgültig weg. Gerade erst eingerichtet? Dann brich ab und klicke zuerst auf „Jetzt prüfen“.`,
    (app) => `There is no recycling bin in ${app}. Every file that is replaced is gone at once and for good. Set up just now? Then cancel this and click “Check now” first.`,
  ],
  withoutBin: ['Trotzdem ohne Papierkorb einschalten', 'Switch on without a recycling bin anyway'],

  // Overview, continued
  hintsFound: [(n) => `${count(n, 'Hinweis', 'Hinweise')} zu deinen Einstellungen ansehen`, (n) => `Show ${count(n, 'hint', 'hints')} about your settings`],
  fresh: [
    (kind, n) => `${items(kind, n)} ${n === 1 ? 'ist' : 'sind'} noch zu neu und ${n === 1 ? 'bleibt' : 'bleiben'} vorerst ${APP[/** @type {'radarr'} */ (kind)]} überlassen.`,
    (kind, n) => `${itemsEnglish(kind, n)} ${n === 1 ? 'is' : 'are'} still too new and left to ${APP[/** @type {'radarr'} */ (kind)]} for now.`,
  ],

  // Plan
  planWhy: [
    'Das sucht Retrievarr als Nächstes. Jede Zeile nennt den Grund.',
    'This is what Retrievarr searches next. Every line names its reason.',
  ],
  planWhyOff: [
    'So würde Retrievarr suchen. Jede Zeile nennt den Grund. Zurzeit läuft davon nichts.',
    'This is how Retrievarr would search. Every line names its reason. At the moment, none of it runs.',
  ],
  loads: ['Schon in der Warteschlange', 'In the queue already'],
  loadsWhy: [
    (app) => `Das steht schon in der Warteschlange von ${app}. Fehlt danach noch etwas, ist es frühestens eine Woche später wieder an der Reihe.`,
    (app) => `These are in the queue of ${app} already. If something is still missing afterwards, its turn comes again a week later at the earliest.`,
  ],
  inQueue: ['in der Warteschlange', 'in the queue'],
  waits: ['Wartet noch', 'Has to wait'],
  waitsWhy: [
    'Hier wurde erst vor Kurzem gesucht oder geladen. Mit jeder Suche, nach der noch etwas offen ist, wächst die Wartezeit: 7, 14, 30, dann 90 Tage.',
    'These were searched or loaded not long ago. The waiting time grows with every search after which something is still open: 7, 14, 30, then 90 days.',
  ],
  resetWaits: ['Wartezeiten neu beginnen', 'Start waiting times anew'],
  resetWaitsQuestion: [(name) => `Wartezeiten für „${name}“ neu beginnen?`, (name) => `Start the waiting times for “${name}” anew?`],
  resetWaitsText: [
    'Alles wartet dann nur noch sieben Tage ab seiner letzten Suche, egal wie oft es schon vergeblich gesucht wurde. Das lohnt sich zum Beispiel, wenn ein neuer Indexer dazugekommen ist.',
    'Everything then waits only seven days from its last search, no matter how often it was searched in vain. This is worth it for example after you have added an indexer.',
  ],
  from: [(/** @type {number} */ time) => `ab ${turn(time)}`, (/** @type {number} */ time) => `from ${turn(time)}`],
  dayNumber: [(n) => `Tag ${number(n)}`, (n) => `Day ${number(n)}`],
  whyViolates: [
    (score, min) => `Score ${number(score)}, verlangt sind mindestens ${number(min)}`,
    (score, min) => `Score ${number(score)}, at least ${number(min)} is required`,
  ],
  whyMissing: ['Keine Datei vorhanden', 'There is no file'],
  whyQuality: [(now, target) => `${now}, Ziel ist ${target}`, (now, target) => `${now}, the target is ${target}`],
  whyScore: [(score, target) => `Score ${number(score)}, Ziel ist ${number(target)}`, (score, target) => `Score ${number(score)}, the target is ${number(target)}`],
  some_violates: [(n) => `${number(n)} gegen das Profil`, (n) => `${number(n)} against the profile`],
  some_missing: [(n) => count(n, 'fehlt', 'fehlen'), (n) => `${number(n)} missing`],
  some_quality: [(n) => `${number(n)} mit zu niedriger Qualität`, (n) => `${number(n)} with too low quality`],
  some_score: [(n) => `${number(n)} mit zu niedrigem Score`, (n) => `${number(n)} with too low score`],
  season: [(n) => (n === 0 ? 'Specials' : `Staffel ${n}`), (n) => (n === 0 ? 'Specials' : `Season ${n}`)],
  wholeSeason: [(n) => `eine Suche für ${count(n, 'Folge', 'Folgen')}`, (n) => `one search for ${count(n, 'episode', 'episodes')}`],
  noResultYet: ['Noch kein Ergebnis. Die erste Prüfung läuft noch.', 'No result yet. The first check is still running.'],
  planEmpty: [
    'Nichts zu suchen. Falls etwas offen ist, ist es noch zu neu, oder sein Grund ist in den Einstellungen abgeschaltet.',
    'Nothing to search. If something is open, it is still too new, or its reason is switched off in the settings.',
  ],
  renewed: ['Die Liste hat sich inzwischen geändert. Sie beginnt deshalb von vorn.', 'The list has changed in the meantime. It therefore starts again.'],

  // History
  historyWhy: [
    'Was Retrievarr gesucht hat, die neueste Suche zuerst. Auch wenn sofort nichts Passendes dabei war, kann die App später noch etwas davon laden, wenn dein Verzögerungsprofil es zurückhält.',
    'What Retrievarr has searched, newest first. Even if nothing suitable was found at once, the app may still download something later if your delay profile holds it back.',
  ],
  historyEmpty: ['Hier hat Retrievarr noch nichts gesucht.', 'Retrievarr has not searched anything here yet.'],
  onlyGrabbed: ['Nur Suchen mit Download', 'Only searches with a download'],
  historyWithoutDownload: ['Bisher hat hier keine Suche sofort einen Download gestartet.', 'So far, no search has started a download here at once.'],
  result: ['Ergebnis', 'Result'],
  grabbed: [
    (n) => (n === 0 ? 'Kein Download gestartet' : `${count(n, 'Download', 'Downloads')} gestartet`),
    (n) => (n === 0 ? 'No download started' : `${count(n, 'download', 'downloads')} started`),
  ],
  outcome_running: ['Läuft noch', 'Still running'],
  outcome_done: ['Beendet', 'Finished'],
  outcome_no_indexer: ['Kein Indexer wurde gefragt', 'No indexer was asked'],
  outcome_refused: ['Von der App abgelehnt', 'Turned down by the app'],
  outcome_failed: ['In der App gescheitert', 'Failed in the app'],
  outcome_unknown: ['Ausgang unbekannt', 'Result unknown'],

  // Open items
  openWhy: [
    'Alles, was überwacht ist, noch nicht dem Profil entspricht und gesucht werden kann. Warum für manche Dateien kein Upgrade möglich ist, steht unter „Hinweise“.',
    'Everything that is monitored, does not match the profile yet and can be searched. “Hints” explains why some files cannot be upgraded.',
  ],
  allReasons: ['Alle Gründe', 'All reasons'],
  reason: ['Grund', 'Reason'],
  search: ['Titel suchen', 'Search titles'],
  title: ['Titel', 'Title'],
  current: ['Vorhanden', 'Current file'],
  lastSearch: ['Letzte Suche', 'Last search'],
  againFrom: [(/** @type {number} */ time) => `wieder ab ${turn(time)}`, (/** @type {number} */ time) => `again from ${turn(time)}`],
  released: ['Erschienen', 'Released'],
  found: [(n) => count(n, 'Treffer', 'Treffer'), (n) => count(n, 'match', 'matches')],
  nothingFound: ['Dazu gibt es keine Treffer.', 'Nothing matches.'],
  tooFresh: ['noch zu neu', 'still too new'],
  scoreIs: [(score) => `Score ${number(score)}`, (score) => `Score ${number(score)}`],

  // Hints
  hintsWhy: ['Einstellungen und Einträge, die Upgrades verhindern. Retrievarr ändert daran nichts.', 'Settings and entries that prevent upgrades. Retrievarr does not change them.'],
  noHints: ['Keine Auffälligkeiten.', 'Nothing unusual.'],
  upgrades_off: ['Upgrades sind im Profil abgeschaltet', 'Upgrades are switched off in the profile'],
  upgrades_off_text: [
    (app, n, profiles) => `Betroffen: ${count(n, 'Datei', 'Dateien')} mit ${quoted(profiles)}. ${app} ersetzt sie höchstens noch durch einen PROPER oder REPACK derselben Qualität, also durch eine nachgebesserte Ausgabe.`,
    (app, n, profiles) => `Affected: ${count(n, 'file', 'files')} with ${quoted(profiles)}. At most, ${app} still replaces ${n === 1 ? 'it' : 'them'} with a PROPER or REPACK of the same quality, that is a corrected edition.`,
  ],
  upgrades_off_fix: [(app) => `In ${app}: Einstellungen, Profile, dann im Profil die Upgrades erlauben.`, (app) => `In ${app}: Settings, Profiles, then allow upgrades in the profile.`],
  quality_not_allowed: ['Das Profil erlaubt die vorhandene Qualität nicht', 'The profile does not allow the quality of the file'],
  quality_not_allowed_text: [
    (app, n, profiles) => `Betroffen: ${count(n, 'Datei', 'Dateien')} mit ${quoted(profiles)}. Die Qualität steht im Profil über dem Ziel, ist dort aber nicht angehakt. Deshalb lehnt ${app} jedes andere Release ab, auch bei zu niedrigem Score.`,
    (app, n, profiles) => `Affected: ${count(n, 'file', 'files')} with ${quoted(profiles)}. The quality ranks above the target of the profile but is not ticked there. ${app} therefore refuses every other release, even if the score is too low.`,
  ],
  quality_not_allowed_fix: [
    (app) => `In ${app}: Einstellungen, Profile, dann im Profil diese Qualität erlauben. Ist sie nicht erwünscht, müsste die Datei erst in ${app} gelöscht werden.`,
    (app) => `In ${app}: Settings, Profiles, then allow this quality in the profile. If you do not want it, the file would have to be deleted in ${app} first.`,
  ],
  propers_first: ['PROPER und REPACK zählen mehr als der Score', 'PROPER and REPACK count more than the score'],
  propers_first_text: [
    (app, n) => `${n === 1 ? 'Eine offene Datei ist ein PROPER oder REPACK, also eine nachgebesserte Ausgabe' : `${number(n)} offene Dateien sind PROPER oder REPACKs, also nachgebesserte Ausgaben`}. ${app} ersetzt sie nur durch einen weiteren PROPER oder REPACK, selbst wenn ein anderes Release den besseren Score hat.`,
    (app, n) => `${n === 1 ? 'One open file is a PROPER or REPACK, that is a corrected edition' : `${number(n)} open files are PROPERs or REPACKs, that is corrected editions`}. ${app} only replaces ${n === 1 ? 'it' : 'them'} with another PROPER or REPACK, even if a different release has the better score.`,
  ],
  propers_first_fix: [
    (app) => `In ${app}: Einstellungen, Medienverwaltung. Dort die erweiterten Einstellungen anzeigen und „Propers und Repacks“ auf „Nicht bevorzugen“ stellen. Dann entscheidet der Score.`,
    (app) => `In ${app}: Settings, Media Management. Show the advanced settings there and set “Propers and Repacks” to “Do not Prefer”. Then the score decides.`,
  ],
  language_mismatch: ['Eingetragene Sprache und Tonspur widersprechen sich', 'Stored language and audio track contradict each other'],
  language_mismatch_text: [
    (app, n) => `Bei ${count(n, 'Datei', 'Dateien')} ist eine Sprache eingetragen, mit der keine Tonspur beschriftet ist. Stimmt die Beschriftung, bewertet ${app} ${n === 1 ? 'diese Datei' : 'diese Dateien'} falsch.`,
    (app, n) => `For ${count(n, 'file', 'files')} a language is stored that no audio track is labelled with. If the labels are right, ${app} rates ${n === 1 ? 'this file' : 'these files'} wrongly.`,
  ],
  language_mismatch_fix: [
    (app) => `Höre zuerst hinein, denn Tonspuren können falsch beschriftet sein. Fehlt die Sprache wirklich, in ${app} den Titel öffnen und die Sprache der Datei berichtigen.`,
    (app) => `Listen to it first, because audio tracks can be labelled wrongly. If the language is really missing, open the title in ${app} and correct the language of the file.`,
  ],
  unchecked: [
    (n) => `${count(n, 'weitere Datei lässt', 'weitere Dateien lassen')} sich nicht beurteilen, weil Angaben zu ihren Tonspuren fehlen oder nicht eindeutig sind.`,
    (n) => `${count(n, 'more file', 'more files')} cannot be judged because information about the audio tracks is missing or unclear.`,
  ],
  analysis_off: ['Die Dateianalyse ist ausgeschaltet', 'File analysis is switched off'],
  analysis_off_text: [
    (app) => `${app} kennt dadurch weder Tonspuren noch echte Auflösung und verlässt sich auf den Dateinamen.`,
    (app) => `${app} therefore knows neither audio tracks nor the real resolution and relies on the file name.`,
  ],
  analysis_off_fix: [
    (app) => `In ${app}: Einstellungen, Medienverwaltung. Dort die erweiterten Einstellungen anzeigen und „Videodateien analysieren“ einschalten.`,
    (app) => `In ${app}: Settings, Media Management. Show the advanced settings there and switch on the analysis of video files.`,
  ],
  no_recycle_bin: ['Es ist kein Papierkorb eingerichtet', 'There is no recycling bin'],
  no_recycle_bin_text: [
    (app) => `Ersetzt ${app} eine Datei, ist die alte sofort weg. Mit Papierkorb ließe sie sich zurückholen.`,
    (app) => `When ${app} replaces a file, the old one is gone at once. With a recycling bin it could be restored.`,
  ],
  no_recycle_bin_fix: [
    (app) => `In ${app}: Einstellungen, Medienverwaltung. Dort die erweiterten Einstellungen anzeigen und einen Ordner als Papierkorb eintragen.`,
    (app) => `In ${app}: Settings, Media Management. Show the advanced settings there and enter a folder as recycling bin.`,
  ],
  examples: [(shown, all) => (shown < all ? `Die ersten ${number(shown)} ansehen` : `${count(all, 'Datei', 'Dateien')} ansehen`), (shown, all) => (shown < all ? `Show the first ${number(shown)}` : `Show ${count(all, 'file', 'files')}`)],
  unheard: ['Nur eingetragen', 'Only stored'],
  audio: ['Tonspuren', 'Audio tracks'],

  // Connections
  addConnection: ['Verbindung hinzufügen', 'Add connection'],
  editConnection: ['Verbindung bearbeiten', 'Edit connection'],
  edit: ['Bearbeiten', 'Edit'],
  remove: ['Löschen', 'Delete'],
  removeQuestion: [(name) => `„${name}“ löschen?`, (name) => `Delete “${name}”?`],
  removeText: [
    'Retrievarr vergisst Adresse, API-Key, Ergebnis, Verlauf und Wartezeiten. Nur die Zahl der letzten Suchen bleibt, damit die Limits auch für eine neue Verbindung gelten. Bis zu 24 Stunden lang zählen sie auch für andere verbundene Apps derselben Art. In der App selbst ändert sich nichts.',
    'Retrievarr forgets the address, the API key, the result, the history and the waiting times. Only the number of recent searches stays, so that the limits also hold for a new connection. For up to 24 hours, they also count for other connected apps of the same kind. Nothing changes in the app itself.',
  ],
  nowOff: ['Die Suche ist jetzt aus', 'Searching is off now'],
  nowOffText: [
    (name) => `„${name}“ hat eine neue Adresse. Sieh dir erst auf der Übersicht an, was dort gesucht würde, und schalte die Suche dann wieder ein.`,
    (name) => `“${name}” has a new address. First look at the overview to see what would be searched there, and then switch searching on again.`,
  ],
  keyStored: ['API-Key verschlüsselt hinterlegt', 'API key stored encrypted'],
  noConnections: ['Noch keine Verbindung.', 'No connection yet.'],
  app: ['App', 'App'],
  name: ['Name', 'Name'],
  address: ['Adresse', 'Address'],
  addressHint: [
    'Mit Port, so wie du die App im Browser öffnest. Läuft Retrievarr in Docker, nimm die IP-Adresse des Servers, nicht localhost und keinen Containernamen. Läuft sie auf einem anderen Gerät, ist der API-Key ohne https:// bei jeder Anfrage an die App im Netzwerk lesbar.',
    'With the port, the way you open the app in your browser. If Retrievarr runs in Docker, use the IP address of the server, not localhost and not the name of a container. If it runs on another device, the API key can be read in the network with every request to the app unless you use https://.',
  ],
  key: ['API-Key', 'API key'],
  keyHint: ['Steht in der App unter Einstellungen, Allgemein, Sicherheit. Er wird verschlüsselt gespeichert und nie wieder angezeigt.', 'You find it in the app under Settings, General, Security. It is stored encrypted and never shown again.'],
  keyKept: [
    'Leer lassen, um den hinterlegten Key zu behalten. Für eine neue Adresse muss er neu eingegeben werden, und die Suche ist danach erst einmal aus.',
    'Leave empty to keep the stored key. A new address needs the key again, and searching is off at first after that.',
  ],
  connect: ['Verbinden', 'Connect'],
  plain: [
    'Diese Seite ist nicht verschlüsselt. Wer im selben Netzwerk ist, könnte den API-Key mitlesen. Sicherer ist HTTPS.',
    'This page is not encrypted. Someone in the same network could read the API key. HTTPS is safer.',
  ],

  // Settings
  settingsWhy: [
    'Diese Werte gelten für jede verbundene App. Sie bestimmen, was gesucht wird, und wie schnell.',
    'These values apply to every connected app. They decide what is searched, and how fast.',
  ],
  limits: ['Grenzen', 'Limits'],
  perHour: ['Suchen pro Stunde', 'Searches per hour'],
  pace: [
    (perHour) => `${apart(perHour).exact ? '' : 'höchstens '}eine alle ${apart(perHour).minutes} Minuten`,
    (perHour) => `${apart(perHour).exact ? '' : 'at most '}one every ${apart(perHour).minutes} minutes`,
  ],
  perDay: ['Suchen in 24 Stunden', 'Searches in 24 hours'],
  perApp: [(max) => `Je App. Höchstens ${max}, damit die Indexer nicht überlastet werden.`, (max) => `Per app. At most ${max}, so that the indexers are not overloaded.`],
  maxQueue: ['Pause ab so vielen Downloads', 'Pause from this many downloads'],
  maxQueueHint: [
    'Gezählt wird in der Warteschlange der App: was Retrievarr gesucht hat, immer, alles andere nur, solange es lädt oder an der Reihe ist.',
    'Counted in the queue of the app: what Retrievarr has searched always counts, everything else only while it loads or is about to.',
  ],
  minFree: ['So viel Platz soll frei bleiben (GB)', 'Keep this much space free (GB)'],
  minFreeHint: [
    'Auf dem Laufwerk der Bibliothek, abzüglich aller Downloads, die noch kommen. Den Platz des Download-Clients kennt Retrievarr nicht. Mit 0 wird nichts geprüft.',
    'On the disk of the library, minus all downloads that are still to come. Retrievarr does not know the space of the download client. With 0, nothing is checked.',
  ],
  freshDays: ['Frisch Erschienenes ruhen lassen (Tage)', 'Leave new releases alone (days)'],
  freshDaysHint: ['So lange kümmern sich Radarr und Sonarr allein darum.', 'For this long, Radarr and Sonarr take care of them alone.'],
  seasonFrom: ['Ganze Staffel suchen ab (Folgen)', 'Search the whole season from (episodes)'],
  seasonFromHint: [
    'Sind so viele Folgen einer Staffel offen, genügt eine einzige Suche. Ist an einer Staffel alles offen und jede Folge überwacht, reichen dafür schon zwei. Was noch zu neu ist, zählt dabei nicht als offen. Eine Datei mit mehreren Folgen zählt einmal. Specials und Anime bleiben einzeln, weil Sonarr dort ohnehin jede Folge abfragt.',
    'If this many episodes of a season are open, a single search is enough. If all of a season is open and every episode is monitored, two will do. What is still too new does not count as open. A file with several episodes counts once. Specials and anime stay single, because Sonarr asks for each of their episodes anyway.',
  ],
  weights: ['Anteile', 'Shares'],
  weightsWhy: [
    'So verteilen sich die Suchen auf die Gründe. 0 schaltet einen Grund ab.',
    'This is how the searches are divided between the reasons. 0 switches a reason off.',
  ],
  defaults: ['Voreinstellung einsetzen', 'Use defaults'],

  // Account
  signedInAs: [(name) => `Angemeldet als ${name}`, (name) => `Signed in as ${name}`],
  language: ['Sprache', 'Language'],
  password: ['Passwort ändern', 'Change password'],
  currentPassword: ['Bisheriges Passwort', 'Current password'],
  newPassword: ['Neues Passwort', 'New password'],
  newPasswordHint: ['12 bis 200 Zeichen.', '12 to 200 characters.'],
  repeatPassword: ['Neues Passwort wiederholen', 'Repeat new password'],
  wrongPassword: ['Das bisherige Passwort stimmt nicht.', 'The current password is wrong.'],
  passwordChanged: ['Geändert. Alle anderen Geräte wurden abgemeldet.', 'Changed. All other devices were signed out.'],
  devices: ['Geräte', 'Devices'],
  devicesText: ['Beendet jede Anmeldung, auch diese hier.', 'Ends every sign-in, this one included.'],
  logoutAll: ['Überall abmelden', 'Sign out everywhere'],
  events: ['Protokoll', 'Event list'],
  eventsWhy: [
    'Anmeldungen und Änderungen, die neuesten zuerst. Von jeder Art stehen hier höchstens 50. Ältere stehen nur im Log, also in der Ausgabe des Programms seit seinem letzten Start.',
    'Sign-ins and changes, newest first. At most 50 of each kind are shown here. Older ones are only in the log, that is in the output of the program since its last start.',
  ],
  time: ['Zeit', 'Time'],
  event: ['Ereignis', 'Event'],
  sender: ['Netzwerkadresse', 'Network address'],
  onServer: ['auf dem Server', 'on the server'],
  several: ['mehrere', 'several'],
  event_setup_done: ['Konto angelegt', 'Account created'],
  event_setup_failed: ['Falscher Einrichtungscode', 'Wrong setup code'],
  event_login_ok: ['Angemeldet', 'Signed in'],
  event_login_failed: ['Anmeldung fehlgeschlagen', 'Sign-in failed'],
  event_login_blocked: ['Zu viele Versuche, vorerst gesperrt', 'Too many attempts, blocked for now'],
  event_strangers_blocked: [
    'Zu viele Versuche von unbekannten Adressen, vorerst alle unbekannten gesperrt',
    'Too many attempts from unknown addresses, all unknown ones blocked for now',
  ],
  event_logout: ['Abgemeldet', 'Signed out'],
  event_logout_all: ['Überall abgemeldet', 'Signed out everywhere'],
  event_password_changed: ['Passwort geändert', 'Password changed'],
  event_password_failed: ['Passwort zur Bestätigung falsch eingegeben', 'Wrong password entered as a confirmation'],
  event_login_reset: ['Konto zurückgesetzt', 'Account reset'],
  event_connection_created: ['Verbindung hinzugefügt', 'Connection added'],
  event_connection_changed: ['Verbindung geändert', 'Connection changed'],
  event_connection_deleted: ['Verbindung gelöscht', 'Connection deleted'],
  event_contact_failed: ['Verbindung gescheitert', 'Connection failed'],
  event_search_on: ['Suche eingeschaltet', 'Searching switched on'],
  event_search_off: ['Suche ausgeschaltet', 'Searching switched off'],
  event_search_stopped: ['Notstopp ausgelöst', 'Emergency stop pressed'],
  event_search_resumed: ['Notstopp aufgehoben', 'Emergency stop lifted'],
  event_waits_reset: ['Wartezeiten neu begonnen', 'Waiting times started anew'],
  event_files_accepted: ['Verschwundene Dateien bestätigt', 'Vanished files confirmed'],
  event_settings_changed: ['Einstellungen geändert', 'Settings changed'],
});
