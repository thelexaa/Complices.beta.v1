import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Player } from '../core/mytho';
import { traitAccuse, traitAddStroke, traitCurrent, traitNew, traitResolve, type Stroke, type TraitState } from '../core/others';
import { pick } from '../core/util';
import { findTraitWord, TRAIT_WORDS } from '../content/others';
import { T } from '../i18n';
import type { Props } from '../store';
import { byId, Chip, ContentLangNote, FitName, Haptics, Hold, Lumieres, Pass, QuitTop, Scores, textLang, Top, withLang } from '../ui/kit';
import { reportSheet } from '../ui/feedback';
import { Dot, SHAPES } from '../ui/Dot';
import { shapeOf } from '../store';
import { shareFonts } from '../ui/share';
import { ShareButton } from './mytho';

export interface TraitUI {
  step: 'setup' | 'pass' | 'secret' | 'draw' | 'accuse' | 'reveal' | 'result';
  t: TraitState | null;
  turn: number;
  scores: Record<string, number>;
  rounds: number;
}

/** A dealt word and its category keep the language they were dealt in. */
const wordLang = (t: TraitState) => textLang(findTraitWord(t.word, t.category)?.id);

const INK = ['#ff3b3b', '#2340ff', '#11a36a', '#ff8a2a', '#b03adf', '#14123a', '#e6007e', '#0097b2', '#8a5a00', '#6b7a00', '#5b6b8c', '#d4a000'];
const SIZE = 1000;

export function strokeColor(t: TraitState, id: string): string {
  return INK[Math.max(0, t.order.indexOf(id)) % INK.length];
}

/** Marker at the start of a stroke: the player's own shape in the stroke colour, ink outline. */
function marker(ctx: CanvasRenderingContext2D, x: number, y: number, shape: Path2D, color: string) {
  ctx.save();
  ctx.translate(x - 15, y - 15);
  ctx.scale(30 / 24, 30 / 24);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#14123a';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke(shape);
  ctx.fill(shape);
  ctx.restore();
}

function drawAll(ctx: CanvasRenderingContext2D, strokes: Stroke[], upto = Infinity, shapes: Record<string, Path2D> = {}) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  let budget = upto;
  for (const s of strokes) {
    if (budget <= 0) break;
    const n = Math.min(s.pts.length, budget);
    budget -= s.pts.length;
    ctx.strokeStyle = s.color;
    ctx.beginPath();
    s.pts.slice(0, n).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    if (n > 0 && shapes[s.by]) marker(ctx, s.pts[0][0], s.pts[0][1], shapes[s.by], s.color);
  }
}

/** Which stroke is whose: the shape and colour of each player who has drawn. */
function Legend({ strokes, players }: { strokes: Stroke[]; players: Player[] }) {
  const seen = [...new Map(strokes.map((s) => [s.by, s.color])).entries()];
  if (!seen.length) return null;
  return (
    <div class="legend row" role="group" aria-label={T.trait.legend}>
      {seen.map(([id, color]) => { const p = byId(players, id); return p ? <span key={id} class="chip"><Dot p={p} color={color} size={20} />{p.name}</span> : null; })}
    </div>
  );
}

function Board({ strokes, players, color, active, onStroke, replayKey }: { strokes: Stroke[]; players: Player[]; color: string; active: boolean; onStroke?: (pts: [number, number, number][]) => void; replayKey?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cur = useRef<[number, number, number][] | null>(null);
  const shapes = useMemo(() => Object.fromEntries(players.map((p) => [p.id, new Path2D(SHAPES[shapeOf(p.color)])])), [players]);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    if (replayKey === undefined) { drawAll(ctx, strokes, Infinity, shapes); return; }
    // Accelerated replay: every point in order, about 3 seconds in total.
    const total = strokes.reduce((n, s) => n + s.pts.length, 0);
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 3000);
      drawAll(ctx, strokes, Math.ceil(total * k), shapes);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [strokes, replayKey, shapes]);
  const pos = (e: PointerEvent): [number, number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * SIZE), Math.round(((e.clientY - r.top) / r.height) * SIZE), Math.round(performance.now())];
  };
  const down = (e: PointerEvent) => {
    // One finger only: a second finger or the palm must not join the stroke.
    if (!active || !e.isPrimary || cur.current) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    cur.current = [pos(e)];
  };
  const move = (e: PointerEvent) => {
    if (!cur.current || !e.isPrimary) return;
    const p = pos(e);
    const prev = cur.current[cur.current.length - 1];
    if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) < 3) return;
    cur.current.push(p);
    const ctx = ref.current!.getContext('2d')!;
    ctx.strokeStyle = color; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
  };
  const up = (e?: PointerEvent) => {
    if (e && !e.isPrimary) return;
    const pts = cur.current;
    cur.current = null;
    if (pts && pts.length >= 2) onStroke?.(pts.map(([x, y, t]) => [x, y, t - pts[0][2]] as [number, number, number]));
  };
  return (
    <>
      <div class="canvas-wrap">
        <canvas ref={ref} width={SIZE} height={SIZE} data-testid="board" aria-label={T.trait.board}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
      <Legend strokes={strokes} players={players} />
    </>
  );
}

export function Trait({ S, set }: Props) {
  const ui: TraitUI = S.trait ?? { step: 'setup', t: null, turn: 0, scores: {}, rounds: 0 };
  const up = (f: (u: TraitUI) => TraitUI) => set((s) => ({ ...s, trait: f(s.trait ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  const t = ui.t;
  const start = () => set((s) => {
    const u = s.trait ?? ui;
    // Same table only if it is exactly the same people, not just the same number.
    const ids = (ps: { id: string }[]) => ps.map((p) => p.id).sort().join();
    const sameTable = !!u.t && ids(u.t.players) === ids(s.players);
    const scores = sameTable ? u.scores : {};
    const seen = s.seen.trait ?? [];
    const fresh = TRAIT_WORDS.filter((w) => !seen.includes(w.id));
    const word = pick(fresh.length ? fresh : TRAIT_WORDS);
    return {
      ...s,
      seen: { ...s.seen, trait: fresh.length ? [...seen, word.id] : [word.id] },
      trait: { ...u, t: traitNew(s.players, word, scores), step: 'pass', turn: 0, scores, rounds: sameTable ? u.rounds : 0 },
    };
  });

  if (ui.step === 'setup' || !t) {
    const enough = S.players.length >= 3;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.trait} onBack={home} />
        <ContentLangNote files={['trait']} />
        <div class="paper stack">
          <h2>{T.common.games.trait}</h2>
          <p>{T.trait.intro}</p>
          <p class="muted">{T.trait.tip}</p>
        </div>
        <div class="paper stack">
          <strong>{T.trait.players}</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">{T.trait.needPlayers}</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>{T.trait.editPlayers}</button>
        </div>
        <button class="btn block sticky-cta" disabled={!enough} onClick={start}>{T.trait.deal}</button>
      </div>
    );
  }

  const pl = t.players;
  const quit = <QuitTop title={T.common.games.trait} report={reportSheet(S, set, 'trait')} onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', t: null }))} />;

  if (ui.step === 'pass') {
    const p = byId(pl, t.order[ui.turn])!;
    return <Pass p={p} why={T.trait.passWhy} onReady={() => up((u) => ({ ...u, step: 'secret' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
  }
  if (ui.step === 'secret') {
    const p = byId(pl, t.order[ui.turn])!;
    const faker = p.id === t.fakerId;
    return <Secret key={p.id} name={p.name} quit={quit}
      content={faker ? (
        <>
          <div class="secret-word">{T.trait.youAreFaker}</div>
          <p>{T.trait.categoryLabel} <strong lang={wordLang(t)}>{t.category}</strong>. {T.trait.fakerHint}</p>
        </>
      ) : (
        <>
          <p>{T.trait.secretWord}</p>
          <div class="secret-word" lang={wordLang(t)}>{t.word}</div>
          <p>{withLang(T.trait.category(t.category), [t.category], wordLang(t))}</p>
        </>
      )}
      onNext={() => up((u) => (u.turn + 1 >= t.order.length ? { ...u, step: 'draw', turn: 0 } : { ...u, step: 'pass', turn: u.turn + 1 }))} />;
  }
  if (ui.step === 'draw') {
    const id = traitCurrent(t);
    const p = byId(pl, id ?? '');
    if (!p) return <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, step: 'accuse' }))}>{T.trait.next}</button>;
    return <DrawStep key={t.turn} t={t} quit={quit} onCommit={(pts) => up((u) => {
      if (!u.t || u.t.turn !== t.turn) return u;
      const nt = traitAddStroke(u.t, { by: p.id, color: strokeColor(u.t, p.id), pts });
      return { ...u, t: nt, step: traitCurrent(nt) ? 'draw' : 'accuse' };
    })} />;
  }
  if (ui.step === 'accuse') {
    return (
      <div class="stack-lg">
        {quit}
        <Board strokes={t.strokes} players={t.players} color="#000" active={false} />
        <div class="paper stack">
          <h2>{T.trait.whoIsFaker}</h2>
          <p>{T.trait.discuss}</p>
          <div class="choice-grid">
            {pl.map((p) => <button key={p.id} class="option" onClick={() => up((u) => ({ ...u, t: traitAccuse(u.t!, p.id), step: 'reveal' }))}><Chip p={p} /></button>)}
          </div>
        </div>
      </div>
    );
  }
  if (ui.step === 'reveal') {
    const faker = byId(pl, t.fakerId)!;
    const caught = t.accused === t.fakerId;
    const finish = (guessed: boolean) => up((u) => {
      const nt = traitResolve(u.t!, guessed);
      return { ...u, t: nt, scores: nt.scores, rounds: u.rounds + 1, step: 'result' };
    });
    return (
      <div class="stack-lg">
        {quit}
        {caught && <Lumieres />}
        <Haptics kind={caught ? 'success' : 'warning'} />
        <div class="paper center stack reveal-in" role="status">
          <p>{T.trait.fakerWas}</p>
          <div class="bigword"><FitName>{faker.name}</FitName></div>
          {caught ? (
            <>
              <span class="stamp truth stamp-in"><FitName>{T.trait.caught}</FitName></span>
              <p>{T.trait.lastChance(faker.name)}</p>
            </>
          ) : (
            <>
              <span class="stamp lie stamp-in"><FitName>{T.trait.missed}</FitName></span>
              <p>{T.trait.wrong(byId(pl, t.accused ?? '')?.name ?? '')}</p>
            </>
          )}
        </div>
        {caught ? (
          <div class="row sticky-cta">
            <button class="btn mint grow" onClick={() => finish(true)}>{T.trait.guessed}</button>
            <button class="btn paper-btn" onClick={() => finish(false)}>{T.trait.notGuessed}</button>
          </div>
        ) : <button class="btn block sticky-cta" onClick={() => finish(false)}>{T.trait.seeResult}</button>}
      </div>
    );
  }
  // result
  return <Result t={t} ui={ui} onNext={start} onHome={() => set((s) => ({ ...s, screen: 'home', trait: { ...(s.trait ?? ui), step: 'setup' } }))} />;
}

const strokeLength = (pts: [number, number, number][]) =>
  pts.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/** One player's turn: draw, then confirm or redo, so an accidental touch never ends the turn. */
function DrawStep({ t, quit, onCommit }: { t: TraitState; quit: JSX.Element; onCommit: (pts: [number, number, number][]) => void }) {
  const id = traitCurrent(t)!;
  const p = byId(t.players, id)!;
  const color = strokeColor(t, id);
  const [pending, setPending] = useState<[number, number, number][] | null>(null);
  const [short, setShort] = useState(false);
  const lap = Math.floor(t.turn / t.order.length) + 1;
  const last = t.turn + 1 >= t.order.length * t.laps;
  const next = byId(t.players, t.order[(t.turn + 1) % t.order.length]);
  return (
    <div class="stack">
      {quit}
      <div class="drawer-banner" aria-live="polite">
        <Dot p={p} color={color} size={34} />
        <div class="grow"><div class="who">{T.trait.yourTurn(p.name)}</div><small>{withLang(T.trait.oneLine(t.category), [t.category], wordLang(t))}</small></div>
        <span class="hint">{T.trait.lap(lap, t.laps)}</span>
      </div>
      <Board strokes={pending ? [...t.strokes, { by: id, color, pts: pending }] : t.strokes} players={t.players} color={color} active={!pending}
        onStroke={(pts) => { if (strokeLength(pts) < 60) { setShort(true); return; } setShort(false); setPending(pts); }} />
      {short && <p role="alert" class="center on-table">{T.trait.tooShort}</p>}
      {pending ? (
        <>
          <div class="row">
            <button class="btn grow nowrap" onClick={() => onCommit(pending)}>{T.trait.confirm}</button>
            <button class="ghost" onClick={() => setPending(null)}>{T.trait.redo}</button>
          </div>
          {!last && next && <p class="center on-table">{T.trait.thenPass(next.name)}</p>}
        </>
      ) : <p class="center on-table">{T.trait.howTo}</p>}
    </div>
  );
}

function Secret({ name, content, onNext, quit }: { name: string; content: ComponentChildren; onNext: () => void; quit: JSX.Element }) {
  const [seen, setSeen] = useState(false);
  return (
    <div class="stack-lg">
      {quit}
      <p class="center"><strong>{name}</strong>, {T.trait.keepScreen}</p>
      <Hold onSeen={() => setSeen(true)}>{content}</Hold>
      <button class="btn block sticky-cta" disabled={!seen} onClick={onNext}>{T.trait.memorized}</button>
    </div>
  );
}

function Result({ t, ui, onNext, onHome }: { t: TraitState; ui: TraitUI; onNext: () => void; onHome: () => void }) {
  const [replay, setReplay] = useState<number | undefined>(undefined);
  const caught = t.accused === t.fakerId;
  const faker = byId(t.players, t.fakerId)!;
  const alt = findTraitWord(t.word, t.category)?.alt;
  const [fonts, setFonts] = useState(0);
  useEffect(() => { void shareFonts().then(() => setFonts(1)); }, []);
  const png = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE + 140;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    drawAll(ctx, t.strokes, Infinity, Object.fromEntries(t.players.map((p) => [p.id, new Path2D(SHAPES[shapeOf(p.color)])])));
    ctx.fillStyle = '#1B1613';
    ctx.fillRect(0, SIZE, SIZE, 140);
    ctx.fillStyle = '#9BE15D';
    ctx.font = '800 64px "Bricolage Grotesque", "Arial Black", sans-serif';
    ctx.fillText(t.word, 40, SIZE + 92);
    ctx.font = '700 34px "Atkinson Hyperlegible Next", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFF4E4';
    ctx.fillText('Complices', SIZE - 40, SIZE + 88);
    return c.toDataURL('image/png');
  }, [t, fonts]);
  return (
    <div class="stack-lg">
      <Top title={T.common.games.trait} onBack={onHome} />
      <div class="paper stack">
        <p>{T.trait.wordWas}</p>
        <div class="bigword" lang={wordLang(t)}>{t.word}</div>
        {alt && <p class="muted">{withLang(T.trait.alsoAccepted(alt.join(', ')), [alt.join(', ')], wordLang(t))}</p>}
        <p>{caught ? (t.fakerGuessOk ? T.trait.caughtButGuessed(faker.name) : T.trait.caughtOut(faker.name)) : T.trait.escaped(faker.name)}</p>
      </div>
      <Board strokes={t.strokes} players={t.players} color="#000" active={false} replayKey={replay} />
      <button class="ghost" style={{ width: '100%' }} onClick={() => setReplay((r) => (r ?? 0) + 1)}>{T.trait.replay}</button>
      <div class="paper stack">
        <strong>{T.trait.scoresAfter(ui.rounds)}</strong>
        <Scores players={t.players} scores={t.scores} />
      </div>
      <div class="row sticky-cta">
        <button class="btn grow" onClick={onNext}>{T.trait.nextRound}</button>
        <button class="ghost grow" onClick={onHome}>{T.trait.home}</button>
      </div>
      {png && (
        <details class="paper sharecard">
          <summary><strong>{T.trait.masterpiece}</strong></summary>
          <div class="stack">
            <p class="muted">{__NET__ === 'native' ? T.trait.shareNative : T.demo.shareWeb}</p>
            <img src={png} alt={T.trait.imageAlt(t.word)} />
            <ShareButton url={png} name={T.trait.fileName} />
          </div>
        </details>
      )}
    </div>
  );
}
