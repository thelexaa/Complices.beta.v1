/**
 * Every localised content file (data/<lang>/<name>.json) against the French reference. Generic: a new file
 * (faits, potins) is covered as soon as it lands. Volumes of the French files are in content.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { similar } from '../src/core/util';
import { BRAZILIAN, words } from './words';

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

// Same labels as tools/check.py in the studies repo.
const CATEGORIES = {
  en: ['Wild animal', 'Pet or farm animal', 'Household object', 'Kitchen', 'Sports and games', 'Job',
    'Place or landmark', 'Vehicle or machine', 'Nature and weather', 'Parties, vacations and hobbies'],
  pt: ['Animal selvagem', 'Animal de estimação ou de quinta', 'Objeto da casa', 'Cozinha', 'Desporto e jogos',
    'Profissão', 'Lugar ou monumento', 'Transporte e máquina', 'Natureza e meteorologia', 'Festas, férias e lazer'],
};
// Alcohol and explicit words of tools/check.py, plus physical contact. Matched without accents.
const FORBIDDEN = {
  en: words('beers?|wines?|vodkas?|whiske?ys?|drunk\\w*|booz\\w*|cocktails?|tequilas?|sex|sexy|sexual\\w*|nudes?|naked|porn\\w*|orgasm\\w*|kiss\\w*|hugs?|hugging|high[- ]five'),
  pt: words('cervejas?|vinhos?|vodkas?|bebad[oa]s?|shots?|ginjinhas?|licor(es)?|aguardentes?|sangrias?|sexo|sexy|sexua(l|is)|nu(a|s|as)?|porno\\w*|orgasmos?|beij\\w*|abrac\\w*'),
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
      for (const d of q.decoys) expect(d.length > 0 && d.length <= 46, `${q.id} « ${d} »`).toBe(true);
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
  if (name === 'coup') it('has no alcohol, explicit or contact word', () => {
    expect(all.flatMap(strings).filter((s) => FORBIDDEN[lang].test(plain(s)))).toEqual([]);
  });
});
