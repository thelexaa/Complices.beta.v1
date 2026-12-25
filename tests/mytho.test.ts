import { describe, expect, it } from 'vitest';
import { seeded, similar, normalize, fill } from '../src/core/util';
import {
  newGame, startRound, submitAnswer, startVote, castVote, scoreRound, votable, voters,
  missingAnswers, missingVotes, revealOrder, isLastRound, nextQuestion, type Question, type Player,
} from '../src/core/mytho';

const P: Player[] = [
  { id: 'a', name: 'Alice', color: '#f00' },
  { id: 'b', name: 'Bruno', color: '#0f0' },
  { id: 'c', name: 'Chloé', color: '#00f' },
];
const FAIT: Question = { id: 'f1', kind: 'fait', text: 'Les flamants roses sont roses à cause de ___', truth: 'leur alimentation', decoys: ['x'], pack: 'free' };
const POTIN: Question = { id: 'p1', kind: 'potin', text: 'Le pire job de {nom} : ___', decoys: [], pack: 'free' };

describe('util', () => {
  it('requires numbers to match exactly', () => {
    expect(similar('38 minutes', '36 minutes')).toBe(false);
    // Strict on purpose: numeric answers rely on truthAlt for accepted variants.
    expect(similar('38 minutes', '38 minutes !')).toBe(true);
  });
  it('inserts names literally', () => {
    expect(fill('Le pire job de {nom}', '$&')).toBe('Le pire job de $&');
  });
  it('elides de/que before a vowel or h', () => {
    expect(fill('Le pire job de {nom}', 'Inès')).toBe('Le pire job d’Inès');
    expect(fill('De {nom} ou que {nom}', 'Hugo')).toBe('D’Hugo ou qu’Hugo');
    expect(fill('lorsque {nom}, puisque {nom}', 'Émile')).toBe('lorsqu’Émile, puisqu’Émile');
    expect(fill('Le job de {nom}', 'Tom')).toBe('Le job de Tom');
    expect(fill('Le job de {nom}', 'Yann')).toBe('Le job de Yann');
    expect(fill('Le job de {nom} et {nom}', '$&')).toBe('Le job de $& et $&');
    expect(fill('Une idée de {nom}', 'Inès')).toBe('Une idée d’Inès');
  });
  it('normalizes accents, case and articles', () => {
    expect(normalize("L'Élan")).toBe('elan');
    expect(normalize('les  Crevettes !')).toBe('crevettes');
  });
  it('accepts small typos', () => {
    expect(similar('leur alimentation', 'Leur alimentaton')).toBe(true);
    expect(similar('chat', 'chien')).toBe(false);
  });
});

describe('mytho round, fact', () => {
  const rnd = seeded(1);
  let s = startRound(newGame(P, 3), FAIT, rnd);
  it('detects a player who writes the truth', () => {
    const res = submitAnswer(s, 'a', 'Leur alimentation');
    expect(res.result).toBe('truth');
    expect(res.state.round!.found).toEqual(['a']);
    expect(missingAnswers(res.state)).toContain('a');
    s = submitAnswer(res.state, 'a', 'la pollution').state;
    s = submitAnswer(s, 'b', 'le soleil').state;
    s = submitAnswer(s, 'c', 'Le Soleil').state;
    expect(missingAnswers(s)).toEqual([]);
  });
  it('gives the found bonus only on a first try', () => {
    let t = startRound(newGame(P, 3), FAIT, seeded(4));
    t = submitAnswer(t, 'b', 'le soleil').state;
    const again = submitAnswer(t, 'b', 'leur alimentation');
    expect(again.result).toBe('truth-again');
    expect(again.state.round!.found).toEqual([]);
  });
  it('accepts alternative wordings of the truth', () => {
    const q = { ...FAIT, truthAlt: ['ce qu’ils mangent'] };
    const r = submitAnswer(startRound(newGame(P, 3), q, seeded(5)), 'a', 'Ce qu’ils mangent');
    expect(r.result).toBe('truth');
  });
  it('merges duplicate lies and forbids voting for your own lie', () => {
    s = startVote(s, rnd);
    const r = s.round!;
    expect(r.options).toHaveLength(3);
    const soleil = r.options.find((o) => o.text === 'le soleil')!;
    expect(soleil.authors.sort()).toEqual(['b', 'c']);
    expect(votable(s, 'b').some((o) => o.id === soleil.id)).toBe(false);
    expect(castVote(s, 'b', soleil.id)).toBe(s);
  });
  it('scores truth votes, fooled players and found bonus', () => {
    const r = s.round!;
    const truth = r.options.find((o) => o.truth)!;
    const pollution = r.options.find((o) => o.text === 'la pollution')!;
    s = castVote(s, 'a', truth.id);
    s = castVote(s, 'b', pollution.id);
    s = castVote(s, 'c', truth.id);
    expect(missingVotes(s)).toEqual([]);
    s = scoreRound(s);
    // a: truth vote 2 + found 2 + fooled b 1 = 5 ; b: 0 ; c: 2
    expect(s.scores).toEqual({ a: 5, b: 0, c: 2 });
    expect(s.best?.text).toBe('la pollution');
    expect(revealOrder(s.round!).at(-1)!.truth).toBe(true);
    expect(s.history[0].truth).toBe('leur alimentation');
  });
});

describe('mytho round, potin', () => {
  it('the target writes the truth, does not vote, and scores per fooled voter', () => {
    const rnd = seeded(7);
    let s = startRound(newGame(P, 1), POTIN, rnd);
    const t = s.round!.targetId!;
    expect(s.round!.text).not.toContain('{nom}');
    expect(voters(s)).not.toContain(t);
    const others = P.map((p) => p.id).filter((id) => id !== t);
    s = submitAnswer(s, t, 'caissier de nuit').state;
    s = submitAnswer(s, others[0], 'clown').state;
    s = submitAnswer(s, others[1], 'dresseur de puces').state;
    s = startVote(s, rnd);
    const clown = s.round!.options.find((o) => o.text === 'clown')!;
    const puces = s.round!.options.find((o) => o.text === 'dresseur de puces')!;
    s = castVote(s, others[0], puces.id);
    s = castVote(s, others[1], clown.id);
    s = scoreRound(s); // last round => x2
    // Nobody found the target's truth: the target earns nothing (no reward for an absurd « truth »).
    expect(s.scores[t]).toBe(0);
    expect(s.scores[others[0]]).toBe(2);
    expect(isLastRound(s)).toBe(true);
  });
  it('the target scores per fooled voter when someone found the truth, capped at 3', () => {
    const many: Player[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id, color: '#000' }));
    let s = startRound(newGame(many, 3), POTIN, seeded(11));
    const t = s.round!.targetId!;
    const rest = many.map((p) => p.id).filter((id) => id !== t);
    s = submitAnswer(s, t, 'la vérité').state;
    rest.forEach((id, i) => { s = submitAnswer(s, id, 'mensonge numéro ' + i).state; });
    s = startVote(s, seeded(2));
    const truth = s.round!.options.find((o) => o.truth)!;
    const lie = s.round!.options.find((o) => !o.truth && o.authors[0] === rest[0])!;
    s = castVote(s, rest[0], truth.id);
    for (const id of rest.slice(1)) s = castVote(s, id, lie.id);
    s = scoreRound(s);
    expect(s.scores[t]).toBe(3);
  });
  it('a liar who wrote the target’s truth before the target still earns the found bonus', () => {
    let s = startRound(newGame(P, 3), POTIN, seeded(7));
    const t = s.round!.targetId!;
    const [o1, o2] = P.map((p) => p.id).filter((id) => id !== t);
    s = submitAnswer(s, o1, 'caissier de nuit').state;
    s = submitAnswer(s, t, 'Caissier de nuit').state;
    s = submitAnswer(s, o2, 'clown').state;
    s = startVote(s, seeded(1));
    expect(s.round!.found).toEqual([o1]);
  });
  it('spreads potin targets across players', () => {
    const rnd = seeded(3);
    let s = newGame(P, 6);
    const targets: string[] = [];
    for (let i = 0; i < 3; i++) {
      s = startRound(s, POTIN, rnd);
      targets.push(s.round!.targetId!);
      s = { ...s, history: [...s.history, { question: '', truth: '', targetId: s.round!.targetId }] };
    }
    expect(new Set(targets).size).toBe(3);
  });
  it('alternates facts and potins in melange mode', () => {
    const s = newGame(P, 4);
    expect(nextQuestion([FAIT, POTIN], s, 'melange').kind).toBe('fait');
    expect(nextQuestion([FAIT, POTIN], { ...s, history: [{ question: '', truth: '' }] }, 'melange').kind).toBe('potin');
  });
});

describe('mytho, target without answer', () => {
  it('stores an empty truth option with a flag, worded at display', () => {
    const s = startVote(startRound(newGame(P, 1), POTIN, seeded(7)), seeded(1));
    expect(s.round!.options).toMatchObject([{ text: '', truth: true, noAnswer: true }]);
  });
});
