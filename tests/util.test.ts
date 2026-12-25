import { describe, expect, it } from 'vitest';
import { deNom, fill, foldName, ranks, similar } from '../src/core/util';
import { nameTaken } from '../src/store';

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

describe('name token', () => {
  it('accepts the token of each language and elides in French only', () => {
    for (const t of ['{nom}', '{name}', '{nome}']) expect(fill('Le job de ' + t, 'Inès')).toBe('Le job d’Inès');
    expect(fill('The job of {name}, que {nom}', 'Anne', 'en')).toBe('The job of Anne, que Anne');
    expect(fill('O trabalho de {nome}', 'Inês', 'pt')).toBe('O trabalho de Inês');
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
