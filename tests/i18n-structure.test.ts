import { describe, expect, it } from 'vitest';
import type { Ns } from '../src/i18n/core';

/** Every namespace file of src/i18n/ns, each exporting one `{ fr, en, pt }`. */
const files = import.meta.glob<Record<string, Ns<object>>>('../src/i18n/ns/*.ts', { eager: true });
const namespaces = Object.entries(files).flatMap(([file, mod]) => Object.values(mod).map((ns) => [file.split('/').pop()!, ns] as const));

/** Where `other` departs from the French tree: keys, array lengths, function arity, kinds of value. */
function diff(fr: unknown, other: unknown, path: string): string[] {
  const kind = (v: unknown) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
  if (kind(fr) !== kind(other)) return [`${path}: ${kind(other)} instead of ${kind(fr)}`];
  if (typeof fr === 'function') {
    const n = (other as typeof fr).length;
    return n === fr.length ? [] : [`${path}: ${n} parameters instead of ${fr.length}`];
  }
  if (!fr || typeof fr !== 'object') return [];
  const a = fr as Record<string, unknown>, b = other as Record<string, unknown>;
  if (Array.isArray(fr) && fr.length !== (other as unknown[]).length) return [`${path}: ${(other as unknown[]).length} items instead of ${fr.length}`];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.flatMap((k) => (k in a && k in b ? diff(a[k], b[k], `${path}.${k}`) : [`${path}.${k}: ${k in a ? 'missing' : 'extra'}`]));
}

describe('structure of the texts', () => {
  it('reads every namespace', () => expect(namespaces.length).toBeGreaterThanOrEqual(11));
  it('spots a missing day, a dropped parameter and a missing key', () => {
    const fr = { days: ['a', 'b'], f: (a: number, b: number) => `${a}${b}`, k: 'x' };
    expect(diff(fr, { days: ['a'], f: (a: number) => `${a}` }, 't')).toEqual(['t.days: 1 items instead of 2', 't.f: 1 parameters instead of 2', 't.k: missing']);
  });
  describe.each(namespaces)('%s', (_, ns) => {
    it.each(['en', 'pt'] as const)('%s has the shape of fr', (l) => expect(diff(ns.fr, ns[l], l)).toEqual([]));
  });
});
