/**
 * A tiny browser for tests: just enough of one to run the real scripts of the page against the real
 * server. It knows neither layout nor colours, so it does not replace a look at the page.
 */
import type { Browser } from './app.ts';

interface Happening {
  type: string;
  target: Tag;
  currentTarget: Tag;
  defaultPrevented: boolean;
  preventDefault(): void;
}

class Part {
  parentElement: Tag | null = null;
  remove(): void {
    const siblings = this.parentElement?.childNodes;
    siblings?.splice(siblings.indexOf(this as unknown as Tag), 1);
    this.parentElement = null;
  }
  after(node: Part | string): void {
    const parent = this.parentElement;
    if (!parent) return;
    parent.append(node);
    const [moved] = parent.childNodes.splice(-1);
    if (moved) parent.childNodes.splice(parent.childNodes.indexOf(this as unknown as Tag) + 1, 0, moved);
  }
}

class Words extends Part {
  constructor(readonly textContent: string) {
    super();
  }
  isEqualNode(other: unknown): boolean {
    return other instanceof Words && other.textContent === this.textContent;
  }
}

const FOCUSABLE = 'a, button, input, select, summary';
let focused: Tag | null = null;

/** Attributes that a script can also read and set as a property. */
function reflected(name: string): PropertyDescriptor {
  return {
    get(this: Tag) {
      return this.attributes.has(name);
    },
    set(this: Tag, on: boolean) {
      if (on) this.attributes.set(name, '');
      else this.attributes.delete(name);
    },
  };
}

export class Tag extends Part {
  readonly attributes = new Map<string, string>();
  readonly childNodes: (Tag | Words)[] = [];
  readonly styles = new Map<string, string>();
  readonly style = { setProperty: (name: string, value: string) => void this.styles.set(name, value) };
  declare disabled: boolean;
  declare hidden: boolean;
  declare open: boolean;
  readonly #listeners: [string, (event: Happening) => unknown][] = [];
  #value: string | null = null;
  #checked: boolean | null = null;

  constructor(readonly tagName: string) {
    super();
  }
  static {
    for (const name of ['disabled', 'hidden', 'open']) Object.defineProperty(Tag.prototype, name, reflected(name));
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  get id(): string {
    return this.getAttribute('id') ?? '';
  }
  get hash(): string {
    return this.getAttribute('href') ?? '';
  }
  get dataset(): Record<string, string | undefined> {
    return new Proxy({}, {
      get: (_, name) => this.attributes.get(`data-${String(name)}`),
      set: (_, name, value) => (this.attributes.set(`data-${String(name)}`, value), true),
    });
  }
  get classList() {
    const names = new Set((this.getAttribute('class') ?? '').split(' ').filter(Boolean));
    const save = () => this.setAttribute('class', [...names].join(' '));
    const set = (name: string, on: boolean) => (on ? names.add(name) : names.delete(name), save());
    return { add: (name: string) => set(name, true), remove: (name: string) => set(name, false), toggle: set, contains: (name: string) => names.has(name) };
  }

  get value(): string {
    if (this.tagName !== 'select') return this.#value ?? this.getAttribute('value') ?? '';
    const options = this.querySelectorAll('option');
    const chosen = options.find((option) => option.attributes.has('selected')) ?? options[0];
    return this.#value ?? chosen?.getAttribute('value') ?? '';
  }
  set value(value: string) {
    this.#value = value;
  }
  get checked(): boolean {
    return this.#checked ?? this.attributes.has('checked');
  }
  set checked(on: boolean) {
    this.#checked = on;
  }

  append(...nodes: (Part | string)[]): void {
    for (const node of nodes) {
      const part = (typeof node === 'string' ? new Words(node) : node) as Tag | Words;
      if (part.parentElement) part.remove();
      part.parentElement = this;
      this.childNodes.push(part);
    }
  }
  replaceChildren(...nodes: (Part | string)[]): void {
    for (const node of [...this.childNodes]) node.remove();
    this.append(...nodes);
  }
  get children(): Tag[] {
    return this.childNodes.filter((node) => node instanceof Tag);
  }
  get rows(): Tag[] {
    return this.querySelectorAll('tr');
  }
  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join('');
  }
  set textContent(text: string) {
    this.replaceChildren(...(text ? [text] : []));
  }
  isEqualNode(other: unknown): boolean {
    return (
      other instanceof Tag &&
      other.tagName === this.tagName &&
      Bun.deepEquals(new Map(other.attributes), new Map(this.attributes)) &&
      Bun.deepEquals(other.styles, this.styles) &&
      other.childNodes.length === this.childNodes.length &&
      this.childNodes.every((node, index) => node.isEqualNode(other.childNodes[index]))
    );
  }

  contains(node: Part | null): boolean {
    return node !== null && (node === this || this.contains(node.parentElement));
  }
  get isConnected(): boolean {
    return page().documentElement.contains(this);
  }
  matches(selectors: string): boolean {
    return selectors.split(',').some((part) => {
      const selector = part.trim();
      if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
      return selector.startsWith('#') ? this.id === selector.slice(1) : this.tagName === selector;
    });
  }
  closest(selectors: string): Tag | null {
    return this.matches(selectors) ? this : (this.parentElement?.closest(selectors) ?? null);
  }
  querySelectorAll(selectors: string): Tag[] {
    return this.children.flatMap((child) => [...(child.matches(selectors) ? [child] : []), ...child.querySelectorAll(selectors)]);
  }
  querySelector(selectors: string): Tag | null {
    return this.querySelectorAll(selectors)[0] ?? null;
  }

  addEventListener(type: string, listener: (event: Happening) => unknown): void {
    this.#listeners.push([type, listener]);
  }
  /** True if nobody has prevented what usually follows. */
  dispatchEvent({ type }: { type: string }, bubbles = false): boolean {
    const event: Happening = { type, target: this, currentTarget: this, defaultPrevented: false, preventDefault: () => void (event.defaultPrevented = true) };
    for (let node: Tag | null = this; node; node = bubbles ? node.parentElement : null) {
      event.currentTarget = node;
      for (const [wanted, listener] of node.#listeners) if (wanted === type) listener(event);
    }
    return !event.defaultPrevented;
  }

  get isUsable(): boolean {
    return this.isConnected && !this.disabled && this.closest('dialog')?.open !== false;
  }
  focus(): void {
    if (this.isUsable && (this.matches(FOCUSABLE) || this.attributes.has('tabindex'))) focused = this;
  }
  click(): void {
    if (this.disabled) return;
    if (this.matches(FOCUSABLE)) this.focus();
    if (this.getAttribute('type') === 'checkbox') this.checked = !this.checked;
    if (!this.dispatchEvent({ type: 'click' }, true)) return;
    if (this.getAttribute('type') === 'checkbox') for (const type of ['input', 'change']) this.dispatchEvent({ type }, true);
    if (this.tagName === 'a') page().location.hash = this.hash;
    if (this.tagName !== 'button' || this.getAttribute('type') === 'button') return;
    const form = this.closest('form');
    if (form?.querySelectorAll('input').every((input) => input.isFilledIn)) form.dispatchEvent({ type: 'submit' });
  }
  /** Otherwise a browser does not send the form, but points at the field. */
  get isFilledIn(): boolean {
    if (!this.attributes.has('required')) return true;
    return this.getAttribute('type') === 'checkbox' ? this.checked : this.value !== '';
  }
  /** As if someone had entered this by hand. */
  enter(value: string): void {
    this.focus();
    this.value = value;
    for (const type of ['input', 'change']) this.dispatchEvent({ type }, true);
  }

  showModal(): void {
    this.open = true;
    this.querySelector('input, button')?.focus();
  }
  close(): void {
    if (!this.open) return;
    this.open = false;
    setTimeout(() => this.dispatchEvent({ type: 'close' }), 0);
  }
  get elements() {
    const all = this.querySelectorAll('input, select');
    return { namedItem: (name: string) => all.find((node) => node.getAttribute('name') === name) ?? null };
  }
  reset(): void {
    for (const input of this.querySelectorAll('input')) input.#value = input.#checked = null;
  }
}

function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (name: string) => values.get(name) ?? null,
    setItem: (name: string, value: string) => void values.set(name, value),
    removeItem: (name: string) => void values.delete(name),
  };
}

type Page = ReturnType<typeof openPage>;
let current: Page | null = null;
function page(): Page {
  if (!current) throw new Error('no page is open');
  return current;
}

/** Puts the page in place of what Bun offers under these names. `leave` undoes it. */
export function openPage(browser: Browser, name: 'app' | 'login' | 'setup', language = 'de-DE') {
  const [documentElement, body] = [new Tag('html'), new Tag('body')];
  documentElement.append(body);
  body.setAttribute('data-page', name);
  const listeners: [string, () => unknown][] = [];
  const addEventListener = (type: string, listener: () => unknown) => void listeners.push([type, listener]);
  const happen = (type: string) => listeners.filter(([wanted]) => wanted === type).forEach(([, listener]) => listener());

  let hash = '';
  /** Where the page wanted to go, for example back to the login. */
  const left: string[] = [];
  const location = {
    protocol: 'http:',
    hostname: '127.0.0.1',
    get hash() {
      return hash;
    },
    set hash(value: string) {
      if (value === hash) return;
      hash = value;
      setTimeout(() => happen('hashchange'), 0);
    },
    replace: (address: string) => void left.push(address),
    reload: () => void left.push('reload'),
  };

  /** Answers that are being held back, by the name of the command. */
  const held = new Map<string, Promise<void>>();
  const asked: string[] = [];
  let waiting = 0;
  const { fetch: realFetch, setTimeout: realTimeout, setInterval: realInterval } = globalThis;
  /** What the page still wanted to do. A closed page does nothing any more. */
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const often = (work: () => void, delay: number) => void timers.add(realInterval(work, delay));
  let hasLeft = false;
  const later = (work: () => void, delay?: number) => {
    const timer = realTimeout(() => (timers.delete(timer), work()), delay);
    timers.add(timer);
    return timer;
  };
  const fetch = async (address: string | URL | Request, options: RequestInit = {}) => {
    if (typeof address !== 'string' || !address.startsWith('/api/')) return realFetch(address, options);
    const command = address.slice(5);
    asked.push(command);
    waiting++;
    const { status, headers, text } = await browser.send('POST', address, { body: options.body, headers: options.headers as Record<string, string> }).finally(() => waiting--);
    const cookie = headers.get('set-cookie');
    if (cookie) browser.cookie = cookie.split(';', 1)[0] ?? null;
    await held.get(command);
    if (hasLeft) return new Promise<Response>(() => {});
    return new Response(text, { status });
  };

  class FormData {
    constructor(readonly form: Tag) {}
    *[Symbol.iterator]() {
      for (const input of this.form.querySelectorAll('input, select')) {
        const field = input.getAttribute('name');
        const isChoice = ['radio', 'checkbox'].includes(input.getAttribute('type') ?? '');
        const isSent = !input.disabled && (!isChoice || input.checked);
        if (field && isSent) yield [field, isChoice && !input.value ? 'on' : input.value];
      }
    }
  }

  const document = {
    body,
    documentElement,
    title: '',
    visibilityState: 'visible',
    createElement: (tag: string) => new Tag(tag),
    createElementNS: (_: string, tag: string) => new Tag(tag),
    querySelector: (selectors: string) => body.querySelector(selectors),
    addEventListener,
    get activeElement() {
      return focused?.isUsable ? focused : body;
    },
  };
  const localStorage = memory();
  if (browser.token) localStorage.setItem('retrievarr-token', browser.token);
  // From now on, only the page itself can send it.
  browser.token = null;

  /** Whether the system wants everything to be dark. */
  const system = { matches: false, addEventListener: (_: string, listener: () => unknown) => void listeners.push(['scheme', listener]) };
  const replaced = {
    // A made-up answer to another question would hide a mistake.
    matchMedia: (query: string) => {
      if (query !== '(prefers-color-scheme: dark)') throw new Error(`nobody has told this browser what to answer to ${query}`);
      return system;
    },
    Node: Part,
    document,
    location,
    history: { replaceState: (_: unknown, __: string, address: string) => void (hash = address) },
    window: { addEventListener, scrollTo() {}, dispatchEvent: ({ type }: Event) => happen(type) },
    localStorage,
    sessionStorage: memory(),
    navigator: { language },
    FormData,
    fetch,
    setTimeout: later,
    setInterval: often,
  };
  const before = Object.keys(replaced).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  for (const [key, value] of Object.entries(replaced)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });

  const opened = {
    documentElement,
    location,
    left,
    asked,
    localStorage,
    get focus(): Tag {
      return document.activeElement;
    },
    get content(): Tag {
      return body.querySelector('main') ?? body;
    },
    get text(): string {
      return opened.content.textContent;
    },
    get dialog(): Tag {
      const dialog = body.querySelector('dialog');
      if (!dialog) throw new Error('no window is open');
      return dialog;
    },
    /** The first link or button with this text, in a window if one is open. */
    find(text: string, among: Tag = body.querySelector('dialog') ?? body): Tag {
      const found = among.querySelectorAll('a, button').find((node) => node.textContent === text);
      if (!found) throw new Error(`"${text}" is not on the page: ${among.textContent.slice(0, 300)}`);
      return found;
    },
    input(field: string): Tag {
      const found = body.querySelectorAll('input, select').find((node) => node.getAttribute('name') === field || node.id === field);
      if (!found) throw new Error(`no field ${field}`);
      return found;
    },
    /** Holds back the answers to a command until the returned function is called. */
    hold(command: string): () => void {
      const { promise, resolve } = Promise.withResolvers<void>();
      held.set(command, promise);
      return () => (held.delete(command), resolve());
    },
    async until(what: string | RegExp | (() => unknown)): Promise<void> {
      const isDone = typeof what === 'function' ? what : () => (typeof what === 'string' ? opened.text.includes(what) : what.test(opened.text));
      for (let i = 0; i < 1000; i++) {
        if (await isDone()) return;
        await Bun.sleep(10);
      }
      throw new Error(`waited in vain for ${what}, the page says: ${opened.text.slice(0, 500)}`);
    },
    happen,
    /** The system changes between light and dark, for example in the evening. */
    darken(on: boolean): void {
      system.matches = on;
      happen('scheme');
    },
    /** Until the page has every answer and has shown it. A fixed time would be too short on a busy computer. */
    async settled(): Promise<void> {
      for (let calm = 0, i = 0; calm < 5; i++) {
        if (i > 1000) throw new Error('the page never stops asking');
        await Bun.sleep(10);
        calm = waiting ? 0 : calm + 1;
      }
    },
    /** Whether someone can see the page, or is looking at another tab. */
    look(isVisible: boolean): void {
      document.visibilityState = isVisible ? 'visible' : 'hidden';
      happen('visibilitychange');
    },
    leave(): void {
      hasLeft = true;
      timers.forEach((timer) => clearTimeout(timer));
      for (const [key, descriptor] of before) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete (globalThis as Record<string, unknown>)[key];
      }
      current = focused = null;
    },
  };
  current = opened;
  return opened;
}
