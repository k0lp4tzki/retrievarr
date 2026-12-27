/** Signing in, and creating the one account after the first start. */
import { call, dropToken, el, field, form, hasToken, keepToken, languageSwitch, Problem, readableOnTheWay, RETURNED, STOP_FAILED, translator } from './shared.js';

const t = translator({
  login: ['Anmelden', 'Sign in'],
  name: ['Name', 'Name'],
  password: ['Passwort', 'Password'],
  forgot: ['Passwort vergessen? Zurücksetzen geht nur auf dem Server selbst, mit dem Befehl', 'Forgot your password? It can only be reset on the server itself, with the command'],
  forgotDocker: ['In Docker:', 'In Docker:'],
  setup: ['Retrievarr einrichten', 'Set up Retrievarr'],
  setupWhy: [
    'Lege dein Konto an. Es gibt genau eines, und ohne Anmeldung ist hier nichts zu sehen.',
    'Create your account. There is exactly one, and nothing can be seen here without signing in.',
  ],
  code: ['Einrichtungscode', 'Setup code'],
  codeHint: [
    'Er steht in dem Fenster, in dem du das Programm gestartet hast, oder allgemein in seinem Log. Hast du gerade die Anmeldung zurückgesetzt, während es lief, steht er in der Ausgabe dieses Befehls.',
    'You find it in the window where you started the program, or generally in its log. If you have just reset the login while it was running, it is in the output of that command.',
  ],
  passwordHint: ['12 bis 200 Zeichen. Ein ganzer Satz ist gut und leicht zu merken.', '12 to 200 characters. A whole sentence is good and easy to remember.'],
  repeat: ['Passwort wiederholen', 'Repeat password'],
  create: ['Konto anlegen', 'Create account'],
  wrongCode: ['Der Einrichtungscode stimmt nicht.', 'The setup code is wrong.'],
  stopFailed: [
    'Der Notstopp ist nicht angekommen, weil deine Anmeldung abgelaufen war. Melde dich an und drücke ihn noch einmal.',
    'The emergency stop did not get through, because your sign-in had expired. Sign in and press it again.',
  ],
  plain: [
    'Diese Verbindung ist nicht verschlüsselt. Wer im selben Netzwerk ist, könnte dein Passwort mitlesen oder später deine Anmeldung mitbenutzen.',
    'This connection is not encrypted. Someone in the same network could read your password, or use your sign-in along with you later.',
  ],
});

/** Nobody can reach the emergency stop from here, so the usual text about a full disk would be wrong. @type {typeof call} */
async function ask(name, input) {
  try {
    return await call(name, input);
  } catch (error) {
    throw error instanceof Problem && error.code === 'not_stored' ? new Problem('login_not_stored') : error;
  }
}

/** @param {{ name: string, password: string }} input */
async function enter(input) {
  const { token } = await ask('login', input);
  keepToken(token);
  location.replace('/');
}

function loginForm() {
  return [
    el('h1', {}, t('login')),
    form({
      fields: [
        field(t('name'), { name: 'name', autocomplete: 'username', autocapitalize: 'none' }),
        field(t('password'), { name: 'password', type: 'password', autocomplete: 'current-password' }),
      ],
      button: t('login'),
      send: ({ name = '', password = '' }) => enter({ name, password }),
    }),
    el('p', { class: 'hint' }, `${t('forgot')} `, el('code', {}, 'bun run reset-login')),
    el('p', { class: 'hint' }, `${t('forgotDocker')} `, el('code', {}, 'docker exec retrievarr bun src/container.ts reset-login')),
  ];
}

function setupForm() {
  return [
    el('h1', {}, t('setup')),
    el('p', { class: 'soft' }, t('setupWhy')),
    form({
      fields: [
        field(t('code'), { name: 'code', autocomplete: 'off', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX-XXXX' }, t('codeHint')),
        field(t('name'), { name: 'name', autocomplete: 'username', autocapitalize: 'none', maxlength: 40 }),
        field(t('password'), { name: 'password', type: 'password', autocomplete: 'new-password', minlength: 12 }, t('passwordHint')),
        field(t('repeat'), { name: 'repeat', type: 'password', autocomplete: 'new-password' }),
      ],
      button: t('create'),
      wrong: t('wrongCode'),
      send: async ({ code = '', name = '', password = '', repeat }) => {
        if (password !== repeat) throw new Problem('different');
        await ask('setup', { code, name, password });
        return enter({ name, password });
      },
    }),
  ];
}

/**
 * After a click on a link from another website, the browser holds back the cookie, and the server shows
 * this page although the login is still valid. A request from this page carries the cookie again.
 */
async function isSignedIn() {
  if (!hasToken() || sessionStorage.getItem(RETURNED)) return false;
  try {
    await call('session');
    sessionStorage.setItem(RETURNED, 'yes');
    return true;
  } catch (error) {
    if (error instanceof Problem && error.code === 'offline') return false;
    dropToken();
    return false;
  }
}

if (await isSignedIn()) {
  location.replace('/');
} else {
  sessionStorage.removeItem(RETURNED);
  const content = document.body.dataset.page === 'setup' ? setupForm() : loginForm();
  document.body.append(
    el(
      'main',
      { class: 'entrance' },
      el('p', { class: 'brand' }, el('img', { src: '/logo.svg', alt: '', width: 32, height: 32 }), 'Retrievarr'),
      sessionStorage.getItem(STOP_FAILED) && el('p', { class: 'status bad', role: 'alert' }, t('stopFailed')),
      el('div', { class: 'card' }, content),
      readableOnTheWay() && el('p', { class: 'note' }, t('plain')),
      el('p', { class: 'center' }, languageSwitch({ class: 'quiet' })),
    ),
  );
  document.querySelector('input')?.focus();
}
