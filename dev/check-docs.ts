/** Checks that every link in the documents leads to a file or a heading that exists. Foreign addresses are not opened. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const project = join(import.meta.dir, '..');
const SKIP = new Set(['node_modules', 'data', 'secret', '.git']);

function documentsBelow(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return documentsBelow(path);
    return name.endsWith('.md') ? [path] : [];
  });
}

/** Without code, because what looks like a link in there is none. */
const textOf = (path: string): string =>
  readFileSync(path, 'utf8')
    .replace(/^( *)(`{3,}|~{3,}).*\n[\s\S]*?^\1\2`* *$/gm, '')
    .replace(/(`+)(?!`)[\s\S]*?[^`]\1(?!`)/g, 'code');

/** The names that GitHub gives to the headings of a document. */
function headingsOf(path: string): Set<string> {
  const found = new Set<string>();
  const source = readFileSync(path, 'utf8').replace(/^( *)(`{3,}|~{3,}).*\n[\s\S]*?^\1\2`* *$/gm, '');
  for (const [, title = ''] of source.matchAll(/^#{1,6} +(.+?) *#* *$/gm)) {
    const plain = title.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').toLowerCase();
    const name = plain.replace(/[^\p{L}\p{N}\p{M}\-_ ]/gu, '').replaceAll(' ', '-');
    let own = name;
    for (let i = 1; found.has(own); i++) own = `${name}-${i}`;
    found.add(own);
  }
  for (const [, id = ''] of source.matchAll(/<a (?:id|name)="([^"]+)"/g)) found.add(id);
  return found;
}

const documents = documentsBelow(project);
let checked = 0;
const wrong: string[] = [];
for (const path of documents) {
  const text = textOf(path);
  const links = [
    // With a backslash before it, the bracket is only text.
    ...[...text.matchAll(/(?<!\\)\]\(<?([^)\s>]+)>?(?: +"[^"]*")?\)/g)].map((match) => match[1] ?? ''),
    ...[...text.matchAll(/\b(?:href|src|srcset)="([^"\s]+)/g)].map((match) => match[1] ?? ''),
  ];
  for (const link of links) {
    // Links from the template of a pull request are seen from the address of that pull request.
    if (/^(https?:|mailto:|\.\.\/blob\/)/.test(link)) continue;
    checked++;
    const [file = '', heading] = decodeURIComponent(link).split('#');
    const target = file ? join(dirname(path), file) : path;
    const problem = !existsSync(target) ? 'no such file' : heading && !headingsOf(target).has(heading) ? 'no such heading' : null;
    if (problem) wrong.push(`${relative(project, path).replaceAll('\\', '/')}: ${link} (${problem})`);
  }
}
for (const line of wrong) console.log(line);
console.log(`${checked} links in ${documents.length} documents checked, ${wrong.length} lead nowhere.`);
process.exit(wrong.length > 0 ? 1 : 0);
