/**
 * One log line per event. Known secrets in its details are replaced before anything is written, and
 * control characters are escaped so that a crafted title cannot fake log lines.
 */
const secrets = new Set<string>();

/** Registers a secret. From now on it can no longer appear in the log. */
export function keepOutOfLog(secret: string): void {
  if (secret.length >= 8) secrets.add(secret);
}

export function redact(line: string): string {
  let out = line;
  for (const secret of secrets) out = out.replaceAll(secret, '[hidden]');
  return out;
}

type Fields = Record<string, string | number | boolean | null>;

/** JSON leaves some characters as they are that can move the cursor of a terminal, or turn a text around. */
const quoted = (text: string): string =>
  JSON.stringify(text).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (char) => `\\u{${char.codePointAt(0)?.toString(16)}}`);

export function createLog(process: 'web' | 'worker', write: (line: string) => void = console.log) {
  return (event: string, fields: Fields = {}): void => {
    const rest = Object.entries(fields)
      // Hidden before it is cut: half a secret would no longer be recognised.
      .map(([key, value]) => ` ${key}=${typeof value === 'string' ? quoted(redact(value).slice(0, 300)) : value}`)
      .join('');
    write(`${new Date().toISOString()} ${process} ${event}${rest}`);
  };
}

export type Log = ReturnType<typeof createLog>;
