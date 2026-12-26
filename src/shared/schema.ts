/**
 * Small strict validators. Everything that crosses a trust border (browser, socket, Radarr/Sonarr,
 * environment) goes through one of these before the program uses it.
 */

export type Check<T> = (value: unknown, at: string) => T;
export type Infer<C> = C extends Check<infer T> ? T : never;

/** Names the field that was wrong, never its value. */
export class Invalid extends Error {
  constructor(readonly at: string) {
    super(`invalid value: ${at}`);
    this.name = 'Invalid';
  }
}

function fail(at: string): never {
  throw new Invalid(at);
}

export const bool: Check<boolean> = (v, at) => (typeof v === 'boolean' ? v : fail(at));

export const int =
  (min: number, max: number): Check<number> =>
  (v, at) =>
    typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max ? v : fail(at);

export const text =
  (max: number, min = 0): Check<string> =>
  (v, at) =>
    typeof v === 'string' && v.length >= min && v.length <= max ? v : fail(at);

export const matching =
  (pattern: RegExp): Check<string> =>
  (v, at) =>
    typeof v === 'string' && pattern.test(v) ? v : fail(at);

/** Text from Radarr/Sonarr that is only displayed: cut off instead of refused. */
export const clip =
  (max: number): Check<string> =>
  (v, at) => {
    if (typeof v !== 'string') return fail(at);
    // A part of a text keeps the whole text in memory. A copy does not.
    return v.length <= max ? v : new TextDecoder().decode(new TextEncoder().encode(v.slice(0, max)));
  };

export const oneOf =
  <const T extends string>(allowed: readonly T[]): Check<T> =>
  (v, at) =>
    allowed.includes(v as T) ? (v as T) : fail(at);

export const list =
  <T>(item: Check<T>, max: number): Check<T[]> =>
  (v, at) =>
    Array.isArray(v) && v.length <= max ? v.map((x) => item(x, `${at}[]`)) : fail(at);

/** A list that is only displayed: cut off instead of refused, so that a huge library breaks no page. */
export const first =
  <T>(max: number, item: Check<T>): Check<T[]> =>
  (v, at) =>
    Array.isArray(v) ? v.slice(0, max).map((x) => item(x, `${at}[]`)) : fail(at);

export const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (v, at) =>
    v === null ? null : check(v, at);

/** Radarr and Sonarr leave empty fields out or send null. Both become null. */
export const maybe =
  <T>(check: Check<T>): Check<T | null> =>
  (v, at) =>
    v === null || v === undefined ? null : check(v, at);

export const optional =
  <T>(check: Check<T>): Check<T | undefined> =>
  (v, at) =>
    v === undefined ? undefined : check(v, at);

type Shape = Record<string, Check<unknown>>;
type OptionalKeys<S extends Shape> = {
  [K in keyof S]: undefined extends Infer<S[K]> ? K : never;
}[keyof S];
export type Shaped<S extends Shape> = {
  [K in Exclude<keyof S, OptionalKeys<S>>]: Infer<S[K]>;
} & {
  [K in OptionalKeys<S>]?: Exclude<Infer<S[K]>, undefined>;
};

function readShape<S extends Shape>(shape: S, v: unknown, at: string, refuseUnknown: boolean): Shaped<S> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return fail(at);
  if (refuseUnknown) {
    for (const key of Object.keys(v)) if (!Object.hasOwn(shape, key)) fail(`${at}.(unknown field)`);
  }
  const out: Record<string, unknown> = {};
  for (const [key, check] of Object.entries(shape)) {
    const value = Object.hasOwn(v, key) ? (v as Record<string, unknown>)[key] : undefined;
    const checked = check(value, `${at}.${key}`);
    if (checked !== undefined) out[key] = checked;
  }
  return out as Shaped<S>;
}

/** For input: a field that is not in the list is an error. */
export const strict =
  <S extends Shape>(shape: S): Check<Shaped<S>> =>
  (v, at) =>
    readShape(shape, v, at, true);

/** For answers: only listed fields pass, everything else is dropped. */
export const pick =
  <S extends Shape>(shape: S): Check<Shaped<S>> =>
  (v, at) =>
    readShape(shape, v, at, false);
