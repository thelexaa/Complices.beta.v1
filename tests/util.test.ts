import { describe, expect, it } from 'vitest';
import { NUMBER_WORDS } from '../src/core/numbers';
import { LANGS, type Lang } from '../src/i18n/core';
import { deNom, fill, foldName, ranks, seeded, similar } from '../src/core/util';
import { nameTaken } from '../src/store';
import { questionLang } from '../src/content/mytho';
import { isTruth, newGame, startRound, type Question } from '../src/core/mytho';

describe('ranks', () => {
  it('shares the rank on ties, then skips (1, 2, 2, 4)', () => {
    expect(ranks([10, 8, 8, 5])).toEqual([1, 2, 2, 4]);
    expect(ranks([7, 7, 7])).toEqual([1, 1, 1]);
    expect(ranks([9, 4, 4, 4, 0])).toEqual([1, 2, 2, 2, 5]);
    expect(ranks([])).toEqual([]);
  });
});

describe('leading articles', () => {
  it('ignores those of French, English and Portuguese', () => {
    for (const [a, b] of [['o gato', 'gato'], ['uma banana', 'banana'], ['the cat', 'cat'], ['a dog', 'dog'], ['the Eiffel Tower', 'Eiffel Tower'], ['le chat', 'chat'], ['l’Élan', 'elan']]) expect(similar(a, b), a).toBe(true);
    expect(similar('the cat', 'dog')).toBe(false);
  });
});

describe('thousands separators follow the content language', () => {
  it('French and Portuguese keep the decimal comma', () => {
    for (const l of ['fr', 'pt'] as const) {
      expect(similar('1,500', '1500', l), l).toBe(false);
      expect(similar('1,500', '1 500', l), l).toBe(false);
      expect(similar('1 500', '1500', l), l).toBe(true);
      expect(similar('1\u202f500', '1500', l), l).toBe(true);
      expect(similar('2,5', '2,5', l), l).toBe(true);
    }
    expect(similar('1.300', '1300', 'pt')).toBe(true);
    expect(similar('1.300', '1300', 'fr')).toBe(true);
  });
  it('reads 12.000 as twelve thousand in French and Portuguese, twelve in English', () => {
    for (const l of ['fr', 'pt'] as const) {
      expect(similar('12.000', '12 000', l), l).toBe(true);
      expect(similar('12.000', '12', l), l).toBe(false);
    }
    expect(similar('12.000', '12 000', 'en')).toBe(false);
    expect(similar('12.000', '12', 'en')).toBe(true);
  });
  it('English joins the comma, not the dot', () => {
    for (const s of ['1,300', '1 300']) expect(similar(s, '1300', 'en'), s).toBe(true);
    expect(similar('1,234,567', '1234567', 'en')).toBe(true);
    expect(similar('1.300', '1300', 'en')).toBe(false);
  });
  it('leaves dates and years alone', () => {
    for (const l of ['fr', 'en', 'pt'] as const) {
      expect(similar('1998 200', '1998200', l), l).toBe(false);
      expect(similar('14/07/1789', '14 07 1789', l), l).toBe(true);
      expect(similar('em 1732', '1732', l), l).toBe(false);
    }
    expect(similar('July 4, 1776', 'july 4 1776', 'en')).toBe(true);
  });
  it('a custom question written under an English interface reads English numbers', () => {
    const q: Question = { id: 'custom-0-1', kind: 'potin', text: '{nom}: ___', decoys: [], pack: 'dossiers' };
    const players = ['a', 'b', 'c'].map((id) => ({ id, name: id, color: '#000' }));
    const g = startRound(newGame(players, 1), q, seeded(1), 'en');
    expect(isTruth({ ...g.round!, truth: '1300' }, '1,300')).toBe(true);
  });
});

describe('name token', () => {
  it('accepts the token of each language and elides in French only', () => {
    for (const t of ['{nom}', '{name}', '{nome}']) expect(fill('Le job de ' + t, 'Inès')).toBe('Le job d’Inès');
    expect(fill('The job of {name}, que {nom}', 'Anne', 'en')).toBe('The job of Anne, que Anne');
    expect(fill('O trabalho de {nome}', 'Inês', 'pt')).toBe('O trabalho de Inês');
  });
  it('elides a French question shown under an English or Portuguese interface', () => {
    const q: Question = { id: 'x', kind: 'potin', text: 'Le pire job de {nom}', decoys: [], pack: 'free' };
    for (const ui of ['en', 'pt'] as const) expect(fill(q.text, 'Anne', questionLang(q, ui))).toBe('Le pire job d’Anne');
    expect(questionLang({ ...q, id: 'custom-0-1' }, 'en')).toBe('en');
    expect(fill(q.text, 'Anne', questionLang({ ...q, id: 'custom-fr-0-1' }, 'pt'))).toBe('Le pire job d’Anne');
  });
});

describe('deNom', () => {
  it('elides before a vowel or h', () => {
    expect(deNom('Inès')).toBe('d’Inès');
    expect(deNom('Hugo')).toBe('d’Hugo');
    expect(deNom('Élodie')).toBe('d’Élodie');
  });
  it('keeps « de » otherwise', () => {
    expect(deNom('Marc')).toBe('de Marc');
    expect(deNom('Yanis')).toBe('de Yanis');
  });
});

describe('nameTaken', () => {
  const pl = [{ id: 'a', name: 'Inès', color: '#fff' }];
  it('refuses the exact name and variants', () => {
    expect(nameTaken('Inès', pl)).toBe(true);
    expect(nameTaken('ines', pl)).toBe(true);
    expect(nameTaken('  INÈS ', pl)).toBe(true);
    expect(nameTaken('Inés', pl)).toBe(true);
    expect(nameTaken('Ines Marie', pl)).toBe(false);
  });
  it('folds', () => expect(foldName(' Éloïse ')).toBe('eloise'));
});

describe('numbers are never typos of each other', () => {
  const check = (lang: 'fr' | 'en' | 'pt', ok: boolean, truths: string[], typed: string[]) => {
    for (const s of typed) expect(truths.some((t) => similar(s, t, lang)), s).toBe(ok);
  };
  it('refuses another number, written in words', () => {
    check('en', false, ['40 minutes', '40', 'forty minutes'], ['fifty minutes', 'fourteen minutes', '40 hours']);
    check('en', false, ['639', 'six hundred thirty-nine', 'six hundred and thirty-nine', 'six hundred thirty-nine years'], ['six hundred thirty-five', 'five hundred thirty-nine', 'nine hundred thirty-nine']);
    check('en', false, ['2.5', 'two and a half', '2.5 times', 'two and a half times'], ['ten and a half', 'ten and a half times', '25', '2']);
    check('en', false, ['six months', '6 months', '6', 'six'], ['six hours']);
    check('pt', false, ['8 de dezembro', 'oito de dezembro', 'dia 8 de dezembro', '8 dezembro', '8'], ['oito de novembro', 'oito de setembro', 'dois de dezembro']);
    check('pt', false, ['doze', '12', '12 caixas', 'doze caixas', '12 caixas automáticos'], ['onze caixas', 'dois caixas']);
    check('fr', false, ['mille', '1 000', '1000', 'un millier'], ['deux mille', 'dix mille']);
    check('fr', false, ['cinquante-deux', '52'], ['cinquante-trois', 'soixante-deux']);
    check('fr', false, ['un cinquième'], ['un sixième']);
  });
  it('reads number words as values, with typos allowed on the other words', () => {
    check('en', true, ['40 minutes'], ['forty minutes', 'forty minuts', '40mins']);
    check('pt', true, ['40 minutos'], ['quarenta minutos', '40min']);
    check('fr', true, ['40 minutes'], ['quarante minutes']);
    check('en', true, ['639'], ['six hundred thirty-nine', 'six hundred and thirty-nine']);
    check('en', true, ['10.5'], ['ten and a half']);
    check('pt', true, ['2 horas'], ['duas horas', '2h']);
    check('pt', true, ['8 de dezembro'], ['oito de dezembro']);
    check('fr', true, ['99', '1 000 000'], ['quatre-vingt-dix-neuf', 'un million']);
    check('fr', true, ['vingt et une heures'], ['21 h', '21 heures']);
    check('fr', true, ['12 000'], ['douze mille']);
  });
  it('reads glued and abbreviated units, converting km', () => {
    check('en', true, ['1300 meters'], ['1300m', '1,300m', '1300 m', '1300 metres', '1.3 km']);
    check('fr', true, ['1300 m'], ['1,3 km', '1300 mètres']);
    check('pt', true, ['1300 metros'], ['1,3 km', '1.300m']);
    check('en', false, ['1300 meters'], ['1400m', '1300 km', '13 km', '1300 ft']);
  });
});

describe('identifiers, currency words and large numbers', () => {
  const same = (lang: Lang, ok: boolean, pairs: [string, string][]) => {
    for (const [a, b] of pairs) {
      expect(similar(a, b, lang), `${lang}: ${a} / ${b}`).toBe(ok);
      expect(similar(b, a, lang), `${lang}: ${b} / ${a}`).toBe(ok);
    }
  };
  it.each(LANGS)('%s: digits glued to letters are identifiers', (l) => {
    same(l, false, [['Airbus A380', 'Airbus A330'], ['A380', 'A330'], ['iPhone13', 'iPhone12'], ['ma PS4', 'ma PS5'], ['G7', 'G8'], ['MP3', 'MP4'], ['B12', 'B17'], ['N66', 'N68'],
      ['10h30', '10h45'], ['10h30 du soir', '10h45 du soir'], ['2h30 du matin', '2h50 du matin'], ['abcdefghij 5', 'abcdefghij']]);
    same(l, true, [['Airbus A380', 'airbus a380'], ['10h30 du soir', '10h30 du soire']]);
  });
  it('« cent » is a hundred in French words only', () => {
    for (const l of LANGS) same(l, false, [['5 cents', '500'], ['50 Cent', '5000']]);
    same('en', false, [['one cent', 'one hundred'], ['two cents', '200']]);
    same('fr', true, [['cent', '100'], ['deux cents', '200'], ['trois cent cinq', '305']]);
  });
  it('multiplies a larger scale', () => {
    same('pt', true, [['mil milhões', '1 000 000 000'], ['2 mil milhões', '2000000000'], ['um bilhão', '1000000000'], ['um bilião', '1 000 000 000 000'], ['um milhão e quinhentos mil', '1500000']]);
    same('fr', true, [['mille milliards', '1 000 000 000 000'], ['deux millions trois cent mille', '2300000']]);
  });
  it('tolerates typos when only one side holds a number', () => {
    for (const l of LANGS) same(l, true, [['Marko Polo', 'Marco Polo'], ['Agust Rodin', 'Auguste Rodin'], ['Agust Rodin', 'August Rodin'], ['fourty', 'forty'], ['fourty minutes', 'forty minutes'], ['le Pont Neuf', 'le pont neuff'], ['a marsh hare', 'a march hare'], ['frist aid kit', 'first aid kit']]);
  });
  it('reads years, days and ordinal dates', () => {
    same('en', true, [['11 yrs', '11 years'], ['1 yr', 'one year'], ['8th December', '8 December'], ['1st May', '1 May'], ['22nd May', '22 May'], ['3rd May', '3 May']]);
    same('pt', true, [['um dia', '1 dia'], ['11 anos', 'onze anos']]);
  });
});

describe.each(LANGS)('%s: numbers in words', (lang) => {
  it('has its table in src/core/numbers.ts', () => {
    expect(NUMBER_WORDS[lang], `add the number words of « ${lang} » to src/core/numbers.ts`).toBeTruthy();
  });
  it('refuses two close numbers', () => {
    const CLOSE: Partial<Record<Lang, [string, string]>> = { fr: ['deux heures', 'douze heures'], en: ['six hours', 'sixty hours'], pt: ['duas horas', 'doze horas'] };
    expect(CLOSE[lang], `add two close numbers of « ${lang} » here and its words to src/core/numbers.ts`).toBeDefined();
    expect(similar(...CLOSE[lang]!, lang)).toBe(false);
  });
});

const FACTS = import.meta.glob('../src/content/data/**/faits.json', { eager: true, import: 'default' }) as Record<string, { id: string; truth: string; truthAlt?: string[]; decoys: string[] }[]>;

describe.each(LANGS)('%s: the answers of the real facts', (lang) => {
  const facts = FACTS[`../src/content/data/${lang === 'fr' ? '' : lang + '/'}faits.json`];
  const accepted = (f: (typeof facts)[number]) => [f.truth, ...(f.truthAlt ?? [])];
  it('accepts the truth and its variants, refuses the decoys', () => {
    expect(facts).toHaveLength(63);
    const bad: string[] = [];
    for (const f of facts) {
      // As isTruth does: typed in capitals, each must match one of the list.
      for (const a of accepted(f)) if (!accepted(f).some((t) => similar(a.toUpperCase(), t, lang))) bad.push(`${f.id}: « ${a} » refused`);
      for (const d of f.decoys) if (accepted(f).some((a) => similar(d, a, lang))) bad.push(`${f.id}: decoy « ${d} » accepted`);
    }
    expect(bad).toEqual([]);
  });
});
