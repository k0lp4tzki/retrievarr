/** Makes a certificate that nobody trusts, as someone would who poses as Radarr. Kept in memory only. */
import { generateKeyPairSync, sign } from 'node:crypto';

const der = (tag: number, ...parts: (Uint8Array | string)[]): Buffer => {
  const body = Buffer.concat(parts.map((part) => (typeof part === 'string' ? Buffer.from(part, 'latin1') : part)));
  const [high, low] = [body.length >> 8, body.length & 0xff];
  const length = high ? [0x82, high, low] : low > 127 ? [0x81, low] : [low];
  return Buffer.concat([Buffer.from([tag, ...length]), body]);
};
const list = (...parts: Uint8Array[]) => der(0x30, ...parts);
const name = (hex: string) => der(0x06, Buffer.from(hex, 'hex'));

/** Valid from 2020 to 2049 for this address only. */
export function untrustedCertificate(address = [127, 0, 0, 1]): { key: string; cert: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const ecdsaWithSha256 = list(name('2a8648ce3d040302'));
  const subject = list(der(0x31, list(name('550403'), der(0x0c, 'untrusted'))));
  const alsoKnownAs = list(name('551d11'), der(0x04, list(der(0x87, Uint8Array.from(address)))));
  const content = list(
    der(0xa0, der(0x02, Uint8Array.of(2))),
    der(0x02, Uint8Array.of(1)),
    ecdsaWithSha256,
    subject,
    list(der(0x17, '200101000000Z'), der(0x17, '491231000000Z')),
    subject,
    publicKey.export({ type: 'spki', format: 'der' }),
    der(0xa3, list(alsoKnownAs)),
  );
  const signature = der(0x03, Uint8Array.of(0), sign('sha256', content, privateKey));
  const base64 = list(content, ecdsaWithSha256, signature).toString('base64');
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    cert: `-----BEGIN CERTIFICATE-----\n${base64.replace(/.{64}/g, '$&\n')}\n-----END CERTIFICATE-----\n`,
  };
}
