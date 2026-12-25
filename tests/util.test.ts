import { describe, expect, it } from 'vitest';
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
    expect(similar('1.300', '1300', 'fr')).toBe(false);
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
    check('en', false, ['six months', '6 months', '6', 'six'], ['sex months', 'six hours']);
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
