/** Reads the templates for Unraid as far as the tests need them. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Role } from '../src/container.ts';

export interface Entry {
  readonly name: string;
  readonly type: string;
  readonly target: string;
  readonly mode: string;
  readonly value: string;
  readonly default: string;
}

export interface Template {
  readonly name: string;
  readonly repository: string;
  readonly network: string;
  readonly privileged: string;
  readonly overview: string;
  readonly extraParams: string;
  readonly postArgs: string;
  readonly configs: readonly Entry[];
}

const plain = (text: string): string => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

export function readTemplate(role: Role): Template {
  const file = role === 'web' ? 'retrievarr.xml' : 'retrievarr-worker.xml';
  const xml = readFileSync(join(import.meta.dir, '../unraid', file), 'utf8').replaceAll('\r\n', '\n');
  const inside = (tag: string): string => {
    const found = [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))];
    if (found.length !== 1) throw new Error(`${file} has ${found.length} times <${tag}>`);
    return plain(found[0]?.[1] ?? '');
  };
  const configs = [...xml.matchAll(/<Config ([^<>]*)>([^<]*)<\/Config>/g)].map(([, attributes = '', value = '']) => {
    const attribute = (name: string): string => plain(new RegExp(`(?:^| )${name}="([^"]*)"`).exec(attributes)?.[1] ?? '');
    return { name: attribute('Name'), type: attribute('Type'), target: attribute('Target'), mode: attribute('Mode'), default: attribute('Default'), value: plain(value) };
  });
  return {
    name: inside('Name'),
    repository: inside('Repository'),
    network: inside('Network'),
    privileged: inside('Privileged'),
    overview: inside('Overview'),
    extraParams: inside('ExtraParams'),
    postArgs: inside('PostArgs'),
    configs,
  };
}

/** What has to be run once before the first start. */
export const setupCommand = (overview: string): string => /^mkdir -p .*$/m.exec(overview)?.[0] ?? '';
