/**
 * Encrypts API keys before they are stored. The file with the secret lies in another folder than the
 * database, so a copied database alone is worthless. Whoever gets both can read the keys.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { closeSync, constants, fstatSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { privateDir, privateFile, StartError } from '../shared/guard.ts';

const TAG = 16;

/** Null if there is no such file. A pipe must not make the start wait, so it is opened without waiting. */
function openToRead(file: string): number | null {
  try {
    return openSync(file, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export class Vault {
  readonly #key: Buffer;

  constructor(secret: string) {
    // After a power failure, a new file can consist of zero bytes. Everyone could guess such a secret.
    if (secret.length < 32 || secret.includes('\0')) {
      throw new StartError('The key file must contain at least 32 characters and no zero bytes.');
    }
    this.#key = Buffer.from(hkdfSync('sha256', secret, '', 'retrievarr api keys v1', 32));
  }

  /** Reads the key file. If it does not exist yet, it is created with a random secret. */
  static open(file: string): Vault {
    let opened = openToRead(file);
    if (opened === null) {
      privateDir(dirname(file));
      writeFileSync(file, `${randomBytes(32).toString('hex')}\n`, { flag: 'wx', mode: 0o600, flush: true });
      opened = openSync(file, 'r');
    }
    // From here on, only the open file counts. Whoever exchanges the one with this name changes nothing.
    try {
      // Asked first: with the rights of a file, nobody could open a folder any more.
      if (!fstatSync(opened).isFile()) {
        throw new StartError(`RETRIEVARR_SECRET_FILE must name a file. This is none: ${file}`);
      }
      privateFile(file, opened);
      return new Vault(readFileSync(opened, 'utf8').trim());
    } finally {
      closeSync(opened);
    }
  }

  /**
   * `belongsTo` is sealed in as well. If someone changes the address in the database, the key no
   * longer opens and is therefore not sent to the wrong place.
   */
  seal(text: string, belongsTo: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.#key, iv, { authTagLength: TAG });
    cipher.setAAD(Buffer.from(belongsTo));
    const sealed = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return ['v1', iv, cipher.getAuthTag(), sealed]
      .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
      .join('.');
  }

  /** Null if the secret, the owner or the content does not match. */
  unseal(stored: string, belongsTo: string): string | null {
    const [version, iv, tag, sealed] = stored.split('.');
    if (version !== 'v1' || !iv || !tag || !sealed) return null;
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.#key, Buffer.from(iv, 'base64url'), {
        authTagLength: TAG,
      });
      decipher.setAAD(Buffer.from(belongsTo));
      decipher.setAuthTag(Buffer.from(tag, 'base64url'));
      return Buffer.concat([decipher.update(Buffer.from(sealed, 'base64url')), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }
}
