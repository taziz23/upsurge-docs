/**
 * Keeps the German, Spanish and French guides in step with the English ones (Node 22.18 or later runs it as is):
 *
 *   node scripts/translations.ts check             lists what is outdated or broken; exits 1 if anything is
 *   node scripts/translations.ts accept <page>...  after translating a page into all three languages: checks it,
 *                                                  records the English text it matches, and rebuilds docs.json
 *
 * A page is translated when de/<page>.mdx exists. docs.json's other languages and their redirects are
 * generated from the English navigation, so never edit those by hand.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const LANGUAGES = ['de', 'es', 'fr'] as const;
type Language = (typeof LANGUAGES)[number];
type Item = string | Group;
interface Group { group: string; pages?: Item[]; root?: string; icon?: string; openapi?: unknown }
interface Link { label: string; href: string }
interface Navigation { groups: Group[] }
interface Redirect { source: string; destination: string; permanent?: boolean }
interface Bar { links: Link[]; primary: Link & { type: string } }
interface Footer { links: { header: string; items: Link[] }[] }
interface Docs { navigation: { groups?: Group[]; languages?: ({ language: string } & Navigation)[] }; navbar: Bar; footer: Footer; redirects: Redirect[]; [key: string]: unknown }
interface Translations { labels: Record<Language, Record<string, string>>; sources: Record<string, string> }

const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const docs: Docs = JSON.parse(read('docs.json'));
const translations: Translations = JSON.parse(read('translations.json'));
const hash = (page: string) => createHash('sha256').update(read(`${page}.mdx`)).digest('hex').slice(0, 16);
const translated = (page: string) => existsSync(join(ROOT, 'de', `${page}.mdx`));
const english = (): Group[] => docs.navigation.groups ?? docs.navigation.languages!.find((entry) => entry.language === 'en')!.groups;

function pagesOf(items: Item[]): string[] {
  return items.flatMap((item) => typeof item === 'string' ? [item] : [...(item.root ? [item.root] : []), ...pagesOf(item.pages ?? [])]);
}

function label(language: Language, text: string): string {
  const found = translations.labels[language][text];
  if (!found) throw new Error(`translations.json has no ${language} label for "${text}"`);
  return found;
}

/** A path on the site in `language`, when that page is translated; the English one otherwise. */
function localPath(language: Language, href: string): string {
  if (!href.startsWith('/')) return href;
  const [, path, tail] = href.match(/^\/([^?#]*)(.*)$/)!;
  if (path === '') return `/${language}${tail}`;
  return translated(path) ? `/${language}/${path}${tail}` : href;
}

function localGroups(language: Language, groups: Group[]): Group[] {
  return groups.flatMap(({ group, root, icon, pages = [] }) => {
    const kept = pages.flatMap((item): Item[] => typeof item === 'string' ? (translated(item) ? [`${language}/${item}`] : []) : localGroups(language, [item]));
    if (!kept.length) return [];
    return [{ group: label(language, group), ...(icon ? { icon } : {}), ...(root && translated(root) ? { root: `${language}/${root}` } : {}), pages: kept }];
  });
}

/** Untranslated pages and moved addresses under /de, /es and /fr. A whole untranslated folder needs one rule. */
function localRedirects(language: Language, moved: Redirect[]): Redirect[] {
  const pages = pagesOf(english());
  const folder = (page: string) => page.split('/')[0];
  const mixed = new Set(pages.filter(translated).map(folder));
  const untranslated = pages.filter((page) => !translated(page));
  const rules = new Set(untranslated.map((page) => mixed.has(folder(page)) ? `/${page}` : `/${folder(page)}/:slug*`));
  // Mintlify ignores a rule that leads back into its own prefix (/de/2026.07/:slug* to /de/:slug*), so that one goes to the English page.
  const target = (destination: string) => destination === '/:slug*' ? destination : destination.includes(':') ? `/${language}${destination}` : localPath(language, destination);
  return [
    ...moved.map(({ source, destination }) => ({ source: `/${language}${source}`, destination: target(destination), permanent: false })),
    ...[...rules].map((rule) => ({ source: `/${language}${rule}`, destination: rule, permanent: false })),
  ];
}

function build(): string {
  const groups = english();
  const moved = docs.redirects.filter(({ source }) => !/^\/(?:de|es|fr)(?:\/|$)/.test(source));
  const next: Docs = {
    ...docs,
    navigation: {
      languages: [
        { language: 'en', groups },
        ...LANGUAGES.map((language) => ({
          language,
          navbar: { links: docs.navbar.links.map((link) => ({ label: label(language, link.label), href: link.href })), primary: { ...docs.navbar.primary, label: label(language, docs.navbar.primary.label) } },
          footer: { links: docs.footer.links.map(({ header, items }) => ({ header: label(language, header), items: items.map((item) => ({ label: label(language, item.label), href: localPath(language, item.href) })) })) },
          groups: localGroups(language, groups),
        })),
      ],
    },
    redirects: [...moved, ...LANGUAGES.flatMap((language) => localRedirects(language, moved))],
  };
  return `${JSON.stringify(next, null, 2)}\n`;
}

/** What a translation must share with its source: headings with their IDs, code, components, images and tables. */
function skeleton(page: string, language?: Language): Record<string, string[]> {
  const body = read(language ? `${language}/${page}.mdx` : `${page}.mdx`).replace(/^---\n[\s\S]*?\n---\n/, '');
  const code = body.match(/^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$/gm) ?? [];
  const prose = body.replace(/^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$/gm, '');
  const seen = new Map<string, number>();
  const id = (heading: string) => {
    const own = heading.match(/\{#([^}]+)\}\s*$/)?.[1];
    if (own) return own;
    if (language) return `no {#id} on "${heading}"`;
    const base = heading.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count > 1 ? `${base}-${count}` : base;
  };
  return {
    headings: [...prose.matchAll(/^(#{2,6}) (.+)$/gm)].map(([, level, text]) => `${level} ${id(text)}`),
    code: code.map((block) => block.trim()),
    components: [...prose.matchAll(/<(\/?[A-Z][A-Za-z.]*)/g)].map(([, name]) => name),
    links: [...prose.matchAll(/\]\(([^)\s]+)|(?:href|src)="([^"]+)"/g)].map(([, inline, attribute]) => inline ?? attribute),
    tables: [...prose.matchAll(/^\s*\|.*\|\s*$/gm)].map(([row]) => String(row.replace(/\\\|/g, '').split('|').length)),
  };
}

function differences(page: string, language: Language): string[] {
  if (!existsSync(join(ROOT, language, `${page}.mdx`))) return ['missing'];
  const source = skeleton(page);
  const target = skeleton(page, language);
  source.links = source.links.map((href) => localPath(language, href)).sort();
  target.links = target.links.sort();
  return Object.keys(source).filter((part) => JSON.stringify(source[part]) !== JSON.stringify(target[part])).map((part) => `${part} differ from the English page`);
}

const filesIn = (folder: string): string[] => existsSync(join(ROOT, folder)) ? readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.mdx')).map((file) => file.slice(0, -4)) : [];

function problems(pages: string[]): string[] {
  return pages.flatMap((page) => LANGUAGES.flatMap((language) => differences(page, language).map((problem) => `${language}/${page}: ${problem}`)));
}

const [command, ...args] = process.argv.slice(2);
if (command === 'accept' && args.length) {
  const found = [...args.filter((page) => !existsSync(join(ROOT, `${page}.mdx`))).map((page) => `${page}: no such English page`), ...problems(args.filter((page) => existsSync(join(ROOT, `${page}.mdx`))))];
  if (found.length) fail(found);
  for (const page of args) translations.sources[page] = hash(page);
  translations.sources = Object.fromEntries(Object.entries(translations.sources).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(ROOT, 'translations.json'), `${JSON.stringify(translations, null, 2)}\n`);
  writeFileSync(join(ROOT, 'docs.json'), build());
  console.log(`Recorded ${args.length} page(s).`);
} else if (command === 'check') {
  const pages = [...new Set(LANGUAGES.flatMap(filesIn))].sort();
  const found = [
    ...pages.filter((page) => !existsSync(join(ROOT, `${page}.mdx`))).map((page) => `${page}: translated, but the English page is gone`),
    ...problems(pages.filter((page) => existsSync(join(ROOT, `${page}.mdx`)))),
    ...pages.filter((page) => existsSync(join(ROOT, `${page}.mdx`)) && translations.sources[page] !== hash(page)).map((page) => `${page}: the English page has changed since it was translated`),
    ...(build() === read('docs.json') ? [] : ['docs.json: its languages or redirects are out of date; run accept for any translated page']),
  ];
  if (found.length) fail(found);
  console.log(`${pages.length} pages are up to date in ${LANGUAGES.join(', ')}.`);
} else {
  console.error('Usage: node scripts/translations.ts check | accept <page>...');
  process.exit(2);
}

function fail(found: string[]): never {
  console.error(found.join('\n'));
  process.exit(1);
}
