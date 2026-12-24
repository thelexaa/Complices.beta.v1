import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './ecart.css';
import { aloneEligible, ecartGuess, ecartNew, ecartResolve, ecartRound, ranking, voters, type Dilemma, type EcartLevel, type EcartState } from '../core/ecart';
import { DILEMMAS } from '../content/ecart';
import type { Props } from '../store';
import { beep, byId, Chip, Lumieres, Podium, QuitTop, Scores, Top } from '../ui/kit';

export interface EcartUI {
  step: 'setup' | 'guess' | 'count' | 'actual' | 'alone' | 'result' | 'end';
  s: EcartState;
  levels: EcartLevel[];
  custom: { a: string; b: string; id?: string }[];
  /** « Autre dilemme » uses in the current round. */
  rerolls?: number;
  rpp: 1 | 2;
}

const LEVELS: { id: EcartLevel; label: string }[] = [
  { id: 'tranquille', label: 'Tranquille' },
  { id: 'epice', label: 'Épicé' },
  { id: 'perso', label: 'Perso' },
];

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
        <Top title="Le Grand Écart" onBack={home} />
        <div class="paper stack">
          <h2>Le Grand Écart</h2>
          <ul class="rules">
            <li><Pic d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z" />Le pronostiqueur devine combien de joueurs choisiront A. Les autres votent.</li>
            <li><Pic d="M12 4v16M6 10l6-6l6 6" />Au top, tous votent ensemble : pouce en l’air pour A, en bas pour B.</li>
            <li><Pic d="M4 12.5l5.5 5.5L20 6.5" />Un autre joueur compte. Pile juste : 3 points. À un près : 1 point. Seul contre tous : 2 points.</li>
          </ul>
        </div>
        <div class="paper stack">
          <strong>Joueurs</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">Il faut entre 3 et 12 joueurs.</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>Modifier les joueurs</button>
          <strong>Niveaux de dilemmes</strong>
          <div class="row">
            {LEVELS.map((l) => <button key={l.id} class="option" aria-pressed={ui.levels.includes(l.id)} onClick={() => toggle(l.id)}>{l.label}</button>)}
          </div>
          <p class="muted">Parle parfois d’ex ou de crush : à éviter si quelqu’un est mal à l’aise.</p>
          {ui.levels.includes('perso') && <Custom ui={ui} up={up} />}
          <strong>Manches par joueur</strong>
          <div class="row">
            {([1, 2] as const).map((n) => <button key={n} class="option" aria-pressed={ui.rpp === n} onClick={() => up((u) => ({ ...u, rpp: n }))}>{n}</button>)}
          </div>
        </div>
        <button class="btn pink block sticky-cta" disabled={!enough || pool.length === 0} onClick={() => go((_, seen) => ({ ...ui, s: ecartRound(ecartNew(S.players, ui.rpp), poolOf(ui), Math.random, seen), step: 'guess', rerolls: 0 }))}>Commencer</button>
        {pool.length === 0 && <p class="counter center" role="alert">Ajoute au moins un dilemme perso ou choisis un autre niveau.</p>}
      </div>
    );
  }

  const quit = <QuitTop title="Le Grand Écart" onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', s: ecartNew(S.players, u.rpp) }))} />;
  const last = st.index === st.total - 1;
  const cards = (
    <div class="stack">
      {d.setup && <p class="ecart-setup">{d.setup}</p>}
      <div class="ecart-card a"><span class="kind">A</span><br />{d.a}</div>
      <p class="ecart-ou">ou</p>
      <div class="ecart-card b"><span class="kind">B</span><br />{d.b}</div>
    </div>
  );
  const head = (
    <>
      {quit}
      <p class="counter center">Manche {Math.min(st.index + 1, st.total)} sur {st.total}{last ? ', points doublés' : ''}</p>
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
        <p class="ecart-remind">Tout le monde vote, sauf {devin.name}.</p>
        <p class="ecart-remind">Pouce en l’air : A. Pouce en bas : B.</p>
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
          <h2>Quelqu’un est seul contre tous ?</h2>
          <p class="muted">Un seul joueur du côté A ou du côté B, tous les autres de l’autre côté. Touche-le pour lui donner 2 points.</p>
          <div class="row">
            {others.map((p) => <button key={p.id} class="option" onClick={() => done(p.id)}><Chip p={p} /></button>)}
          </div>
        </div>
        <button class="btn paper-btn block sticky-cta" onClick={() => done(null)}>Personne</button>
      </div>
    );
  }

  if (ui.step === 'result') {
    const h = st.history[st.history.length - 1];
    const diff = Math.abs(h.guess - h.actual);
    const verdict = diff === 0 ? 'Dans le mille !' : diff === 1 ? 'À un près' : 'Raté';
    const al = byId(pl, h.alone ?? undefined);
    const gains: Record<string, number> = { [h.devin]: h.gain };
    if (h.alone) gains[h.alone] = h.aloneGain;
    return (
      <div class="stack-lg">
        <Top title="Le Grand Écart" onBack={home} />
        <div class="paper center stack" role="status">
          <Lumieres />
          <div class="bigword">{verdict}</div>
          <p>{devin.name} avait pronostiqué {h.guess}. Réel : {h.actual}.</p>
          <p>{h.gain > 0 ? `+${h.gain} pour ${devin.name}.` : `Rien pour ${devin.name}.`}</p>
          {al && <p>Seul contre tous : {al.name}, +{h.aloneGain}.</p>}
        </div>
        <div class="paper"><Scores players={pl} scores={st.scores} gains={gains} /></div>
        <button class="btn pink block sticky-cta" onClick={() => go((u, seen) => u.s.over ? { ...u, step: 'end' } : { ...u, s: ecartRound(u.s, poolOf(u), Math.random, seen), step: 'guess', rerolls: 0 })}>
          {st.over ? 'Voir le podium' : st.index === st.total - 1 ? 'Dernière manche, points doublés' : 'Manche suivante'}
        </button>
      </div>
    );
  }

  const ranked = ranking(st);
  return (
    <div class="stack-lg">
      <Top title="Le Grand Écart" onBack={home} />
      <div class="paper stack">
        <h2>Fin de partie</h2>
        <Podium ranked={ranked} />
        {ranked.length > 3 && <Scores players={ranked.slice(3).map((r) => r.player)} of={ranked.map((r) => r.player)} scores={st.scores} />}
      </div>
      <div class="stack sticky-cta">
        <button class="btn pink block" onClick={() => set((s) => ({ ...s, ecart: { ...ui, step: 'setup', s: ecartNew(s.players, ui.rpp) } }))}>Rejouer</button>
        <button class="btn paper-btn block" onClick={() => set((s) => ({ ...s, screen: 'home', ecart: { ...ui, step: 'setup', s: ecartNew(s.players, ui.rpp) } }))}>Accueil</button>
      </div>
    </div>
  );
}

/** Small pictogram on a gel disc, for the rules. */
function Pic({ d }: { d: string }) {
  return <span class="pic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d={d} /></svg></span>;
}

function Stepper({ n, max, set, label }: { n: number; max: number; set: (n: number) => void; label: string }) {
  return (
    <div class="ecart-stepper">
      <button aria-label={'Moins ' + label} disabled={n <= 0} onClick={() => set(n - 1)}>−</button>
      <output aria-live="polite">{n}</output>
      <button aria-label={'Plus ' + label} disabled={n >= max} onClick={() => set(n + 1)}>+</button>
    </div>
  );
}

function Guess({ head, cards, who, max, other, onDone }: { head: JSX.Element; cards: JSX.Element; who: string; max: number; other?: () => void; onDone: (n: number) => void }) {
  const [n, setN] = useState(Math.floor(max / 2));
  return (
    <div class="stack-lg">
      {head}
      {cards}
      {other && <button class="ghost center" onClick={other}>Autre dilemme</button>}
      <div class="paper center stack">
        <h2>{who}, combien choisiront A ?</h2>
        <Stepper n={n} max={max} set={setN} label="de joueurs pour A" />
      </div>
      <button class="btn pink block sticky-cta" onClick={() => onDone(n)}>Pronostic fait</button>
    </div>
  );
}

function Actual({ head, who, max, onDone }: { head: JSX.Element; who: string; max: number; onDone: (n: number) => void }) {
  const [n, setN] = useState(0);
  return (
    <div class="stack-lg">
      {head}
      <div class="paper center stack">
        <h2>Combien ont choisi A ?</h2>
        <p class="muted">Un joueur autre que {who} compte les pouces A et saisit le total.</p>
        <Stepper n={n} max={max} set={setN} label="de joueurs ayant choisi A" />
      </div>
      <button class="btn mint block sticky-cta" onClick={() => onDone(n)}>Valider</button>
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
      <div key={n} class={'count count-anim' + (n === 0 ? ' go' : '')}>{n === 0 ? 'Votez !' : n}</div>
    </div>
  );
}

function Custom({ ui, up }: { ui: EcartUI; up: (f: (u: EcartUI) => EcartUI) => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const ok = a.trim() !== '' && b.trim() !== '' && ui.custom.length < 30;
  return (
    <div class="ecart-add">
      <label>Option A<input class="field" value={a} maxLength={50} onInput={(e) => setA((e.target as HTMLInputElement).value)} /></label>
      <label>Option B<input class="field" value={b} maxLength={50} onInput={(e) => setB((e.target as HTMLInputElement).value)} /></label>
      <button class="ghost" disabled={!ok} onClick={() => { up((u) => ({ ...u, custom: [...u.custom, { a: a.trim().slice(0, 50), b: b.trim().slice(0, 50), id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }] })); setA(''); setB(''); }}>Ajouter ce dilemme</button>
      {ui.custom.map((c, i) => (
        <div class="ecart-item" key={c.id ?? i}>
          <span>{c.a} ou {c.b}</span>
          <button class="ghost" aria-label={`Retirer ${c.a} ou ${c.b}`} onClick={() => up((u) => ({ ...u, custom: u.custom.filter((_, j) => j !== i) }))}>Retirer</button>
        </div>
      ))}
      {ui.custom.length === 0 && <small>Aucun dilemme perso pour l’instant.</small>}
    </div>
  );
}
