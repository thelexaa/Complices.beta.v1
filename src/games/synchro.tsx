import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { compatibility, compatLabel, duelScore, synchroNew, synchroNextPair, synchroRound, synchroStart, SYNCHRO_MAX, type SynchroState } from '../core/others';
import { deNom, pick } from '../core/util';
import { SYNCHRO_RULES, SYNCHRO_WORDS } from '../content/others';
import type { Props } from '../store';
import { beep, byId, Chip, Haptics, QuitTop, Top } from '../ui/kit';

export interface SynchroUI {
  step: 'setup' | 'duel' | 'count' | 'judge' | 'result' | 'board';
  s: SynchroState;
  start: string;
  rule: string;
}

/** Rule by id; an unknown value (old save holding a label) falls back to the first rule. */
const ruleOf = (id: string) => SYNCHRO_RULES.find((r) => r.id === id) ?? SYNCHRO_RULES[0];

/** Draws a start word, preferring ids not seen yet, and records it in `seen.synchro`. */
function drawStart(seen: string[]) {
  const fresh = SYNCHRO_WORDS.filter((w) => !seen.includes(w.id));
  const w = pick(fresh.length ? fresh : SYNCHRO_WORDS);
  return { word: w.word, seen: (fresh.length ? [...seen, w.id] : [w.id]).slice(-400) };
}

export function Synchro({ S, set }: Props) {
  const ui: SynchroUI = S.synchro ?? { step: 'setup', s: synchroNew(S.players), start: '', rule: SYNCHRO_RULES[0].id };
  const up = (f: (u: SynchroUI) => SynchroUI) => set((s) => ({ ...s, synchro: f(s.synchro ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  const c = ui.s.current;
  const pl = ui.s.players;
  const A = byId(pl, c?.a);
  const B = byId(pl, c?.b);
  const newDuel = () => set((st) => {
    const u = st.synchro ?? ui;
    const d = drawStart(st.seen.synchro ?? []);
    const s = synchroStart(u.s, synchroNextPair(u.s));
    return { ...st, seen: { ...st.seen, synchro: d.seen }, synchro: { ...u, s, step: 'duel', start: d.word } };
  });

  if (ui.step === 'setup' || !c || !A || !B) {
    const enough = S.players.length >= 2;
    return (
      <div class="stack-lg">
        <Top title="Synchro" onBack={home} />
        <div class="paper stack">
          <h2>Synchro</h2>
          <p>Deux joueurs. Au top, chacun dit un mot à voix haute, en même temps. Pas le même ? Au top suivant, chacun cherche un mot qui relie les deux derniers mots dits. Jusqu’à ce que vos cerveaux se rejoignent.</p>
          <p class="muted">Exemple : « plage » et « soleil »… puis « été » et « vacances »… puis « vacances » et « vacances » !</p>
        </div>
        <div class="paper stack">
          <strong>Joueurs</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">Il faut au moins 2 joueurs.</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>Modifier les joueurs</button>
          <strong>Contrainte</strong>
          <div class="options">
            {SYNCHRO_RULES.map((r) => <button key={r.id} class="option" aria-pressed={ruleOf(ui.rule).id === r.id} onClick={() => up((u) => ({ ...u, rule: r.id }))}>{r.label}</button>)}
          </div>
        </div>
        <button class="btn pink block sticky-cta" disabled={!enough} onClick={() => set((s) => {
          const ids = (ps: { id: string }[]) => ps.map((p) => p.id).sort().join();
          const base = s.synchro && ids(s.synchro.s.players) === ids(s.players) ? s.synchro : { ...ui, s: synchroNew(s.players) };
          const st = synchroStart(base.s, synchroNextPair(base.s));
          const d = drawStart(s.seen.synchro ?? []);
          return { ...s, seen: { ...s.seen, synchro: d.seen }, synchro: { ...base, rule: ruleOf(ui.rule).id, s: st, step: 'duel', start: d.word } };
        })}>Premier duel</button>
      </div>
    );
  }

  const quit = <QuitTop title="Synchro" onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', s: { ...u.s, current: null } }))} />;
  const lastWords = c.words[c.words.length - 1];

  if (ui.step === 'duel') {
    return (
      <div class="stack-lg">
        {quit}
        <div class="vs">
          <div class="who"><Chip p={A} /></div><div class="display">et</div><div class="who"><Chip p={B} /></div>
        </div>
        <div class="paper center stack">
          {c.rounds === 0 ? (
            <>
              <p>Mot de départ</p>
              <div class="bigword">{ui.start}</div>
              <p class="muted">Au top, dites chacun un mot qui vous fait penser à « {ui.start} ».</p>
            </>
          ) : lastWords && (lastWords[0] || lastWords[1]) ? (
            <>
              <p>Vos derniers mots</p>
              <div class="bigword">{lastWords[0] || '…'}</div>
              <div class="display">+</div>
              <div class="bigword">{lastWords[1] || '…'}</div>
              <p class="muted">Trouvez le mot qui relie les deux.</p>
            </>
          ) : (
            <p>Pensez à vos deux derniers mots, et cherchez le mot qui les relie.</p>
          )}
          <p><span class="pill">{ruleOf(ui.rule).short}</span></p>
        </div>
        <button class="btn pink block sticky-cta" onClick={() => { beep(523); up((u) => ({ ...u, step: 'count' })); }}>3, 2, 1… Top !</button>
        <p class="counter center">Essai {c.rounds + 1} sur {SYNCHRO_MAX}</p>
      </div>
    );
  }

  if (ui.step === 'count') return <Countdown onDone={() => up((u) => ({ ...u, step: 'judge' }))} />;

  if (ui.step === 'judge') return <Judge key={c.rounds} a={A.name} b={B.name} quit={quit} onJudge={(m, wa, wb) => up((u) => {
    const s = synchroRound(u.s, m, wa, wb);
    return { ...u, s, step: s.current!.success === null ? 'duel' : 'result' };
  })} />;

  if (ui.step === 'result') {
    const score = duelScore(c);
    return (
      <div class="stack-lg">
        <Top title="Synchro" onBack={home} />
        <div class="paper center stack">
          <div class="bigword">{c.success ? 'Synchro !' : 'Deux planètes'}</div>
          <p>{A.name} et {B.name} {c.success ? `se sont rejoints en ${c.rounds} essai${c.rounds > 1 ? 's' : ''}.` : `n’ont pas trouvé en ${SYNCHRO_MAX} essais.`}</p>
          <div class="meter" aria-label={`Compatibilité ${score} sur 100`}><div style={{ width: score + '%' }} /></div>
          <strong>{score} / 100 : {compatLabel(score)}</strong>
          {c.words.some(([x, y]) => x || y) && (
            <p class="muted">{[ui.start, ...c.words.map(([x, y]) => (x && y ? `${x} / ${y}` : x || y || '…'))].join(', puis ')}</p>
          )}
        </div>
        <button class="btn pink block sticky-cta" onClick={newDuel}>Duel suivant</button>
        <button class="ghost" style={{ width: '100%' }} onClick={() => up((u) => ({ ...u, step: 'board' }))}>Tableau des duos</button>
      </div>
    );
  }

  // board
  const list = compatibility(ui.s);
  return (
    <div class="stack-lg">
      <Top title="Synchro" onBack={home} />
      <div class="paper stack">
        <h2>Les duos</h2>
        {list.length === 0 && <p>Aucun duel joué pour l’instant.</p>}
        {list.map((e, i) => (
          <div key={e.a + e.b} class="stack">
            <div class="row between"><span><Chip p={byId(pl, e.a)} /> <Chip p={byId(pl, e.b)} /></span><strong>{e.score}</strong></div>
            <div class="meter"><div style={{ width: e.score + '%' }} /></div>
            <small>{i === 0 && e.score > 0 ? 'Le duo le plus synchro, ' : ''}{compatLabel(e.score).toLowerCase()}{e.games > 1 ? `, ${e.games} duels` : ''}</small>
          </div>
        ))}
      </div>
      <button class="btn pink block sticky-cta" onClick={newDuel}>Duel suivant</button>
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
    <div class="passwrap center" aria-live="assertive">
      <div key={n} class={'count count-anim' + (n === 0 ? ' go' : '')}>{n === 0 ? 'Top !' : n}</div>
      {n === 0 && <Haptics kind="medium" />}
    </div>
  );
}

function Judge({ a, b, onJudge, quit }: { a: string; b: string; onJudge: (match: boolean, wa: string, wb: string) => void; quit: JSX.Element }) {
  const [wa, setWa] = useState('');
  const [wb, setWb] = useState('');
  return (
    <div class="stack-lg">
      {quit}
      <div class="paper stack">
        <h2>Même mot ?</h2>
        <p class="muted">Facultatif : notez vos mots pour les garder sous les yeux au prochain essai.</p>
        <div class="row">
          <input class="field grow" placeholder={`Mot ${deNom(a)}`} value={wa} maxLength={30} onInput={(e) => setWa((e.target as HTMLInputElement).value)} style={{ flexBasis: '45%' }} />
          <input class="field grow" placeholder={`Mot ${deNom(b)}`} value={wb} maxLength={30} onInput={(e) => setWb((e.target as HTMLInputElement).value)} style={{ flexBasis: '45%' }} />
        </div>
      </div>
      <button class="btn mint block sticky-cta" onClick={() => onJudge(true, wa.trim(), wb.trim())}>Même mot !</button>
      <button class="ghost" style={{ width: '100%', minHeight: '52px' }} onClick={() => onJudge(false, wa.trim(), wb.trim())}>Pas le même, on réessaie</button>
    </div>
  );
}
