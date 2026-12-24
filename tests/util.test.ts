import { describe, expect, it } from 'vitest';
import { deNom, foldName, ptsText, rankLabel, ranks } from '../src/core/util';
import { nameTaken } from '../src/store';

describe('ranks', () => {
  it('shares the rank on ties, then skips (1, 2, 2, 4)', () => {
    expect(ranks([10, 8, 8, 5])).toEqual([1, 2, 2, 4]);
    expect(ranks([7, 7, 7])).toEqual([1, 1, 1]);
    expect(ranks([9, 4, 4, 4, 0])).toEqual([1, 2, 2, 2, 5]);
    expect(ranks([])).toEqual([]);
  });
  it('labels', () => {
    expect(rankLabel(1, false)).toBe('1er');
    expect(rankLabel(2, true)).toBe('2e ex æquo');
    expect(rankLabel(4, false)).toBe('4e');
  });
  it('writes points', () => {
    expect([0, 1, 3].map(ptsText)).toEqual(['0 pt', '1 pt', '3 pts']);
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
