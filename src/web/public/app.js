/** The program in the browser: eight pages that show what the server sends. All decisions are made there. */
import { call, dropToken, el, field, form, keepToken, language, languageSwitch, Problem, problemText, readableOnTheWay, RETURNED, run, runConfirmed, STOP_FAILED, whileBusy } from './shared.js';
import { ago, APP, day, moment, number, percent, t } from './words.js';

/** @import { OutputOf } from '../../shared/protocol.ts' */
/** @import { Child } from './shared.js' */
/** @typedef {OutputOf<'overview'>} Overview */
/** @typedef {Overview['connections'][number]} App */
/** @typedef {OutputOf<'plan'>['rows'][number]} Planned */
/** @typedef {OutputOf<'history'>['rows'][number]} Past */
/** @typedef {OutputOf<'findings'>['rows'][number]} Finding */
/** @typedef {OutputOf<'hints'>['hints'][number]} Hint */

const REASONS = /** @type {const} */ (['violates', 'missing', 'quality', 'score']);
const PAGES = { overview, plan, history: past, open, hints, connections, settings, account };
/** @typedef {keyof typeof PAGES} PageName */
/**
 * What a page function gets to know about the visit it belongs to.
 * @typedef {object} Visit
 * @property {URLSearchParams} query
 * @property {() => boolean} isCurrent False once another page has been opened
 * @property {(slowly?: boolean) => void} again Shows the page once more in a moment, because something is still going on
 */
/** Pages on which nobody types anything. They can be loaded again at any time. @type {readonly PageName[]} */
const WITHOUT_FIELDS = ['overview', 'plan', 'history', 'hints', 'connections'];

// ---------------------------------------------------------------- frame

const main = el('main', { id: 'content' });
const state = el('div', { class: 'state' });
/** Not in there, because every new look at the server fills that again. This has to stay until the stop got through. */
const stopFailure = el('p', { class: 'status bad', role: 'status' });
const links = el(
  'nav',
  { id: 'menu', 'aria-label': t('menu') },
  /** @type {PageName[]} */ (Object.keys(PAGES)).map((name) => el('a', { href: `#/${name}`, onclick: reopen }, t(name))),
);
const menuButton = el('button', { class: 'menu-button', 'aria-expanded': 'false', 'aria-controls': 'menu', onclick: () => toggleMenu() }, t('menu'));

/** @param {boolean} [show] */
function toggleMenu(show = menuButton.getAttribute('aria-expanded') === 'false') {
  menuButton.setAttribute('aria-expanded', String(show));
}

/** For the page that is already open: its address stays the same, so the browser would do nothing. @param {Event} event */
function reopen(event) {
  if (/** @type {HTMLAnchorElement} */ (event.currentTarget).hash !== location.hash) return;
  toggleMenu(false);
  void show();
}

/** Whether anything is searched, and the way to end that at once. On every page. @param {Overview | null} now Null if nobody knows */
function showState(now) {
  const name = !now ? 'unknown' : now.stopped ? 'stopped' : now.connections.some(({ search }) => search.active) ? 'on' : 'off';
  // Either way, nothing is searched any more.
  if (name === 'stopped' || name === 'off') stopFailure.textContent = '';
  const isLost = now !== null && now.stopped && !now.stopStored;
  if (state.classList.contains(name) && state.classList.contains('lost') === isLost) return;
  state.setAttribute('class', `state ${name}${isLost ? ' lost' : ''}`);
  fill(
    state,
    el('p', { class: 'sign' }, t(`search_${name}`)),
    isLost && el('p', {}, t('stopNotStored')),
    // Also if nobody knows: whoever is worried should not have to look for it.
    (name === 'on' || name === 'unknown') && el('button', { class: 'danger', onclick: attempt(stopEverything) }, t('emergencyStop')),
    name === 'stopped' && el('button', { class: 'primary', onclick: attempt(async () => resume(await look())) }, t('resume')),
  );
}

const showStopFailure = () => void (stopFailure.textContent = problemText(new Problem('stop_failed')));

async function stopEverything() {
  stopFailure.textContent = '';
  try {
    const { changed } = await run('search.stop');
    // Only Retrievarr itself answers like this.
    if (typeof changed !== 'boolean') throw new Problem('offline');
  } catch (error) {
    // Another device may have been faster.
    if (state.classList.contains('stopped') || state.classList.contains('off')) return;
    showStopFailure();
    if (error instanceof Problem && error.code === 'login_required') sessionStorage.setItem(STOP_FAILED, 'yes');
    return;
  }
  await refresh().catch(() => undefined);
  if (state.classList.contains('unknown')) state.append(el('p', {}, t('stopArrived')));
  state.querySelector('button')?.focus();
}

/** @param {Overview} now */
function resume({ connections: apps }) {
  const names = apps.filter(({ search }) => search.active).map(({ connection }) => connection.name);
  ask(t('resumeQuestion'), {
    fields: [el('p', {}, t(names.length > 0 ? 'resumeText' : 'resumeNothing', names)), passwordField()],
    button: t('resume'),
    send: ({ password = '' }) => runConfirmed('search.resume', password, {}),
  });
}

/** Counts the looks at the server, and which of them is shown. A slow answer from before a stop must not hide it again. */
let [looks, shown] = [0, 0];

/** What almost every page needs first. */
async function look() {
  const turn = ++looks;
  /** @type {Overview | null} */
  let now = null;
  try {
    return (now = await run('overview'));
  } finally {
    if (turn > shown) {
      shown = turn;
      showState(now);
    }
  }
}

/** If this fails, the login still counts on the server, so it must not look as if it were over. */
async function signOut() {
  await call('logout');
  dropToken();
  location.replace('/login');
}

document.body.append(
  el(
    'div',
    { class: 'side' },
    el('p', { class: 'brand' }, el('img', { src: '/logo.svg', alt: '', width: 28, height: 28 }), 'Retrievarr'),
    menuButton,
    state,
    stopFailure,
    links,
    el('div', { class: 'side-end' }, el('button', { class: 'quiet', onclick: attempt(signOut) }, t('logout'))),
  ),
  main,
);
// The stop did not get through before the login, so it is still to be done.
if (sessionStorage.getItem(STOP_FAILED)) showStopFailure();
sessionStorage.removeItem(STOP_FAILED);

/** Counts opened pages. What belongs to an earlier one must not change the page that is open now. */
let visits = 0;
/** Counts how often a page was filled, so that a slow answer cannot replace a newer one. */
let turns = 0;
/** Someone has loaded more of a list. To load the page again would throw them back to its beginning. */
let grown = false;
/** When a list last had to start again, and on which visit. Pages look again by themselves, and the note about that must not vanish at once. */
let renewal = { visit: 0, at: 0 };
const wasRenewed = () => renewal.visit === visits && Date.now() - renewal.at < LATER;
let opened = /** @type {PageName} */ ('overview');
/** Milliseconds until a page looks again: while a check is running, and while searches are switched on. */
const [SOON, LATER] = [1500, 10_000];

/** @param {{ stay?: boolean }} [options] stay: same page again, without scrolling or moving the focus */
async function show({ stay = false } = {}) {
  if (!stay) {
    visits++;
    failures.clear();
  }
  grown = false;
  const [visit, turn] = [visits, ++turns];
  const isCurrent = () => visit === visits;
  const again = (slowly = false) =>
    void setTimeout(() => {
      // Nobody is looking at a hidden page. As soon as it appears, it is loaded again anyway.
      if (!isCurrent() || turn !== turns) return;
      // The list may turn out not to be longer after all, also while nobody is looking.
      if (slowly && grown) again(true);
      else if (!slowly || document.visibilityState === 'visible') void show({ stay: true });
    }, slowly ? LATER : SOON);
  const [path = '', query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const name = /** @type {PageName} */ (Object.hasOwn(PAGES, path) ? path : 'overview');
  opened = name;
  for (const link of links.querySelectorAll('a')) {
    if (link.hash === `#/${name}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  main.setAttribute('aria-busy', 'true');
  /** @type {Child[]} */
  let content;
  let isBroken = false;
  try {
    content = await PAGES[name]({ query: new URLSearchParams(query), isCurrent, again });
  } catch (error) {
    isBroken = true;
    // Many leave this page open to keep an eye on the searches.
    if (name === 'overview') again(true);
    content = [heading(t(name)), notice(problemText(error)), el('button', { onclick: () => show({ stay: true }) }, t('retry'))];
  }
  if (turn !== turns) return;
  main.removeAttribute('aria-busy');
  // Someone was faster and has loaded more of the list in the meantime.
  if (stay && grown) return;
  document.title = `${t(name)} · Retrievarr`;
  const fresh = el('div', {}, content);
  if (stay) return renew(fresh, isBroken);
  main.replaceChildren(...fresh.childNodes);
  window.scrollTo(0, 0);
  focusTop();
}

const focusTop = () => main.querySelector('h1')?.focus({ preventScroll: true });

/** After a change: at least the state next to the menu, and the page itself if nobody can lose anything by that. */
const refresh = () => (WITHOUT_FIELDS.includes(opened) && !grown ? show({ stay: true }) : look());

/** Names something on the page by its card, its text and where it leads. @param {Element} node */
const placeOf = (node) => {
  const card = node.closest('section');
  // Two apps may have the same name.
  return [card?.dataset.app ?? card?.querySelector('h2')?.textContent, node.tagName, node.id, node.getAttribute('href'), node.textContent].join('|');
};
/** @param {HTMLElement} where @param {string | null} place @returns {HTMLElement | undefined} */
const findPlace = (where, place) =>
  /** @type {HTMLElement[]} */ ([...where.querySelectorAll('a, button, input, select, summary')]).find((node) => placeOf(node) === place);

/**
 * The same page with new content. If nothing has changed, everything stays as it is. Otherwise opened
 * details and the focus move to their counterparts, so that nobody is thrown back to the top.
 * @param {HTMLElement} fresh
 * @param {boolean} isBroken Only says that nothing could be loaded. The buttons will be back.
 */
function renew(fresh, isBroken) {
  const details = main.querySelectorAll('details');
  fresh.querySelectorAll('details').forEach((node, index) => {
    node.open = details[index]?.open ?? false;
  });
  for (const [place, text] of failures) {
    const button = findPlace(fresh, place);
    if (button) button.after(failureText(text));
    else if (!isBroken) failures.delete(place);
  }
  const [before, after] = [[...main.childNodes], [...fresh.childNodes]];
  if (before.length === after.length && before.every((node, index) => node.isEqualNode(after[index] ?? null))) return;
  const focused = main.contains(document.activeElement) ? document.activeElement : null;
  const place = focused && placeOf(focused);
  main.replaceChildren(...after);
  if (!focused) return;
  findPlace(main, place)?.focus({ preventScroll: true });
  if (document.activeElement === document.body) focusTop();
}

window.addEventListener('hashchange', () => {
  toggleMenu(false);
  void show();
});

/** A tab that was left open for hours would still show the state of the morning. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refresh().catch(() => undefined);
});

// ---------------------------------------------------------------- small parts

/** @param {string} text @param {...Child} more */
const heading = (text, ...more) => el('div', { class: 'heading' }, el('h1', { tabindex: -1 }, text), ...more);
/** @param {...Child} text */
const notice = (...text) => el('p', { class: 'notice' }, ...text);
/** @param {string} page @param {Record<string, string>} query */
const linkTo = (page, query) => `#/${page}?${new URLSearchParams(query)}`;
/** Replaces everything inside of an element. @param {HTMLElement} node @param {...(Child | Child[])} children */
const fill = (node, ...children) => node.replaceChildren(...el('div', {}, ...children).childNodes);
/** A coloured mark and the name. The text itself never carries the colour. @param {typeof REASONS[number] | 'locked' | 'upcoming' | 'settled'} name @param {Child} [text] */
const label = (name, text = t(name)) => el('span', { class: 'label' }, el('span', { class: `dot ${name}`, 'aria-hidden': 'true' }), el('span', {}, text));
/** @param {number} n */
const two = (n) => String(n).padStart(2, '0');

/** @param {number | null} season @param {readonly number[]} episodes */
const episodeCode = (season, episodes) => `S${two(season ?? 0)}${episodes.map((episode) => `E${two(episode)}`).join('')}`;

/** What a search is for, next to the title. @param {{ scope: string, season: number | null, episodes: readonly number[] }} search */
const partOf = ({ scope, season, episodes }) =>
  scope === 'season' ? `${t('season', season)}, ${t('wholeSeason', episodes.length)}` : scope === 'episode' ? episodeCode(season, episodes) : '';

/** For everything that a stolen login alone must not be enough for. */
const passwordField = () => field(t('yourPassword'), { name: 'password', type: 'password', autocomplete: 'current-password' }, t('passwordWhy'));

/** @typedef {'title' | 'reason' | 'current' | 'lastSearch' | 'released' | 'unheard' | 'audio' | 'event' | 'time' | 'sender' | 'result'} Column */
/** @param {readonly Column[]} columns @param {HTMLElement[] | HTMLElement} rows */
const table = (columns, rows) =>
  el('table', { class: 'wide' }, el('thead', {}, el('tr', {}, columns.map((name) => el('th', { scope: 'col' }, t(name))))), rows instanceof Array ? el('tbody', {}, rows) : rows);
/** The first column, with something less important below. @param {Child} text @param {Child} [below] */
const first = (text, below) => el('th', { scope: 'row' }, text, below && el('span', { class: 'soft' }, below));
/** The column name shows on small screens, where the table has no head. @param {Column} column @param {...Child} content */
const cell = (column, ...content) => el('td', { 'data-label': t(column) }, el('div', {}, ...content));
/** @param {Child} text */
const second = (text) => el('span', { class: 'second' }, text);

/**
 * What went wrong, by the place of the button. A page that looks again by itself would otherwise take the
 * message away before anyone has read it. It stays until the button is pressed again or another page is opened.
 * @type {Map<string, string>}
 */
const failures = new Map();
/** @param {string} text */
const failureText = (text) => el('p', { class: 'status bad', role: 'status' }, text);

/** For buttons outside of a form: what goes wrong is shown next to the button. @param {() => Promise<unknown>} work */
function attempt(work) {
  return (/** @type {Event} */ event) => {
  const button = /** @type {HTMLButtonElement} */ (event.currentTarget);
  const place = placeOf(button);
  const [visit, isOnPage] = [visits, main.contains(button)];
  failures.delete(place);
  button.parentElement?.querySelector('.status')?.remove();
  void whileBusy(button, async () => {
    try {
      await work();
    } catch (error) {
      const text = problemText(error);
      // The page may have been filled again while this was going on, or not have the button at the moment.
      if (isOnPage && visit === visits) failures.set(place, text);
      const shown = button.isConnected ? button : findPlace(main, place);
      shown?.after(failureText(text));
    }
  });
  };
}

/** @param {App} app */
const isBusy = ({ scan }) => scan.state === 'waiting' || scan.state === 'running';

/** Instead of a list, as long as the app was never read completely. @param {App} app @param {Visit['again']} again */
function noResult(app, again) {
  if (isBusy(app)) again();
  return notice(t(app.scan.error ? /** @type {const} */ (`error_${app.scan.error}`) : 'noResultYet'));
}

/** @param {App[]} apps @param {URLSearchParams} query */
const chosenApp = (apps, query) => apps.find(({ connection }) => connection.id === query.get('app')) ?? apps[0];

/** Links to choose between the connected apps. Not needed for a single one. @param {App[]} apps @param {App} chosen @param {string} page */
const appTabs = (apps, chosen, page) =>
  apps.length > 1 &&
  el(
    'nav',
    { class: 'tabs', 'aria-label': t('app') },
    apps.map(({ connection: { id, name } }) =>
      el('a', { href: linkTo(page, { app: id }), 'aria-current': id === chosen.connection.id && 'page' }, name),
    ),
  );

const firstSteps = () =>
  el('section', { class: 'card start' }, el('h2', {}, t('welcome')), el('p', { class: 'soft' }, t('welcomeText')), el('button', { class: 'primary', onclick: () => editConnection(null) }, t('addConnection')));

/**
 * Loads page after page into a list. If the list has changed in the meantime, the next page does not fit
 * behind the ones before: entries would be missing or appear twice. Then it starts again.
 * @template T
 * @template {{ rows: T[], total: number, pageSize: number, mark: string }} P
 * @param {(page: number) => Promise<P>} load
 * @param {(row: P['rows'][number]) => void} add
 * @param {() => Promise<void>} restart
 */
async function pager(load, add, restart) {
  let page = 0;
  /** @param {P} answer */
  const append = ({ rows, total, pageSize }) => {
    rows.forEach(add);
    page += 1;
    button.hidden = page * pageSize >= total;
  };
  const next = async () => {
    const turn = turns;
    grown = true;
    try {
      const answer = await load(page + 1);
      if (turn !== turns) return;
      if (answer.mark === first.mark) append(answer);
      else {
        // The note counts from the moment it can be read, however long the new start takes.
        renewal = { visit: visits, at: Number.POSITIVE_INFINITY };
        await restart().finally(() => (renewal.at = Date.now()));
        page = 1;
      }
    } finally {
      // By now, another page may be open, or the same one filled anew, with a list of its own.
      if (turn === turns) grown = page > 1;
    }
  };
  const button = el('button', { onclick: attempt(next) }, t('more'));
  const first = await load(1);
  append(first);
  return { first, button };
}

// ---------------------------------------------------------------- overview

/** @param {Visit} visit */
async function overview({ again }) {
  const now = await look();
  const { connections: apps, stopped } = now;
  if (apps.length === 0) {
    // The first app may be added on another device.
    again(true);
    return [heading(t('overview')), firstSteps()];
  }
  const { hints: found } = await run('hints');
  const busy = apps.some(isBusy);
  const active = apps.some(({ search }) => search.active);
  // Also if nothing is searched: someone may be switching that on elsewhere.
  again(!busy);
  const check = async () => {
    await run('scan.start');
    await show({ stay: true });
  };
  return [
    heading(t('overview'), el('button', { class: 'primary', disabled: busy, onclick: attempt(check) }, t(busy ? 'scan_running' : 'checkNow'))),
    stopped ? notice(t('stoppedWhy')) : !active && el('p', { class: 'lead' }, t('dryRunWhy')),
    ...apps.map((app) => appCard(app, now)),
    found.length > 0 && el('p', {}, el('a', { href: '#/hints' }, t('hintsFound', found.length))),
  ];
}

/** @param {App} app @param {Overview} now */
function appCard(app, now) {
  const { connection: { id, name, kind }, scan, appVersion, totals, plan: planned } = app;
  return el(
    'section',
    { class: 'card', 'data-app': id },
    el('header', {}, el('h2', {}, name), el('p', { class: 'soft' }, [APP[kind], appVersion].filter(Boolean).join(' '), ' · ', scanState(scan))),
    scan.error && notice(t(/** @type {const} */ (`error_${scan.error}`)), scan.checkedAt !== null && ` ${t('olderResult', scan.checkedAt)}`),
    app.search.lost > 0 && lossView(app),
    searchView(app, now),
    totals && planned && totalsView(id, kind, totals, planned, budget(now)),
  );
}

/** So many searches a day are possible at most. @param {Overview} now */
const budget = ({ perHour, perDay }) => Math.min(perDay, perHour * 24);

/** Also after a stop, an app brings to an end what it has begun. @param {App} app @param {Overview} now */
const isGoingOn = ({ search }, { stopped }) => search.now !== null || (search.active && !stopped);

/** Many files have vanished at once. @param {App} app */
function lossView({ connection: { id, name, kind }, search: { lost } }) {
  const accept = () =>
    ask(t('acceptLossQuestion'), {
      fields: [el('p', {}, t('acceptLossText', APP[kind], lost)), passwordField()],
      button: t('acceptLossButton'),
      danger: true,
      send: ({ password = '' }) => runConfirmed('files.accept', password, { connection: id, lost }),
    });
  return el('div', { class: 'notice' }, el('p', {}, t('lost', APP[kind], lost)), el('button', { onclick: accept, 'aria-label': `${t('acceptLoss')}: ${name}` }, t('acceptLoss')));
}

/** What the searches of an app are doing, and the switch for them. @param {App} app @param {Overview} now */
function searchView(app, now) {
  const { connection, search, totals } = app;
  const { active, state, used, lately, skipped } = search;
  const switchOff = async () => {
    await run('search.off', { connection: connection.id });
    await show({ stay: true });
  };
  const sign = !active ? 'off' : now.stopped ? 'stopped' : state === 'paused' ? 'paused' : 'on';
  return el(
    'div',
    { class: `search ${sign}` },
    el(
      'div',
      {},
      el('p', { class: 'sign' }, searchText(app, now)),
      skipped && el('p', { class: 'soft' }, t(skipped.code === 'no_space' ? 'skippedNoSpace' : 'skippedNoFolder', APP[connection.kind], skipped.found, skipped.limit), changeLimit(skipped)),
      (active || used.day > 0) && el('p', { class: 'soft' }, t('used', used.hour, now.perHour, used.day, now.perDay)),
      lately.searches > 0 && el('p', { class: 'soft' }, t('lately', lately.searches, lately.grabbed)),
    ),
    active
      ? el('button', { onclick: attempt(switchOff) }, t('searchOff'))
      : el('button', { disabled: !totals, onclick: () => switchOn(app, now) }, t('searchOn')),
  );
}

/** @param {{ limit: number | null }} pause @returns {Child[]} */
const changeLimit = ({ limit }) => (limit === null ? [] : [' ', el('a', { href: '#/settings' }, t('changeLimit'))]);

/** One sentence that says what goes on, or why nothing does. @param {App} app @param {Overview} now @returns {Child[]} */
function searchText({ connection: { kind }, scan, search: { active, state, now, next, pause }, plan: planned }, { stopped }) {
  const why = pause && [
    t(/** @type {const} */ (`pause_${pause.code}`), APP[kind], pause.found, pause.limit),
    pause.error && ` ${t(/** @type {const} */ (`error_${pause.error}`))}`,
    // For this one, waiting does not help.
    next !== null && pause.code !== 'files_lost' && ` ${t('nextTry', next)}`,
    ...changeLimit(pause),
  ];
  // Also after switching off: what an app has begun, it brings to an end.
  if (state === 'searching') return [t('searching', [now?.title, now && partOf(now)].filter(Boolean).join(', ')), ...(why ? [' ', ...why] : [])];
  if (!active) return [t('isOff')];
  if (stopped) return [t('isStopped')];
  if (why) return why;
  if (state === 'idle') return [t('nothingDue'), planned?.nextDue && ` ${t('continues', planned.nextDue)} ${t('searchedLately')}`];
  if (scan.checkedAt === null) return [`${t('scan_waiting')}.`];
  return [next === null ? t('startsSoon') : t('nextSearch', next)];
}

/** Nobody should start this without knowing what it means. @param {App} app @param {Overview} now */
function switchOn({ connection: { id, name, kind }, recycleBin, plan: planned }, now) {
  ask(t('switchOnQuestion', name), {
    fields: [
      el('p', {}, t('switchOnText', APP[kind], now.perHour, now.perDay)),
      planned && el('p', {}, dueText(planned, budget(now))),
      el('p', {}, t('switchOnOthers')),
      now.stopped && el('p', {}, t('switchOnStopped')),
      !recycleBin &&
        el(
          'div',
          { class: 'notice' },
          el('p', {}, t('noBin', APP[kind])),
          el('label', { class: 'choice' }, el('input', { type: 'checkbox', name: 'withoutRecycleBin', required: true }), t('withoutBin')),
        ),
      passwordField(),
    ],
    button: t('switchOn'),
    send: ({ password = '', withoutRecycleBin }) => runConfirmed('search.on', password, { connection: id, withoutRecycleBin: withoutRecycleBin === 'on' }),
  });
}

/** How much is to be done now, and how much later. @param {NonNullable<App['plan']>} planned @param {number} perDay */
const dueText = ({ due, loading, waiting, days, nextDue }, perDay) =>
  [
    due > 0 ? t('due', due, perDay, days) : t('nothingDue'),
    loading > 0 && t('alsoLoading', loading),
    waiting > 0 && nextDue !== null && t('alsoWaiting', waiting, nextDue, due > 0),
  ]
    .filter(Boolean)
    .join(' ');

/** @param {App['scan']} scan */
function scanState({ state, checkedAt }) {
  if (state === 'done' && checkedAt !== null) return t('scan_done', checkedAt);
  return t(state === 'done' ? 'scan_waiting' : /** @type {const} */ (`scan_${state}`));
}

/**
 * @param {string} id
 * @param {'radarr' | 'sonarr'} kind
 * @param {NonNullable<App['totals']>} totals
 * @param {NonNullable<App['plan']>} planned
 * @param {number} perDay
 */
function totalsView(id, kind, { monitored, settled, locked, upcoming, reasons, fresh }, planned, perDay) {
  const open = REASONS.reduce((sum, reason) => sum + reasons[reason], 0);
  const parts = [
    ...REASONS.map((name) => ({ name, count: reasons[name], href: linkTo('open', { app: id, reason: name }) })),
    { name: /** @type {const} */ ('locked'), count: locked, href: '#/hints' },
    { name: /** @type {const} */ ('upcoming'), count: upcoming, href: null },
    { name: /** @type {const} */ ('settled'), count: settled, href: null },
  ].filter(({ count }) => count > 0);

  /** Pointing at a part or a line puts the others into the background. @param {string | null} name */
  const spotlight = (name) => {
    for (const node of [...bar.children, ...legend.rows]) {
      node.classList.toggle('dim', name !== null && /** @type {HTMLElement} */ (node).dataset.part !== name);
    }
  };
  /** @param {string} name */
  const pointed = (name) => ({ 'data-part': name, onpointerenter: () => spotlight(name), onpointerleave: () => spotlight(null) });

  const summary = parts.map(({ name, count }) => `${t(name)}: ${number(count)} (${percent(count, monitored)})`).join(', ');
  const bar = el(
    'div',
    { class: 'bar', role: 'img', 'aria-label': summary },
    parts.map(({ name, count }) => {
      const part = el('span', { class: name, title: `${t(name)}: ${number(count)} (${percent(count, monitored)})`, ...pointed(name) });
      part.style.flexGrow = String(count);
      return part;
    }),
  );
  const legend = el(
    'table',
    { class: 'legend' },
    parts.map(({ name, count, href }) =>
      el(
        'tr',
        { ...pointed(name), onfocusin: () => spotlight(name), onfocusout: () => spotlight(null) },
        el('th', { scope: 'row' }, label(name, href ? el('a', { href }, t(name)) : t(name))),
        el('td', {}, number(count)),
        el('td', { class: 'soft' }, percent(count, monitored)),
      ),
    ),
  );
  return el(
    'div',
    {},
    el('p', { class: 'figure' }, open > 0 ? t('openOf', kind, open, monitored) : t('nothingOpen', kind, monitored)),
    bar,
    legend,
    el(
      'p',
      { class: 'soft' },
      `${dueText(planned, perDay)} `,
      fresh > 0 && `${t('fresh', kind, fresh)} `,
      planned.due + planned.loading + planned.waiting > 0 && el('a', { href: linkTo('plan', { app: id }) }, t('showPlan')),
    ),
  );
}

// ---------------------------------------------------------------- up next

/** @param {Visit} visit */
async function plan({ query, again }) {
  const now = await look();
  const app = chosenApp(now.connections, query);
  if (!app) return [heading(t('plan')), firstSteps()];
  const runs = app.search.active && !now.stopped;
  const top = [heading(t('plan')), el('p', { class: 'lead' }, t(runs ? 'planWhy' : 'planWhyOff')), appTabs(now.connections, app, 'plan')];
  const planned = app.plan;
  if (!planned) return [...top, noResult(app, again)];
  if (isGoingOn(app, now)) again(true);
  const { id, name, kind } = app.connection;
  const startAnew = () =>
    ask(t('resetWaitsQuestion', name), {
      fields: [el('p', {}, t('resetWaitsText'))],
      button: t('resetWaits'),
      send: async () => {
        await run('waits.reset', { connection: id });
        // Every date in the list is an old one now, so it starts again, however long it was.
        grown = false;
      },
    });

  const results = el('div', { class: 'results' });
  /** @returns {Promise<void>} */
  const load = async () => {
    const list = el('div', { class: 'days' });
    /** @type {HTMLOListElement | undefined} */
    let rows;
    /** @type {number | 'loads' | 'waits'} */
    let current = 0;
    /** What stands above a part of the list. @param {typeof current} part @returns {Child[]} */
    const headOf = (part) => {
      if (part === 'loads') return [el('h2', {}, t('loads')), el('p', { class: 'soft' }, t('loadsWhy', APP[kind]))];
      if (part !== 'waits') return [el('h2', {}, t('dayNumber', part))];
      const head = el('div', { class: 'heading' }, el('h2', {}, t('waits')), el('button', { onclick: startAnew }, t('resetWaits')));
      return [head, el('p', { class: 'soft' }, t('waitsWhy'))];
    };
    const { first, button } = await pager(
      (page) => run('plan', { connection: id, page }),
      (search) => {
        const part = search.loading ? 'loads' : (search.day ?? 'waits');
        if (part !== current || !rows) {
          current = part;
          rows = el('ol', { start: search.position });
          list.append(el('section', {}, headOf(part), rows));
        }
        rows.append(planRow(search));
      },
      load,
    );
    const { total, due, perDay, days } = first;
    const summary = dueText({ ...planned, due, waiting: Math.max(total - due - planned.loading, 0), days }, perDay);
    fill(results, wasRenewed() && notice(t('renewed')), total > 0 ? [el('p', { class: 'soft' }, summary), list, button] : notice(t('planEmpty')));
  };
  await load();
  return [...top, results];
}

/** @param {Planned} search */
function planRow(search) {
  const { position, scope, title, reason, due, loading, lastSearch } = search;
  const isSeason = scope === 'season';
  // For a season, the search that lies back furthest counts, even if it was that of a single episode.
  const when = lastSearch === null ? t(isSeason ? 'someNeverSearched' : 'neverSearched') : t(isSeason ? 'oldestSearch' : 'searched', lastSearch);
  return el(
    'li',
    {},
    el('span', { class: 'position' }, position !== null && number(position)),
    el('span', { class: 'what' }, el('strong', {}, title), scope !== 'movie' && el('span', { class: 'soft' }, partOf(search))),
    el('span', { class: 'why' }, label(reason), el('span', { class: 'soft' }, whyText(search))),
    el('span', { class: 'when soft' }, loading ? t('inQueue') : position === null && due !== null ? t('from', due) : when),
  );
}

/** @param {Planned} search */
function whyText({ scope, reason, counts, quality, cutoff, score, minScore, targetScore }) {
  if (scope === 'season') {
    return REASONS.filter((name) => counts[name] > 0).map((name) => t(/** @type {const} */ (`some_${name}`), counts[name])).join(', ');
  }
  if (reason === 'violates') return t('whyViolates', score ?? 0, minScore);
  if (reason === 'missing') return t('whyMissing');
  if (reason === 'quality') return t('whyQuality', quality ?? '?', cutoff ?? '?');
  return t('whyScore', score ?? 0, targetScore);
}

// ---------------------------------------------------------------- history

/** @param {Visit} visit */
async function past({ query, again }) {
  const now = await look();
  const app = chosenApp(now.connections, query);
  if (!app) return [heading(t('history')), firstSteps()];
  if (isGoingOn(app, now)) again(true);
  const { id } = app.connection;
  const grabbed = query.get('only') === 'grabbed';
  const results = el('div', { class: 'results' });
  /** @returns {Promise<void>} */
  const load = async () => {
    const body = el('tbody');
    const { first: answer, button } = await pager(
      (page) => run('history', { connection: id, grabbed, page }),
      (row) => body.append(pastRow(row)),
      load,
    );
    const list = answer.total > 0 ? [table(['title', 'reason', 'time', 'result'], body), button] : notice(t(grabbed ? 'historyWithoutDownload' : 'historyEmpty'));
    fill(results, wasRenewed() && notice(t('renewed')), list);
  };
  await load();
  const onchange = () => void (location.hash = linkTo('history', { app: id, ...(grabbed ? {} : { only: 'grabbed' }) }));
  const filter = el('label', { class: 'choice' }, el('input', { type: 'checkbox', name: 'grabbed', checked: grabbed, onchange }), t('onlyGrabbed'));
  return [heading(t('history')), el('p', { class: 'lead' }, t('historyWhy')), appTabs(now.connections, app, 'history'), filter, results];
}

/** @param {Past} search */
function pastRow(search) {
  const { title, reason, at, outcome, grabbed } = search;
  const result = outcome === 'done' && grabbed !== null ? t('grabbed', grabbed) : t(/** @type {const} */ (`outcome_${outcome}`));
  return el('tr', {}, first(title, partOf(search)), cell('reason', label(reason)), cell('time', moment(at)), cell('result', result));
}

// ---------------------------------------------------------------- open items

/** @param {Visit} visit */
async function open({ query, isCurrent, again }) {
  const { connections: apps } = await look();
  const app = chosenApp(apps, query);
  if (!app) return [heading(t('open')), firstSteps()];
  const top = [heading(t('open')), el('p', { class: 'lead' }, t('openWhy')), appTabs(apps, app, 'open')];
  if (!app.totals) return [...top, noResult(app, again)];

  const { id: connection, kind } = app.connection;
  const isSeries = kind === 'sonarr';
  /** Read out after every search. The table is not part of it: nobody wants to hear all of its rows again. */
  const matches = el('p', { class: 'soft', role: 'status' });
  const results = el('div', { class: 'results' });

  const reasons = el(
    'select',
    { id: 'reason', onchange: () => load() },
    el('option', { value: '' }, t('allReasons')),
    REASONS.map((name) => el('option', { value: name, selected: query.get('reason') === name }, t(name))),
  );
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let typing;
  const oninput = () => {
    clearTimeout(typing);
    typing = setTimeout(() => load(), 250);
  };
  const search = el('input', { id: 'search', type: 'search', autocomplete: 'off', maxlength: 100, oninput });

  let latest = 0;
  /** @param {boolean} [renewed] @returns {Promise<void>} */
  async function load(renewed = false) {
    // A search starts with a short delay. By then, another page may be open.
    if (!isCurrent()) return;
    const mine = ++latest;
    const reason = REASONS.find((name) => name === reasons.value);
    const typed = search.value.trim();
    const wanted = { connection, ...(reason ? { reason } : {}), ...(typed ? { search: typed } : {}) };
    // Keeps the filter when the page is loaded again or left and reopened.
    history.replaceState(null, '', linkTo('open', { app: connection, ...(reason ? { reason } : {}) }));
    const body = el('tbody');
    try {
      const { first: answer, button } = await pager(
        (page) => run('findings', { ...wanted, page }),
        (row) => body.append(findingRow(row, isSeries)),
        // By now, another list with another filter may stand here. The old one starts nothing anew.
        async () => void (mine === latest && (await load(true))),
      );
      if (mine !== latest) return;
      matches.textContent = answer.total > 0 ? t('found', answer.total) : t('nothingFound');
      const list = table(['title', 'reason', 'current', 'lastSearch', 'released'], body);
      fill(results, renewed && notice(t('renewed')), answer.total > 0 && [list, button]);
    } catch (error) {
      if (mine !== latest) return;
      matches.textContent = '';
      fill(results, notice(problemText(error)));
    }
  }
  await load();
  return [
    ...top,
    el(
      'div',
      { class: 'filter' },
      el('div', { class: 'field' }, el('label', { for: 'reason' }, t('reason')), reasons),
      el('div', { class: 'field grow' }, el('label', { for: 'search' }, t('search')), search),
    ),
    matches,
    results,
  ];
}

/** @param {Finding} row @param {boolean} isSeries */
function findingRow({ title, season, episode, episodeTitle, reason, quality, score, lastSearch, due, loading, released, fresh }, isSeries) {
  const place = isSeries && `${episodeCode(season, episode === null ? [] : [episode])}${episodeTitle ? ` · ${episodeTitle}` : ''}`;
  const next = loading ? t('inQueue') : due !== null && due > Date.now() && t('againFrom', due);
  return el(
    'tr',
    {},
    first(title, place),
    cell('reason', label(reason)),
    cell('current', quality ?? '–', score !== null && second(t('scoreIs', score))),
    cell('lastSearch', lastSearch === null ? t('never') : ago(lastSearch), next && second(next)),
    cell('released', day(released), fresh && second(t('tooFresh'))),
  );
}

// ---------------------------------------------------------------- hints

/** @param {Visit} visit */
async function hints({ again }) {
  // In this order: a check that ends in between must not lead to a result without hints.
  const { connections: apps } = await look();
  const { hints: found } = await run('hints');
  if (apps.length === 0) return [heading(t('hints')), firstSteps()];
  /** @param {App} app */
  const hintsOf = (app) => {
    if (!app.totals) return noResult(app, again);
    const own = found.filter((hint) => hint.connection === app.connection.id);
    return own.length > 0 ? own.map((hint) => hintView(hint, APP[app.connection.kind])) : el('p', { class: 'soft' }, t('noHints'));
  };
  return [
    heading(t('hints')),
    el('p', { class: 'lead' }, t('hintsWhy')),
    ...apps.map((app) => el('section', { class: 'card', 'data-app': app.connection.id }, el('h2', {}, app.connection.name), hintsOf(app))),
  ];
}

/** @param {Hint} hint @param {string} app */
function hintView({ code, count, unchecked, profiles, examples }, app) {
  return el(
    'article',
    { class: 'hint-item' },
    el('h3', {}, t(code)),
    el('p', {}, t(`${code}_text`, app, count, profiles)),
    unchecked > 0 && el('p', {}, t('unchecked', unchecked)),
    el('p', { class: 'soft' }, t(`${code}_fix`, app)),
    examples.length > 0 &&
      el(
        'details',
        {},
        el('summary', {}, t('examples', examples.length, count)),
        table(
          ['title', 'unheard', 'audio'],
          examples.map(({ title, season, episode, unheard, audio }) => {
            const place = season !== null && episodeCode(season, episode === null ? [] : [episode]);
            return el('tr', {}, first(title, place), cell('unheard', unheard.join(', ')), cell('audio', audio));
          }),
        ),
      ),
  );
}

// ---------------------------------------------------------------- connections

/** @param {Visit} visit */
async function connections({ again }) {
  const { connections: apps } = await look();
  if (apps.some(isBusy)) again();
  return [
    heading(t('connections'), el('button', { class: 'primary', onclick: () => editConnection(null) }, t('addConnection'))),
    apps.length === 0 && el('p', { class: 'soft' }, t('noConnections')),
    ...apps.map(({ connection, scan }) =>
      el(
        'section',
        { class: 'card', 'data-app': connection.id },
        el('header', {}, el('h2', {}, connection.name), el('p', { class: 'soft' }, `${APP[connection.kind]} · ${scanState(scan)}`)),
        scan.error && notice(t(/** @type {const} */ (`error_${scan.error}`))),
        el('p', { class: 'address' }, connection.url),
        el('p', { class: 'soft' }, t('keyStored')),
        el(
          'div',
          { class: 'actions' },
          el('button', { onclick: () => editConnection(connection) }, t('edit')),
          el('button', { class: 'danger', onclick: () => removeConnection(connection) }, t('remove')),
        ),
      ),
    ),
  ];
}

/**
 * A window above the page. Escape and "cancel" close it, but not while something is being sent: that
 * cannot be taken back any more, so the window waits for the answer.
 * @typedef {(input: Record<string, string>) => Promise<void>} Send
 * @param {string} title
 * @param {(box: HTMLDialogElement, cancel: HTMLButtonElement, waiting: (send: Send) => Send) => Child[]} build
 */
function dialog(title, build) {
  let sending = false;
  const cancel = el('button', { type: 'button', onclick: () => box.close() }, t('cancel'));
  const box = el('dialog', {
    'aria-labelledby': 'dialog-title',
    oncancel: (/** @type {Event} */ event) => sending && event.preventDefault(),
    onclose: () => {
      box.remove();
      // The button that opened it may be gone by now.
      if (document.activeElement === document.body) focusTop();
    },
  });
  /** @param {boolean} on */
  const lock = (on) => {
    sending = cancel.disabled = on;
    box.setAttribute('closedby', on ? 'none' : 'closerequest');
  };
  box.append(el('h2', { id: 'dialog-title' }, title), ...el('div', {}, build(box, cancel, (send) => async (input) => {
    lock(true);
    try {
      await send(input);
    } finally {
      lock(false);
    }
  })).childNodes);
  document.body.append(box);
  box.showModal();
}

/**
 * Asks before something happens. If it goes wrong, the window stays and says why.
 * @param {string} title
 * @param {{ fields: Child[], button: string, danger?: boolean, send: (input: Record<string, string>) => Promise<unknown> }} options
 */
const ask = (title, { send, ...options }) =>
  dialog(title, (box, cancel, waiting) => [
    form({
      ...options,
      wrong: t('wrongConfirmation'),
      more: [cancel],
      send: waiting(async (input) => {
        await send(input);
        box.close();
        await refresh();
      }),
    }),
  ]);

/** Something that nobody should overlook. @param {string} title @param {string} text */
const tell = (title, text) =>
  dialog(title, (box) => [el('p', {}, text), el('div', { class: 'actions' }, el('button', { class: 'primary', onclick: () => box.close() }, t('understood')))]);

/** @param {App['connection'] | null} before */
function editConnection(before) {
  dialog(t(before ? 'editConnection' : 'addConnection'), (box, cancel, waiting) => {
    const kinds = /** @type {const} */ (['radarr', 'sonarr']);
    const name = field(t('name'), { name: 'name', value: before?.name ?? APP.radarr, maxlength: 40, autocomplete: 'off' });
    const nameInput = name.querySelector('input');
    /** Follows the chosen app as long as nobody has typed a name. @param {Event} event */
    const suggest = (event) => {
      const names = Object.values(APP);
      if (nameInput && names.includes(nameInput.value)) nameInput.value = APP[/** @type {'radarr'} */ (/** @type {HTMLInputElement} */ (event.target).value)];
    };
    return [
      form({
        fields: [
          !before &&
            el(
              'fieldset',
              { onchange: suggest },
              el('legend', {}, t('app')),
              kinds.map((kind) => el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'kind', value: kind, checked: kind === 'radarr' }), APP[kind])),
            ),
          name,
          field(t('address'), { name: 'url', value: before?.url, placeholder: '10.0.0.5:7878', maxlength: 200, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', inputmode: 'url' }, t('addressHint')),
          // Not a password field: there the browser would offer to fill in the password for this page.
          field(
            t('key'),
            { name: 'key', class: 'secret', required: !before, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: 128, 'data-1p-ignore': true, 'data-lpignore': 'true' },
            t(before ? 'keyKept' : 'keyHint'),
          ),
          readableOnTheWay() && el('p', { class: 'note' }, t('plain')),
        ],
        button: t(before ? 'save' : 'connect'),
        more: [cancel],
        send: waiting(async (input) => {
          const [chosen = '', url = '', key = ''] = [input.name, input.url, input.key].map((text) => text?.trim());
          let switchedOff = false;
          if (before) ({ switchedOff } = await run('connections.update', { id: before.id, name: chosen, url, ...(key ? { key } : {}) }));
          else {
            const { id } = await run('connections.create', { kind: input.kind === 'sonarr' ? 'sonarr' : 'radarr', name: chosen, url, key });
            // Some browsers close the window at a second Escape, whatever a page says. That means "cancel".
            if (!box.open) return void (await run('connections.delete', { id }));
          }
          box.close();
          if (switchedOff) tell(t('nowOff'), t('nowOffText', chosen));
          if (before || opened === 'connections' || opened === 'overview') await show({ stay: true });
          else location.hash = '#/overview';
        }),
      }),
    ];
  });
}

/** @param {App['connection']} connection */
function removeConnection({ id, name, url }) {
  ask(t('removeQuestion', name), {
    // Two apps may have the same name.
    fields: [el('p', { class: 'address' }, url), el('p', { class: 'soft' }, t('removeText'))],
    button: t('remove'),
    danger: true,
    send: () => run('connections.delete', { id }),
  });
}

// ---------------------------------------------------------------- settings

async function settings() {
  const [{ settings: now, defaults, limits }] = await Promise.all([run('settings.get'), look().catch(() => undefined)]);
  /** What these fields were filled with, to notice if something else is stored by now. */
  let known = JSON.stringify(now);
  const stored = async () => JSON.stringify((await run('settings.get')).settings);
  /** @param {string} name @param {string} label @param {number} value @param {{ min: number, max: number }} range @param {string} [hint] */
  const numberField = (name, label, value, { min, max }, hint) => field(label, { name, type: 'number', inputmode: 'numeric', value, min, max, step: 1 }, hint);

  const shares = REASONS.map((reason) => ({ reason, input: el('input', { id: `weight-${reason}`, name: reason, type: 'number', inputmode: 'numeric', required: true, value: now.weights[reason], ...limits.weight, step: 1, oninput: () => update() }), output: el('output', { for: `weight-${reason}` }) }));
  const update = () => {
    const sum = shares.reduce((total, { input }) => total + Number(input.value), 0);
    for (const { input, output } of shares) output.textContent = percent(Number(input.value), sum);
  };
  update();

  const node = form({
    fields: [
      el(
        'section',
        { class: 'card' },
        el('h2', {}, t('limits')),
        el(
          'div',
          { class: 'pairs' },
          numberField('perHour', t('perHour'), now.perHour, limits.perHour, t('perApp', limits.perHour.max)),
          numberField('perDay', t('perDay'), now.perDay, limits.perDay, t('perApp', limits.perDay.max)),
          numberField('maxQueue', t('maxQueue'), now.maxQueue, limits.maxQueue, t('maxQueueHint')),
          numberField('minFree', t('minFree'), now.minFree, limits.minFree, t('minFreeHint')),
          numberField('freshDays', t('freshDays'), now.freshDays, limits.freshDays, t('freshDaysHint')),
          numberField('seasonFrom', t('seasonFrom'), now.seasonFrom, limits.seasonFrom, t('seasonFromHint')),
        ),
      ),
      el(
        'section',
        { class: 'card' },
        el('h2', {}, t('weights')),
        el('p', { class: 'soft' }, t('weightsWhy')),
        el('div', { class: 'shares' }, shares.map(({ reason, input, output }) => el('div', {}, el('label', { for: input.id }, label(reason)), input, output))),
      ),
    ],
    button: t('save'),
    more: [
      el(
        'button',
        {
          type: 'button',
          onclick: () => {
            const { weights, ...rest } = defaults;
            for (const [name, value] of Object.entries({ ...rest, ...weights })) {
              /** @type {HTMLInputElement} */ (node.elements.namedItem(name)).value = String(value);
            }
            update();
            node.dispatchEvent(new Event('input'));
          },
        },
        t('defaults'),
      ),
    ],
    send: async ({ perHour, perDay, maxQueue, minFree, freshDays, seasonFrom, violates, missing, quality, score }) => {
      if ((await stored()) !== known) throw new Problem('settings_changed');
      await run('settings.set', {
        perHour: Number(perHour),
        perDay: Number(perDay),
        maxQueue: Number(maxQueue),
        minFree: Number(minFree),
        freshDays: Number(freshDays),
        seasonFrom: Number(seasonFrom),
        weights: { violates: Number(violates), missing: Number(missing), quality: Number(quality), score: Number(score) },
      });
      known = await stored();
      return t('saved');
    },
  });
  return [heading(t('settings')), el('p', { class: 'lead' }, t('settingsWhy')), node];
}

// ---------------------------------------------------------------- account

async function account() {
  // This page also works while the part that searches does not answer.
  const [{ name, version }, { events }] = await Promise.all([call('session'), call('events'), look().catch(() => undefined)]);
  const password = form({
    fields: [
      // Tells password managers which account this is about.
      el('input', { type: 'text', name: 'account', autocomplete: 'username', value: name, readonly: true, hidden: true }),
      field(t('currentPassword'), { name: 'current', type: 'password', autocomplete: 'current-password' }),
      field(t('newPassword'), { name: 'next', type: 'password', autocomplete: 'new-password', minlength: 12 }, t('newPasswordHint')),
      field(t('repeatPassword'), { name: 'repeat', type: 'password', autocomplete: 'new-password' }),
    ],
    button: t('save'),
    wrong: t('wrongPassword'),
    send: async ({ current, next, repeat }) => {
      if (next !== repeat) throw new Problem('different');
      const { token } = await call('password', { current, next });
      keepToken(token);
      password.reset();
      return t('passwordChanged');
    },
  });
  const signOutEverywhere = async () => {
    await call('logout-all');
    dropToken();
    location.replace('/login');
  };
  return [
    heading(t('account')),
    el('p', { class: 'lead' }, t('signedInAs', name), ` · Retrievarr ${version}`),
    el('section', { class: 'card' }, el('h2', {}, t('password')), password),
    el(
      'div',
      { class: 'pairs' },
      el('section', { class: 'card' }, el('h2', {}, t('devices')), el('p', { class: 'soft' }, t('devicesText')), el('button', { onclick: attempt(signOutEverywhere) }, t('logoutAll'))),
      el('section', { class: 'card' }, el('h2', {}, t('language')), el('p', { class: 'soft' }, language === 'de' ? 'Deutsch' : 'English'), languageSwitch({})),
    ),
    el(
      'section',
      { class: 'card' },
      el('h2', {}, t('events')),
      el('p', { class: 'soft' }, t('eventsWhy')),
      table(
        ['event', 'time', 'sender'],
        events.map((/** @type {{ at: number, event: 'login_ok' | 'strangers_blocked', address: string | null, detail: string | null }} */ { at, event, address, detail }) =>
          el('tr', {}, first(t(`event_${event}`), detail), cell('time', moment(at)), cell('sender', address ?? t(event === 'strangers_blocked' ? 'several' : 'onServer'))),
        ),
      ),
    ),
  ];
}

sessionStorage.removeItem(RETURNED);
await show({ stay: true });
