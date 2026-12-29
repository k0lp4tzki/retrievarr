/** Used by the login page and by the program: elements, requests, language and forms. */

/** @import { Command, InputOf, OutputOf } from '../../shared/protocol.ts' */

/** @typedef {Node | string | number | null | undefined | false} Child */

/**
 * Builds an element. Text always becomes a text node, so a title can never turn into markup.
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag
 * @param {Record<string, unknown>} [attributes] Names that start with "on" are event handlers.
 * @param {...(Child | Child[])} children
 * @returns {HTMLElementTagNameMap[T]}
 */
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), /** @type {EventListener} */ (value));
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children.flat()) {
    if (child !== null && child !== undefined && child !== false) node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

// ---------------------------------------------------------------- language

const LANGUAGE = 'retrievarr-language';

/** @type {'de' | 'en'} */
export const language =
  localStorage.getItem(LANGUAGE) === 'en' || (!localStorage.getItem(LANGUAGE) && !navigator.language.startsWith('de'))
    ? 'en'
    : 'de';
document.documentElement.lang = language;

/** @typedef {string | ((...values: any[]) => string)} Word */

/**
 * German and English stand side by side, so that no text can exist in one language only.
 * @template {Record<string, [Word, Word]>} W
 * @param {W} words
 * @returns {(key: keyof W, ...values: unknown[]) => string}
 */
export function translator(words) {
  return (key, ...values) => {
    const word = words[key]?.[language === 'de' ? 0 : 1] ?? String(key);
    return typeof word === 'function' ? word(...values) : word;
  };
}

/** @param {{ class?: string }} attributes */
export function languageSwitch(attributes) {
  const other = language === 'de' ? 'en' : 'de';
  const change = () => {
    localStorage.setItem(LANGUAGE, other);
    location.reload();
  };
  return el('button', { type: 'button', lang: other, onclick: change, ...attributes }, other === 'de' ? 'Deutsch' : 'English');
}

// ---------------------------------------------------------------- requests

/**
 * One half of the login. The other half is a cookie that no script can read. Browsers send cookies to
 * every port of a server, so another program there could collect the cookie, but never this token.
 */
const TOKEN_NAME = 'retrievarr-token';

export const hasToken = () => localStorage.getItem(TOKEN_NAME) !== null;
/** @param {string} token */
export const keepToken = (token) => localStorage.setItem(TOKEN_NAME, token);
export const dropToken = () => localStorage.removeItem(TOKEN_NAME);

/** Marks one attempt, so that login page and program cannot send someone back and forth forever. */
export const RETURNED = 'retrievarr-returned';
/** The emergency stop was pressed after the login had expired. The login page has to say that it did not get through. */
export const STOP_FAILED = 'retrievarr-stop-failed';

/** The server refused something. It only sends a code, the text for it is in here. */
export class Problem extends Error {
  /**
   * @param {string} code
   * @param {{ field?: string, seconds?: number }} [details]
   */
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

/**
 * @param {string} name
 * @param {object} [input]
 * @returns {Promise<any>}
 */
export async function call(name, input = {}) {
  const token = localStorage.getItem(TOKEN_NAME);
  let response;
  try {
    response = await fetch(`/api/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Retrievarr-Token': token } : {}) },
      body: JSON.stringify(input),
      // Without an end, a server that hangs would leave the button for the emergency stop grey for minutes.
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Problem('offline');
  }
  // A page instead of an answer comes from a proxy in front of Retrievarr. It got none itself, or it wants
  // something first, such as a login of its own. Then nothing was done, even if it calls that a success.
  const strange = response.ok || response.status >= 502 ? 'offline' : 'internal';
  const answer = (await response.json().catch(() => null)) ?? { error: strange };
  if (response.ok && answer.error === undefined) return answer;
  if (response.status === 401) {
    // Another tab may have a new one by now.
    if (localStorage.getItem(TOKEN_NAME) === token) dropToken();
    if (document.body.dataset.page === 'app') location.replace('/login');
  }
  // An answer of a proxy may look like one of ours and still say something else.
  const known = typeof answer.error === 'string' ? answer.error : strange;
  throw new Problem(response.status === 401 ? 'login_required' : known, answer);
}

/**
 * A command for the worker, with checked types.
 * @type {<C extends Command>(command: C, ...input: {} extends InputOf<C> ? [input?: InputOf<C>] : [InputOf<C>]) => Promise<OutputOf<C>>}
 */
export const run = (command, ...input) => call(command, input[0]);

/**
 * For commands that a login alone is not enough for.
 * @type {<C extends 'search.on' | 'search.resume' | 'files.accept'>(command: C, password: string, input: InputOf<C>) => Promise<OutputOf<C>>}
 */
export const runConfirmed = (command, password, input) => call(command, { password, input });

const problem = translator({
  offline: ['Retrievarr antwortet nicht. Läuft das Programm noch?', 'Retrievarr does not answer. Is it still running?'],
  worker_gone: [
    'Der Teil, der mit Radarr und Sonarr spricht, antwortet nicht. Näheres steht im Log.',
    'The part that talks to Radarr and Sonarr does not answer. The log says more.',
  ],
  other_version: [
    'Die beiden Container haben verschiedene Versionen. Bitte aktualisiere beide. Eingeschaltete Suchen laufen bis dahin weiter, und der Notstopp funktioniert. Alles andere geht erst danach wieder.',
    'The two containers have different versions. Please update both. Searches that are switched on continue until then, and the emergency stop works. Everything else works again after that.',
  ],
  login_required: ['Bitte melde dich neu an.', 'Please sign in again.'],
  wrong_credentials: ['Name oder Passwort stimmt nicht.', 'Name or password is wrong.'],
  too_many_attempts: [
    (seconds) => `Zu viele Versuche. Bitte warte noch ${seconds > 60 ? `${Math.ceil(seconds / 60)} Minuten` : 'eine Minute'}.`,
    (seconds) => `Too many attempts. Please wait ${seconds > 60 ? `${Math.ceil(seconds / 60)} minutes` : 'one minute'}.`,
  ],
  busy: ['Gerade melden sich zu viele gleichzeitig an. Bitte versuche es gleich noch einmal.', 'Too many sign-ins at once. Please try again in a moment.'],
  wrong_origin: [
    'Die Anfrage wurde abgelehnt, weil die Adresse nicht passt. Steht ein Proxy davor, muss RETRIEVARR_PUBLIC_URL gesetzt sein.',
    'The request was refused because the address does not match. Behind a proxy, RETRIEVARR_PUBLIC_URL must be set.',
  ],
  bad_address: ['Diese Adresse ist ungültig. So ist es richtig: 10.0.0.5:7878', 'This address is not valid. It should look like this: 10.0.0.5:7878'],
  no_contact: [
    'Keine Verbindung. Bitte prüfe App, Adresse, Port und API-Key. Mit https:// braucht die App außerdem ein gültiges Zertifikat. Den genauen Grund nennt Retrievarr absichtlich nicht, damit niemand darüber dein Netzwerk erkunden kann.',
    'No connection. Please check app, address, port and API key. With https://, the app also needs a valid certificate. Retrievarr does not name the exact reason, so that nobody can use this to explore your network.',
  ],
  too_many_failures: ['Zu viele Fehlversuche. Bitte warte zehn Minuten.', 'Too many failed attempts. Please wait ten minutes.'],
  key_required: [
    'Zu einer neuen Adresse gehört auch der API-Key. So kann niemand über diese Seite einen gespeicherten Key an eine fremde Adresse umleiten.',
    'A new address needs the API key again. This way nobody can use this page to redirect a stored key to a foreign address.',
  ],
  key_misplaced: [
    'Ein API-Key steht im falschen Feld. Er gehört nur in das Feld „API-Key“.',
    'There is an API key in the wrong field. It only belongs in the field “API key”.',
  ],
  already_connected: ['Diese App ist schon verbunden.', 'This app is already connected.'],
  same_key: [
    'Diese App ist unter einer anderen Adresse schon verbunden, denn der API-Key ist derselbe. Sind es wirklich zwei Apps, braucht jede einen eigenen Key.',
    'This app is already connected under another address, because the API key is the same. If these really are two apps, each of them needs a key of its own.',
  ],
  too_many_connections: ['Mehr Verbindungen sind nicht vorgesehen.', 'No more connections are possible.'],
  not_found: ['Diese Verbindung gibt es nicht mehr.', 'This connection does not exist any more.'],
  changed_meanwhile: [
    'Diese Verbindung wurde inzwischen geändert oder gelöscht. Bitte lade die Seite neu.',
    'This connection was changed or deleted in the meantime. Please reload the page.',
  ],
  stop_failed: [
    'Der Notstopp ist nicht angekommen. Um sicherzugehen, beende Retrievarr ganz. Dann sucht es nichts mehr. In Docker ist das der Container „retrievarr-worker“. Nur die Seite zu beenden reicht nicht.',
    'The emergency stop did not get through. To be safe, end Retrievarr completely. Then it searches nothing any more. In Docker, that is the container “retrievarr-worker”. To end only the page is not enough.',
  ],
  settings_changed: [
    'Die Einstellungen wurden inzwischen an anderer Stelle geändert. Bitte öffne diese Seite neu.',
    'The settings were changed somewhere else in the meantime. Please open this page again.',
  ],
  not_stored: [
    'Retrievarr kann gerade nichts speichern. Vielleicht ist die Festplatte voll. Der Notstopp wirkt trotzdem.',
    'Retrievarr cannot store anything at the moment. The disk may be full. The emergency stop works all the same.',
  ],
  login_not_stored: [
    'Anmelden geht gerade nicht, weil Retrievarr nichts speichern kann. Vielleicht ist die Festplatte voll. Soll nichts mehr gesucht werden, beende Retrievarr ganz, in Docker den Container „retrievarr-worker“.',
    'Signing in does not work at the moment, because Retrievarr cannot store anything. The disk may be full. If nothing should be searched any more, end Retrievarr completely, in Docker the container “retrievarr-worker”.',
  ],
  more_lost: [
    'Inzwischen fehlen noch mehr Dateien. Bitte brich ab und sieh dir die neue Zahl an.',
    'Even more files are missing by now. Please cancel this and look at the new number.',
  ],
  not_checked: ['Diese App wurde noch nie vollständig geprüft.', 'This app was never checked completely.'],
  no_recycle_bin: [
    'In der App ist kein Papierkorb eingerichtet. Bitte bestätige, dass ersetzte Dateien endgültig weg sind.',
    'There is no recycling bin in the app. Please confirm that replaced files are gone for good.',
  ],
  invalid_name: ['Bitte gib einen Namen mit höchstens 40 Zeichen ein.', 'Please enter a name of up to 40 characters.'],
  different: ['Die beiden Passwörter sind nicht gleich.', 'The two passwords are not the same.'],
  invalid_password: ['Das Passwort braucht 12 bis 200 Zeichen.', 'The password needs 12 to 200 characters.'],
  invalid_key: [
    'Das ist kein API-Key. Er besteht nur aus Buchstaben und Ziffern und hat meist 32 Zeichen.',
    'This is not an API key. It consists of letters and digits and usually has 32 characters.',
  ],
  invalid_input: ['Eine Eingabe ist ungültig. Bitte prüfe die Felder.', 'Something in the form is not valid. Please check the fields.'],
  internal: ['Da ist etwas schiefgegangen. Näheres steht im Log.', 'Something went wrong. The log says more.'],
});

/**
 * @param {unknown} error
 * @param {string} [wrong] What to say when the entered secret was wrong
 */
export function problemText(error, wrong) {
  if (!(error instanceof Problem)) {
    console.error(error);
    return problem('internal');
  }
  const { code, details } = error;
  if (code === 'wrong_credentials' && wrong) return wrong;
  if (code === 'invalid_input') {
    if (details.field === 'name') return problem('invalid_name');
    if (details.field === 'key') return problem('invalid_key');
    if (details.field === 'url') return problem('bad_address');
    if (details.field === 'password' || details.field === 'next') return problem('invalid_password');
  }
  const text = problem(/** @type {'internal'} */ (code), details.seconds);
  return text === code ? problem('internal') : text;
}

// ---------------------------------------------------------------- forms

/**
 * @param {string} label
 * @param {{ name: string } & Record<string, unknown>} attributes
 * @param {string} [hint]
 * @param {Child} [beside] Something that belongs right next to the input
 */
export function field(label, attributes, hint, beside) {
  const id = `field-${attributes.name}`;
  const input = el('input', { id, required: true, 'aria-describedby': hint && `${id}-hint`, ...attributes });
  return el(
    'div',
    { class: 'field' },
    el('label', { for: id }, label),
    beside ? el('div', { class: 'beside' }, input, beside) : input,
    hint && el('p', { id: `${id}-hint`, class: 'hint' }, hint),
  );
}

/**
 * Switches a button off while something is being sent, and gives back the focus that it loses this way.
 * @param {HTMLButtonElement} button
 * @param {() => Promise<unknown>} work
 */
export async function whileBusy(button, work) {
  const hadFocus = document.activeElement === button;
  button.disabled = true;
  try {
    await work();
  } finally {
    button.disabled = false;
    if (hadFocus && document.activeElement === document.body) {
      const target = button.isConnected ? button : document.querySelector('h1');
      target?.focus({ preventScroll: true });
    }
  }
}

/**
 * Forms are sent by script only, never by the browser itself. The answer appears next to the button.
 * @param {object} options
 * @param {Child[]} options.fields
 * @param {string} options.button
 * @param {(input: Record<string, string>) => Promise<string | void>} options.send Returns what to say on success
 * @param {string} [options.wrong] What to say when the entered secret was wrong
 * @param {boolean} [options.danger] For something that cannot be undone
 * @param {Child[]} [options.more] Further buttons
 */
export function form({ fields, button, send, wrong, danger = false, more = [] }) {
  const status = el('p', { class: 'status', role: 'status' });
  const submit = el('button', { class: danger ? 'danger' : 'primary' }, button);
  /** @param {SubmitEvent} event */
  const onsubmit = (event) => {
    event.preventDefault();
    void whileBusy(submit, async () => {
      status.textContent = '';
      status.classList.remove('bad');
      try {
        status.textContent = (await send(readForm(node))) ?? '';
      } catch (error) {
        status.classList.add('bad');
        status.textContent = problemText(error, wrong);
      }
    });
  };
  // "Saved" or an error no longer applies once something has changed.
  const oninput = () => void (status.textContent = '');
  const node = el('form', { onsubmit, oninput }, fields, status, el('div', { class: 'actions' }, submit, more));
  return node;
}

/**
 * @param {HTMLFormElement} node
 * @returns {Record<string, string>}
 */
const readForm = (node) => Object.fromEntries([...new FormData(node)].map(([name, value]) => [name, String(value)]));

/** True if someone in the same network could read along. */
export const readableOnTheWay = () =>
  location.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
