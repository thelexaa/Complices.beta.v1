import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './ecart.css';
import { aloneEligible, ecartGuess, ecartNew, ecartResolve, ecartRound, ranking, voters, type Dilemma, type EcartLevel, type EcartState } from '../core/ecart';
import { DILEMMAS } from '../content/ecart';
import { T } from '../i18n';
import type { Props } from '../store';
import { beep, byId, Chip, ContentLangNote, Lumieres, Podium, QuitTop, Scores, textLang, Top } from '../ui/kit';
import { reportSheet } from '../ui/feedback';

export interface EcartUI {
  step: 'setup' | 'guess' | 'count' | 'actual' | 'alone' | 'result' | 'end';
  s: EcartState;
  levels: EcartLevel[];
  custom: { a: string; b: string; id?: string }[];
  /** « Autre dilemme » uses in the current round. */
  rerolls?: number;
  rpp: 1 | 2;
}

const LEVELS: EcartLevel[] = ['tranquille', 'epice', 'perso'];

function poolOf(u: Pick<EcartUI, 'levels' | 'custom'>): Dilemma[] {
  const base = DILEMMAS.filter((d) => u.levels.includes(d.level));
  const perso: Dilemma[] = u.levels.includes('perso')
    ? u.custom.map((c, i) => ({ id: c.id ?? 'c' + i + c.a + c.b, a: c.a, b: c.b, level: 'perso' as const }))
    : [];
  return [...base, ...perso];
}

export function Ecart({ S, set }: Props) {
  const ui: EcartUI = S.ecart ?? { step: 'setup', s: ecartNew(S.players, 2), levels: ['tranquille'], custom: [], rpp: 2 };
  const up = (f: (u: EcartUI) => EcartUI) => set((s) => ({ ...s, ecart: f(s.ecart ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  /** Draws a dilemma (new round or swap) and records it in `seen.ecart`. */
  const go = (mk: (u: EcartUI, seen: string[]) => EcartUI) => set((s) => {
    const u = mk(s.ecart ?? ui, s.seen.ecart ?? []);
    const id = u.s.dilemma?.id;
    return { ...s, ecart: u, seen: id && !(s.seen.ecart ?? []).includes(id) ? { ...s.seen, ecart: [...(s.seen.ecart ?? []), id].slice(-400) } : s.seen };
  });
  const st = ui.s;
  const pl = st.players;
  const devin = byId(pl, st.devin);
  const d = st.dilemma;

  if (ui.step === 'setup' || !d || !devin) {
    const enough = S.players.length >= 3 && S.players.length <= 12;
    const pool = poolOf(ui);
    const toggle = (l: EcartLevel) => up((u) => {
      const has = u.levels.includes(l);
      if (has && u.levels.length === 1) return u;
      return { ...u, levels: has ? u.levels.filter((x) => x !== l) : [...u.levels, l] };
    });
    return (
      <div class="stack-lg">
        <Top title={T.common.games.ecart} onBack={home} />
        <ContentLangNote files={['ecart']} />
        <div class="paper stack">
          <h2>{T.common.games.ecart}</h2>
          <ul class="rules">
            <li><Pic d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z" />{T.ecart.rule1}</li>
            <li><Pic d="M12 4v16M6 10l6-6l6 6" />{T.ecart.rule2}</li>
            <li><Pic d="M4 12.5l5.5 5.5L20 6.5" />{T.ecart.rule3}</li>
          </ul>
        </div>
        <div class="paper stack">
          <strong>{T.ecart.players}</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">{T.ecart.needPlayers}</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>{T.ecart.editPlayers}</button>
          <strong>{T.ecart.levelsTitle}</strong>
          <div class="row">
            {LEVELS.map((l) => <button key={l} class="option" aria-pressed={ui.levels.includes(l)} onClick={() => toggle(l)}>{T.ecart.levels[l]}</button>)}
          </div>
          <p class="muted">{T.ecart.levelsHint}</p>
          {ui.levels.includes('perso') && <Custom ui={ui} up={up} />}
          <strong>{T.ecart.roundsPerPlayer}</strong>
          <div class="row">
            {([1, 2] as const).map((n) => <button key={n} class="option" aria-pressed={ui.rpp === n} onClick={() => up((u) => ({ ...u, rpp: n }))}>{n}</button>)}
          </div>
        </div>
        <button class="btn pink block sticky-cta" disabled={!enough || pool.length === 0} onClick={() => go((_, seen) => ({ ...ui, s: ecartRound(ecartNew(S.players, ui.rpp), poolOf(ui), Math.random, seen), step: 'guess', rerolls: 0 }))}>{T.ecart.start}</button>
        {pool.length === 0 && <p class="counter center" role="alert">{T.ecart.needCustom}</p>}
      </div>
    );
  }

  const quit = <QuitTop title={T.common.games.ecart} report={reportSheet(S, set, 'ecart')} onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', s: ecartNew(S.players, u.rpp) }))} />;
  const last = st.index === st.total - 1;
  const cards = (
    <div class="stack">
      {d.setup && <p class="ecart-setup" lang={d.level === 'perso' ? undefined : textLang(d.id)}>{d.setup}</p>}
      <div class="ecart-card a"><span class="kind">A</span><br /><span lang={d.level === 'perso' ? undefined : textLang(d.id)}>{d.a}</span></div>
      <p class="ecart-ou">{T.ecart.or}</p>
      <div class="ecart-card b"><span class="kind">B</span><br /><span lang={d.level === 'perso' ? undefined : textLang(d.id)}>{d.b}</span></div>
    </div>
  );
  const head = (
    <>
      {quit}
      <p class="counter center">{T.ecart.roundOf(Math.min(st.index + 1, st.total), st.total, last)}</p>
    </>
  );

  if (ui.step === 'guess') {
    const other = (ui.rerolls ?? 0) < 2 && poolOf(ui).length > 1 ? () => go((u, seen) => ({ ...u, s: ecartRound(u.s, poolOf(u), Math.random, seen), rerolls: (u.rerolls ?? 0) + 1 })) : undefined;
    return <Guess key={st.index} head={head} cards={cards} who={devin.name} max={voters(st)} other={other} onDone={(n) => {
      beep(523);
      up((u) => ({ ...u, s: ecartGuess(u.s, n), step: 'count' }));
    }} />;
  }

  if (ui.step === 'count') {
    return (
      <div class="stack-lg">
        {head}
        <Countdown onDone={() => up((u) => ({ ...u, step: 'actual' }))} />
        <p class="ecart-remind">{T.ecart.allVoteBut(devin.name)}</p>
        <p class="ecart-remind">{T.ecart.thumbs}</p>
      </div>
    );
  }

  if (ui.step === 'actual') {
    return <Actual key={st.index} head={head} who={devin.name} max={voters(st)} onDone={(n) => up((u) => (aloneEligible(n, voters(u.s))
      ? { ...u, s: { ...u.s, actual: n }, step: 'alone' }
      : { ...u, s: ecartResolve(u.s, n, null), step: 'result' }))} />;
  }

  if (ui.step === 'alone') {
    const others = pl.filter((p) => p.id !== st.devin);
    const done = (id: string | null) => up((u) => ({ ...u, s: ecartResolve(u.s, u.s.actual ?? 0, id), step: 'result' }));
    return (
      <div class="stack-lg">
        {head}
        <div class="paper stack">
          <h2>{T.ecart.aloneTitle}</h2>
          <p class="muted">{T.ecart.aloneHint}</p>
          <div class="row">
            {others.map((p) => <button key={p.id} class="option" onClick={() => done(p.id)}><Chip p={p} /></button>)}
          </div>
        </div>
        <button class="btn paper-btn block sticky-cta" onClick={() => done(null)}>{T.ecart.nobody}</button>
      </div>
    );
  }

  if (ui.step === 'result') {
    const h = st.history[st.history.length - 1];
    const diff = Math.abs(h.guess - h.actual);
    const verdict = diff === 0 ? T.ecart.bullseye : diff === 1 ? T.ecart.offByOne : T.ecart.missed;
    const al = byId(pl, h.alone ?? undefined);
    const gains: Record<string, number> = { [h.devin]: h.gain };
    if (h.alone) gains[h.alone] = h.aloneGain;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.ecart} onBack={home} />
        <div class="paper center stack" role="status">
          <Lumieres />
          <div class="bigword">{verdict}</div>
          <p>{T.ecart.recap(devin.name, h.guess, h.actual)}</p>
          <p>{h.gain > 0 ? T.ecart.gain(h.gain, devin.name) : T.ecart.noGain(devin.name)}</p>
          {al && <p>{T.ecart.aloneGain(al.name, h.aloneGain)}</p>}
        </div>
        <div class="paper"><Scores players={pl} scores={st.scores} gains={gains} /></div>
        <button class="btn pink block sticky-cta" onClick={() => go((u, seen) => u.s.over ? { ...u, step: 'end' } : { ...u, s: ecartRound(u.s, poolOf(u), Math.random, seen), step: 'guess', rerolls: 0 })}>
          {st.over ? T.ecart.seePodium : st.index === st.total - 1 ? T.ecart.lastRound : T.ecart.nextRound}
        </button>
      </div>
    );
  }

  const ranked = ranking(st);
  return (
    <div class="stack-lg">
      <Top title={T.common.games.ecart} onBack={home} />
      <div class="paper stack">
        <h2>{T.ecart.gameOver}</h2>
        <Podium ranked={ranked} />
        {ranked.length > 3 && <Scores players={ranked.slice(3).map((r) => r.player)} of={ranked.map((r) => r.player)} scores={st.scores} />}
      </div>
      <div class="stack sticky-cta">
        <button class="btn pink block" onClick={() => set((s) => ({ ...s, ecart: { ...ui, step: 'setup', s: ecartNew(s.players, ui.rpp) } }))}>{T.ecart.again}</button>
        <button class="btn paper-btn block" onClick={() => set((s) => ({ ...s, screen: 'home', ecart: { ...ui, step: 'setup', s: ecartNew(s.players, ui.rpp) } }))}>{T.ecart.homeBtn}</button>
      </div>
    </div>
  );
}

/** Small pictogram on a gel disc, for the rules. */
function Pic({ d }: { d: string }) {
  return <span class="pic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d={d} /></svg></span>;
}

function Stepper({ n, max, set, less, more }: { n: number; max: number; set: (n: number) => void; less: string; more: string }) {
  return (
    <div class="ecart-stepper">
      <button aria-label={less} disabled={n <= 0} onClick={() => set(n - 1)}>−</button>
      <output aria-live="polite">{n}</output>
      <button aria-label={more} disabled={n >= max} onClick={() => set(n + 1)}>+</button>
    </div>
  );
}

function Guess({ head, cards, who, max, other, onDone }: { head: JSX.Element; cards: JSX.Element; who: string; max: number; other?: () => void; onDone: (n: number) => void }) {
  const [n, setN] = useState(Math.floor(max / 2));
  return (
    <div class="stack-lg">
      {head}
      {cards}
      {other && <button class="ghost center" onClick={other}>{T.ecart.otherDilemma}</button>}
      <div class="paper center stack">
        <h2>{T.ecart.howManyA(who)}</h2>
        <Stepper n={n} max={max} set={setN} less={T.ecart.fewerA} more={T.ecart.moreA} />
      </div>
      <button class="btn pink block sticky-cta" onClick={() => onDone(n)}>{T.ecart.guessDone}</button>
    </div>
  );
}

function Actual({ head, who, max, onDone }: { head: JSX.Element; who: string; max: number; onDone: (n: number) => void }) {
  const [n, setN] = useState(0);
  return (
    <div class="stack-lg">
      {head}
      <div class="paper center stack">
        <h2>{T.ecart.howManyPicked}</h2>
        <p class="muted">{T.ecart.counter(who)}</p>
        <Stepper n={n} max={max} set={setN} less={T.ecart.fewerPickedA} more={T.ecart.morePickedA} />
      </div>
      <button class="btn mint block sticky-cta" onClick={() => onDone(n)}>{T.ecart.confirm}</button>
    </div>
  );
}

function Countdown({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    const ts = [
      setTimeout(() => { setN(2); beep(523); }, 800),
      setTimeout(() => { setN(1); beep(523); }, 1600),
      setTimeout(() => { setN(0); beep(1046, 300); }, 2400),
      setTimeout(onDone, 3600),
    ];
    return () => ts.forEach(clearTimeout);
  }, []);
  return (
    <div class="center" aria-live="assertive">
      <div key={n} class={'count count-anim' + (n === 0 ? ' go' : '')}>{n === 0 ? T.ecart.vote : n}</div>
    </div>
  );
}

function Custom({ ui, up }: { ui: EcartUI; up: (f: (u: EcartUI) => EcartUI) => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const ok = a.trim() !== '' && b.trim() !== '' && ui.custom.length < 30;
  return (
    <div class="ecart-add">
      <label>{T.ecart.optionA}<input class="field" value={a} maxLength={50} onInput={(e) => setA((e.target as HTMLInputElement).value)} /></label>
      <label>{T.ecart.optionB}<input class="field" value={b} maxLength={50} onInput={(e) => setB((e.target as HTMLInputElement).value)} /></label>
      <button class="ghost" disabled={!ok} onClick={() => { up((u) => ({ ...u, custom: [...u.custom, { a: a.trim().slice(0, 50), b: b.trim().slice(0, 50), id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }] })); setA(''); setB(''); }}>{T.ecart.addDilemma}</button>
      {ui.custom.map((c, i) => (
        <div class="ecart-item" key={c.id ?? i}>
          <span>{T.ecart.aOrB(c.a, c.b)}</span>
          <button class="ghost" aria-label={T.ecart.removeAOrB(c.a, c.b)} onClick={() => up((u) => ({ ...u, custom: u.custom.filter((_, j) => j !== i) }))}>{T.ecart.remove}</button>
        </div>
      ))}
      {ui.custom.length === 0 && <small>{T.ecart.noCustom}</small>}
    </div>
  );
}
