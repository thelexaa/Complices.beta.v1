import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { advance, fit, fold, hostNew, hostStart, nextRound, parsePub, pub, type HostGame } from '../src/net/mythoNet';
import { castVote, submitAnswer, type Question } from '../src/core/mytho';
import type { Peer } from '../src/net/transport';

const POOL: Question[] = [
  { id: 'f', kind: 'fait', text: 'Le cœur de la crevette est dans ___', truth: 'sa tête', decoys: ['sa queue', 'ses pattes', 'son dos'], pack: 'free' },
];
const me = { id: 'chost', name: 'Hôte', color: '#000' };
const guest = (cid: string): Peer => ({ id: 'peer-' + cid, isMe: false, presence: { role: 'guest', cid, name: cid } });

function phases(): HostGame[] {
  const out: HostGame[] = [];
  let h = fold(hostNew('abcd', me), [guest('cann'), guest('cbob')]);
  out.push(h);
  h = hostStart({ ...h, total: 1, mode: 'faits' }, POOL);
  out.push(h);
  for (const [i, p] of h.lobby.entries()) h = { ...h, game: submitAnswer(h.game!, p.id, 'mensonge ' + i).state };
  h = advance(h);
  out.push(h);
  for (const p of h.lobby) h = { ...h, game: castVote(h.game!, p.id, h.game!.round!.options.find((o) => !o.authors.includes(p.id))!.id) };
  h = advance(h);
  out.push(h, { ...h, after: 'scores' }, { ...h, after: 'end' });
  return out;
}

describe('parsePub', () => {
  it('accepts every phase of a real game after fit', () => {
    const hs = phases();
    expect(hs.map((h) => parsePub(JSON.parse(JSON.stringify(fit(pub(h))))) !== null)).toEqual(hs.map(() => true));
    expect(hs.map((h) => pub(h).ph)).toEqual(['lobby', 'write', 'vote', 'reveal', 'scores', 'end']);
  });

  it('accepts long custom texts once published', () => {
    let h = hostStart(fold(hostNew('abcd', me), [guest('cann'), guest('cbob')]), [{ ...POOL[0], text: 'x'.repeat(500) }]);
    h = nextRound(h, POOL);
    expect(parsePub(pub(h))).not.toBeNull();
  });

  it('rejects malformed objects', () => {
    for (const x of [null, undefined, 1, 'a', [], {}, { code: 'abcd' }]) expect(parsePub(x)).toBeNull();
  });

  it('rejects a valid pub with one wrong field', () => {
    const good = pub(phases()[3]) as unknown as Record<string, unknown>;
    expect(parsePub(good)).not.toBeNull();
    const bad: Record<string, unknown> = {
      code: 5, gid: null, ph: 'nope', ri: '1', tot: Infinity, q: 'x'.repeat(201), k: 'x', tg: 3, dc: ['a', 'b', 'c', 'd'], dn: [1], fd: 'x',
      op: [{ id: 'a', t: 4 }], rv: [{ id: 'a', t: 'b', tr: 'no', au: [], vo: [] }], rvi: NaN, g: [{ id: 'a' }], qid: {}, best: 3,
      pl: Array.from({ length: 13 }, () => ({ id: 'a', n: 'b', c: 'c', s: 0 })),
    };
    for (const [k, v] of Object.entries(bad)) expect(parsePub({ ...good, [k]: v }), k).toBeNull();
    expect(parsePub({ ...good, rv: [{ id: 'a', t: 'b', tr: true, au: [1], vo: [] }] })).toBeNull();
    expect(parsePub({ ...good, best: { t: 'a', au: [], f: 'x' } })).toBeNull();
  });

  it('never throws', () => {
    fc.assert(fc.property(fc.anything(), (x) => { parsePub(x); return true; }));
  });
});
