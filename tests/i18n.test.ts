import { describe, expect, it } from 'vitest';
import { detect, euros, LANGS, list, quote, resolve, textsOf } from '../src/i18n';

describe('language', () => {
  it('follows the first supported language of the device, else English', () => {
    expect([['fr-FR'], ['pt-BR'], ['pt-PT'], ['en-GB'], ['de-DE'], []].map(detect)).toEqual(['fr', 'pt', 'pt', 'en', 'en', 'en']);
    expect(detect(['de-DE', 'fr-CH'])).toBe('fr');
  });
  it('a chosen language wins over the device', () => {
    expect(resolve('auto', ['pt-PT'])).toBe('pt');
    expect(resolve('fr', ['pt-PT'])).toBe('fr');
  });
  it('formats prices and quotation marks', () => {
    expect(LANGS.map((l) => euros(l, 299))).toEqual(['2,99\u00A0€', '€2.99', '2,99\u00A0€']);
    expect(LANGS.map((l) => quote(l, 'x'))).toEqual(['«\u00A0x\u00A0»', '“x”', '«x»']);
  });
  it('joins names', () => {
    expect(LANGS.map((l) => list(l, ['A', 'B', 'C']))).toEqual(['A, B et C', 'A, B, and C', 'A, B e C']);
  });
  it('writes points and ranks', () => {
    const [fr, en, pt] = LANGS.map((l) => textsOf(l).common);
    expect([0, 1, 2].map(fr.pts)).toEqual(['0 pt', '1 pt', '2 pts']);
    expect([0, 1, 2].map(en.pts)).toEqual(['0 pts', '1 pt', '2 pts']);
    expect([0, 1, 2].map(pt.pts)).toEqual(['0 pts', '1 pt', '2 pts']);
    expect([1, 2, 3, 4, 11, 12, 13, 21].map((r) => en.rank(r, false))).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st']);
    expect([fr.rank(1, false), fr.rank(2, true)]).toEqual(['1er', '2e ex æquo']);
    expect(en.rank(2, true)).toBe('2nd (tied)');
    expect([pt.rank(1, false), pt.rank(2, true)]).toEqual(['1.º', '2.º emp.']);
  });
});

/** Calls a text function with 1, 2 and a list for every parameter, keeping the calls its signature accepts. */
function calls(fn: (...args: unknown[]) => unknown, path: string): unknown[] {
  const out = [1, 2, ['Ana', 'Bo']].flatMap((arg) => {
    try { return [fn(...Array(fn.length).fill(arg))]; } catch { return []; }
  });
  if (!out.length) throw new Error('no sample arguments for ' + path);
  return out;
}

/** Every string of a text tree, functions called, as [path, value]. */
function strings(node: unknown, path: string): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (typeof node === 'function') return calls(node as (...args: unknown[]) => unknown, path).flatMap((v) => strings(v, path));
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

const words = (list: string) => new RegExp(`(?<!\\p{L})(${list})(?!\\p{L})`, 'iu');
// « vocês » (the group) is fine in pt-PT, « você » is not.
// Brazilian words, then spellings from before the 1990 orthographic agreement.
const BRAZILIAN = words('pra|né|cadastro|cadastrar|banheiros?|geladeiras?|sorvetes?|pedágios?|café da manhã|equipes?|apert(a|e|em|ar)|cli(ca|que|quem|car)|planejar|ganhando|acç(ão|ões)|direcç(ão|ões)|recepç(ão|ões)|selecç(ão|ões)|óptim[oa]s?|actual|actualizar|act(ivo|iva|ivar)|exact[oa]s?|project[oa]s?|object[oa]s?|director|você|celular(es)?|telas?|compartilhar|salvar|salve|usuários?|times?|arquivos?|registros?|contatos?|fatos?|a gente|ônibus|trem|baixar|jogando|fazendo|estando|passando|tocando|escrevendo|esperando');
const BRITISH = words('colours?|favourites?|centres?|organised?|realised?|behaviours?|whilst|mum');

describe.each(LANGS)('texts in %s', (l) => {
  const all = strings(textsOf(l), '');
  const bad = (test: (s: string) => boolean) => all.filter(([, s]) => test(s));
  it('has no empty or padded string', () => {
    expect(all.length).toBeGreaterThan(50);
    expect(bad((s) => !s || s !== s.trim())).toEqual([]);
  });
  it('uses the typographic apostrophe', () => expect(bad((s) => s.includes("'"))).toEqual([]));
  if (l === 'pt') it('has no Brazilian word', () => expect(bad((s) => BRAZILIAN.test(s))).toEqual([]));
  if (l === 'en') it('has no French quotation mark', () => expect(bad((s) => /[«»]/.test(s))).toEqual([]));
  if (l === 'en') it('has no British spelling', () => expect(bad((s) => BRITISH.test(s))).toEqual([]));
});
