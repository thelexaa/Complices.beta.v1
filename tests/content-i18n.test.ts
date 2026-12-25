/**
 * Every localised content file (data/<lang>/<name>.json) against the French reference. Generic: a new file
 * (faits, potins) is covered as soon as it lands. Volumes of the French files are in content.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { similar } from '../src/core/util';
import { textsOf } from '../src/i18n';
import { CATEGORIES, FORBIDDEN, LENGTH_PERCENT, MAX, THEMES } from './limits';
import { BRAZILIAN } from './words';

type Item = Record<string, unknown> & { id: string };
const FILES = import.meta.glob('../src/content/data/**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

/** The lists of a file: synchro is { words, rules }, every other file is one list. */
const lists = (data: unknown): Record<string, Item[]> => (Array.isArray(data) ? { items: data as Item[] } : (data as Record<string, Item[]>));

/** The splits content.test.ts counts in French. */
const SPLIT: Record<string, string> = { faits: 'pack', potins: 'pack', invites: 'duel', meche: 'level', ecart: 'level', coup: 'level' };
const count = (list: Item[], key: string) => {
  const c: Record<string, number> = {};
  for (const x of list) c[String(x[key])] = (c[String(x[key])] ?? 0) + 1;
  return c;
};

const plain = (s: string) => s.normalize('NFD').replace(/\p{Mn}/gu, '');

/** Ids, enums and proof quotes are not the language's own text. */
const NOT_TEXT = new Set(['id', 'url', 'quote', 'kind', 'level', 'theme', 'pack', 'checkedAt']);
const strings = (node: unknown): string[] => {
  if (typeof node === 'string') return [node];
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => (NOT_TEXT.has(k) ? [] : strings(v)));
  return [];
};
const TYPO = {
  en: /'|"|\.\.\.|[«»—·]|[ \u00a0\u202f]([;?!]|:(?=\s|$))|\p{Extended_Pictographic}/u,
  pt: /'|"|\.\.\.|[“”—·]|«\s|\s»|[ \u00a0\u202f]([;?!]|:(?=\s|$))|\p{Extended_Pictographic}/u,
};

/** Correct pt-PT that the interface list rejects: « toda a gente » (everybody), the birthday song, « fato » (suit, costume). */
const PT_OK = /toda a gente|Parabéns a você|fato largo|fato dos caretos/gi;

/** « Beijinhos » is how a phone call ends in Portugal, no contact: allowed only as the whole text. */
const SIGN_OFF = /^beijinhos(, beijinhos)?$/;

/** A new language directory must be added here (and to tests/limits.ts), or nothing below would check it. */
const LANGS = ['en', 'pt'] as const;
const NAMES = Object.keys(FILES).flatMap((p) => /\/data\/(\w+)\.json$/.exec(p)?.[1] ?? []).sort();

it('every language directory is known and holds the same files as French', () => {
  const byDir: Record<string, string[]> = {};
  for (const path of Object.keys(FILES)) {
    const m = /\/data\/(.+)\/(\w+)\.json$/.exec(path);
    if (m) (byDir[m[1]] ??= []).push(m[2]);
  }
  expect(Object.keys(byDir).sort()).toEqual([...LANGS]);
  for (const l of LANGS) expect(byDir[l].sort(), l).toEqual(NAMES);
});

/** The text that makes an item what it is: two items must not share it, in one game or across games. */
const main = (x: Item) => (x.text ?? x.word ?? x.label ?? `${x.a} / ${x.b}`) as string;

it.each(LANGS)('%s: no duplicate text within or across games', (lang) => {
  const seen = new Map<string, string>();
  const dup: string[] = [];
  for (const [path, data] of Object.entries(FILES)) {
    if (!path.includes(`/data/${lang}/`)) continue;
    // A drawing word may also be a Synchro word: the two games never show a list of them.
    const game = path.endsWith('/trait.json') ? 'trait ' : '';
    for (const x of Object.values(lists(data)).flat()) {
      const key = game + plain(main(x)).toLowerCase().trim();
      if (seen.has(key)) dup.push(`${seen.get(key)} = ${x.id}`);
      else seen.set(key, x.id);
    }
  }
  expect(dup).toEqual([]);
});

it.each(LANGS)('%s: the pack samples are real items of the pack', (lang) => {
  const items = (name: string) => Object.values(lists(FILES[`../src/content/data/${lang}/${name}.json`])).flat();
  const packs = {
    dossiers: items('potins').filter((x) => x.pack === 'dossiers'),
    fetes: [...items('faits'), ...items('potins')].filter((x) => x.pack === 'fetes'),
    culottees: items('coup').filter((x) => x.level === 3),
  };
  const name = { en: 'Sam', pt: 'a Rita' }[lang];
  for (const [id, list] of Object.entries(packs)) {
    const texts = list.map((x) => (x.text as string).replace('{nom}', name).toLowerCase());
    const samples = textsOf(lang).common.packs[id as keyof typeof packs].samples;
    expect(samples.length, id).toBeGreaterThan(0);
    for (const s of samples) expect(texts, `${id}: ${s}`).toContain(s.toLowerCase());
  }
});

const localized = Object.entries(FILES).flatMap(([path, data]) => {
  const m = /\/data\/(en|pt)\/(\w+)\.json$/.exec(path);
  return m ? [{ lang: m[1] as 'en' | 'pt', name: m[2], data }] : [];
});

it('ids are unique across all languages', () => {
  const ids = Object.values(FILES).flatMap((d) => Object.values(lists(d)).flat().map((x) => x.id));
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
});

describe.each(localized)('contenu $lang/$name', ({ lang, name, data }) => {
  const fr = lists(FILES[`../src/content/data/${name}.json`]);
  const own = lists(data);
  const all = Object.values(own).flat();

  it('same lists, volumes and splits as French', () => {
    expect(Object.keys(own).sort()).toEqual(Object.keys(fr).sort());
    for (const [key, list] of Object.entries(own)) {
      expect(list.length, key).toBe(fr[key].length);
      if (SPLIT[name]) expect(count(list, SPLIT[name])).toEqual(count(fr[key], SPLIT[name]));
    }
  });
  it('ids are prefixed by the language, fields are those of French', () => {
    for (const [key, list] of Object.entries(own)) {
      const prefixes = new Set(fr[key].map((x) => x.id.split('-')[0]));
      const required = Object.keys(fr[key][0]).filter((f) => fr[key].every((x) => f in x));
      for (const x of list) {
        const [l, prefix] = x.id.split('-');
        expect(l === lang && prefixes.has(prefix), x.id).toBe(true);
        for (const f of required) {
          expect(typeof x[f], `${x.id}.${f}`).toBe(typeof fr[key][0][f]);
          expect(x[f], `${x.id}.${f}`).not.toBe('');
        }
      }
    }
  });
  it('lengths of tools/check.py', () => {
    const long = all.flatMap((x) => Object.entries(MAX[name]).flatMap(([field, max]) => {
      const limit = Math.floor((max * LENGTH_PERCENT[lang]) / 100);
      return [x[field] ?? []].flat().filter((v) => (v as string).length > limit).map((v) => `${x.id}.${field} > ${limit}: ${v}`);
    }));
    expect(long).toEqual([]);
  });
  it('themes, sizes, votes and other values are the allowed ones', () => {
    for (const x of all) {
      // Synchro rules have no theme; Trait and Coup Monté have none at all.
      if (THEMES[name] && !x.id.includes('-sr-')) expect(THEMES[name].split(' '), x.id).toContain(x.theme);
      if (name === 'faits' || name === 'trait' || 'difficulty' in x) expect([1, 2, 3], x.id).toContain(x.difficulty);
      if (name === 'faits') expect((x.truthAlt as string[] | undefined)?.length ?? 0, x.id).toBeLessThanOrEqual(4);
      if (name === 'meche') {
        expect([30, 60, 100], x.id).toContain(x.size);
        expect(x.sample, x.id).toHaveLength(5);
      }
      if (name === 'trait') expect([2, 3], x.id).toContain((x.features as string[]).length);
      if (name === 'ecart') {
        const votes = x.votes as number[];
        expect(votes, x.id).toHaveLength(2);
        expect(votes.every((v) => Number.isInteger(v) && v >= 0 && v <= 4) && votes[0] + votes[1] === 6, `${x.id} ${votes}`).toBe(true);
      }
      if (name === 'invites') expect(x.text, x.id).toMatch(/\?$/);
    }
  });
  it('has no alcohol, explicit or contact word', () => {
    // Source labels are Wikipedia article titles.
    const shown = all.flatMap(({ source: _source, ...x }) => strings(x));
    expect(shown.filter((s) => !SIGN_OFF.test(s) && FORBIDDEN[lang].test(plain(s)))).toEqual([]);
  });
  it('typography of the language', () => {
    expect(all.flatMap(strings).filter((s) => TYPO[lang].test(s))).toEqual([]);
  });
  if (lang === 'pt') it('has no Brazilian word', () => {
    expect(all.flatMap(strings).filter((s) => BRAZILIAN.test(s.replace(PT_OK, '')))).toEqual([]);
  });
  if (name === 'faits') it('every fact is sourced on the Wikipedia of its language, with a proof quote', () => {
    for (const f of all as (Item & { source: { label: string; url: string }; quote?: string; checkedAt?: string })[]) {
      expect(f.source.url, f.id).toMatch(new RegExp(`^https://${lang}\\.wikipedia\\.org/wiki/\\S+$`));
      expect(f.source.label, f.id).toBeTruthy();
      expect(f.quote, f.id).toBeTruthy();
      expect(f.checkedAt, f.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  if (name === 'faits' || name === 'potins') it('decoys are shaped like the French ones', () => {
    for (const q of all as (Item & { kind: string; text: string; truth?: string; decoys: string[] })[]) {
      expect(q.kind, q.id).toBe(name === 'faits' ? 'fait' : 'potin');
      expect(q.decoys, q.id).toHaveLength(3);
      expect(new Set(q.decoys.map((d) => d.toLowerCase())).size, q.id).toBe(3);
      for (const d of q.decoys) expect(d, q.id).not.toBe('');
      expect(q.text.split('___'), q.id).toHaveLength(2);
      expect(q.text.includes('{nom}'), q.id).toBe(name === 'potins');
      if (q.truth) expect(q.decoys.some((d) => similar(d, q.truth!)), q.id).toBe(false);
    }
  });
  if (name === 'faits' || name === 'potins') it('has the expected volumes', () => {
    expect(count(all, 'pack')).toEqual(name === 'faits' ? { free: 50, fetes: 13 } : { free: 40, dossiers: 20, fetes: 8 });
  });
  if (name === 'trait') it('uses the 10 categories of the language', () => {
    expect([...new Set(all.map((x) => x.category))].sort()).toEqual([...CATEGORIES[lang]].sort());
  });
});
