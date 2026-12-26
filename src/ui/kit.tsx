import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Player } from '../core/mytho';
import { FEEDBACK, STORE } from '../build';
import { langAttr, localizedLangs } from '../content/localized';
import { lang, T } from '../i18n';
import { ranks } from '../core/util';
import { haptic, type Haptic } from '../native';
import { Dot } from './Dot';

/** One buzz when it appears on screen (a stamp, an explosion, the end of a countdown). */
export function Haptics({ kind }: { kind: Haptic }) {
  useEffect(() => { void haptic(kind); }, []);
  return null;
}

/** `lang` attribute of a dealt text: that of the language it was dealt in, read from its id. */
export const textLang = (id: string | undefined) => langAttr(id, lang);

/** 'fr' while one of these content files still falls back to French: lists of the current language, setup notes. */
export const contentLang = (...files: string[]) => (lang !== 'fr' && files.some((f) => !localizedLangs(f).includes(lang)) ? 'fr' : undefined);

/** An interface sentence that quotes French fallback content: only the quoted `parts` get the `lang`. */
export function withLang(sentence: string, parts: readonly string[], l: string | undefined): ComponentChildren {
  if (!l) return sentence;
  const out: ComponentChildren[] = [];
  let rest = sentence;
  for (const part of parts) {
    const i = part ? rest.indexOf(part) : -1;
    if (i < 0) continue;
    out.push(rest.slice(0, i), <span lang={l}>{part}</span>);
    rest = rest.slice(i + part.length);
  }
  return [...out, rest];
}

/** Beta only: says on a setup screen that the game content is not translated yet. */
export function ContentLangNote({ files }: { files: string[] }) {
  if (STORE) return null;
  return contentLang(...files) ? <p class="hint center">{T.demo.contentFrench}</p> : null;
}

/** A name that shrinks until its longest word fits: names are never cut in the middle. */
export function FitName({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => {
      el.style.fontSize = el.style.overflowWrap = '';
      for (let s = parseFloat(getComputedStyle(el).fontSize); el.scrollWidth > el.clientWidth && s > 10;) el.style.fontSize = `${--s}px`;
      // Only a name that no readable size can hold (14 wide capitals on the podium) is allowed to break.
      if (el.scrollWidth > el.clientWidth) el.style.overflowWrap = 'anywhere';
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  });
  return <span ref={ref} class="fitname">{children}</span>;
}

export function Top({ title, onBack, backLabel = T.common.home, right }: { title: string; onBack?: () => void; backLabel?: string; right?: ComponentChildren }) {
  return (
    <header class="topbar">
      <div class="slot">{onBack && <button class="back" onClick={onBack}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" /></svg>{backLabel}</button>}</div>
      <h1 class="title" tabIndex={-1}>{title}</h1>
      <div class="slot right">{right}</div>
    </header>
  );
}

/** `fit`: in a narrow column, the name shrinks rather than overflow. */
export function Chip({ p, suffix, fit }: { p: Player | undefined; suffix?: ComponentChildren; fit?: boolean }) {
  if (!p) return null;
  return (
    <span class="chip">
      <Dot p={p} />
      {fit ? <FitName>{p.name}</FitName> : p.name}
      {suffix}
    </span>
  );
}

/** The signature screen: a full-screen ticket that hides the previous player's secrets. */
/** False for `delay` ms after it appears, and again each time `on` changes: what pops up or moves under a finger must not take its tap. */
export function useArmed(delay: number, on: unknown = 0): boolean {
  const [armedFor, setArmedFor] = useState<unknown>();
  // Derived from `on`: already disarmed in the render that moves things, before any effect.
  useEffect(() => { const t = setTimeout(() => setArmedFor(on), delay); return () => clearTimeout(t); }, [delay, on]);
  return armedFor === on;
}

/** A button that ignores taps for a moment after it appears (screens that pop up mid-action). */
export function ArmedButton({ delay = 1200, cls = 'btn block', focus = true, onClick, children }: { delay?: number; cls?: string; /** Takes the focus once armed: not for destructive buttons. */ focus?: boolean; onClick: () => void; children: ComponentChildren }) {
  const armed = useArmed(delay);
  const btn = useRef<HTMLButtonElement>(null);
  // Like `Pass`: the focus lands on the button once it can be used (a screen with no title has none to take it).
  useEffect(() => { if (armed && focus) btn.current?.focus({ preventScroll: true }); }, [armed, focus]);
  return <button ref={btn} class={cls + (armed ? '' : ' arming')} style={`--arm:${delay}ms`} disabled={!armed} onClick={() => { if (armed) { void haptic('light'); onClick(); } }}>{children}</button>;
}

let lastTap = 0;
/**
 * For buttons that move through a sequence (reveal cards): a second tap within 450 ms is
 * ignored, even if the screen re-rendered in between, so no card is ever skipped.
 */
export function tapOnce(fn: () => void): () => void {
  return () => {
    const now = Date.now();
    if (now - lastTap < 450) return;
    lastTap = now;
    fn();
  };
}

/** `sub`: the screen already has a title bar (its h1), so the name is a level-2 heading. */
export function Pass({ p, why, onReady, cta, onPause, sub }: { p: Player; why?: string; onReady: () => void; cta?: string; onPause?: () => void; sub?: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  // A quick double tap on the previous screen must not go through the ticket:
  // the button only arms itself after a short delay.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    setArmed(false);
    const t = setTimeout(() => { setArmed(true); btn.current?.focus({ preventScroll: true }); }, 650);
    return () => clearTimeout(t);
  }, [p.id]);
  return (
    <div class="passwrap">
      <div class="ticket" role="region" aria-label={T.common.passToName(p.name)}>
        <div class="to">{T.common.passTo}</div>
        <div class="name" role="heading" aria-level={sub ? 2 : 1} style={`--n:${Math.max(6, Array.from(p.name).length)}`}><FitName>{p.name}</FitName></div>
        <div class="hint"><Dot p={p} size={72} />{why ?? T.common.passHint}</div>
        <button ref={btn} class={'btn block lg' + (armed ? '' : ' arming')} style="--arm:650ms" disabled={!armed} onClick={() => { if (armed) { void haptic('light'); onReady(); } }}>{cta ?? T.common.itsMe(p.name)}</button>
      </div>
      {/* Armed like the main button: a double tap on the previous screen must not land here. */}
      {onPause && <button class="link center" style={{ alignSelf: 'center' }} disabled={!armed} onClick={() => armed && onPause()}>{T.common.pauseHome}</button>}
    </div>
  );
}

/** Press and hold to see a secret. Release hides it again. */
export function Hold({ children, label = T.common.holdLabel, onSeen }: { children: ComponentChildren; label?: string; onSeen?: () => void }) {
  const [on, setOn] = useState(false);
  const show = () => { setOn(true); onSeen?.(); };
  const hide = () => setOn(false);
  // A phone call, a switch to another app or a lost focus must hide the secret at once.
  useEffect(() => {
    const off = () => setOn(false);
    document.addEventListener('visibilitychange', off);
    window.addEventListener('blur', off);
    return () => { document.removeEventListener('visibilitychange', off); window.removeEventListener('blur', off); };
  }, []);
  return (
    <div
      class={'hold' + (on ? ' on' : '')}
      role="button"
      tabIndex={0}
      aria-pressed={on}
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); show(); }}
      onPointerUp={hide}
      onPointerCancel={hide}
      onPointerLeave={hide}
      onBlur={hide}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); show(); } }}
      onKeyUp={hide}
      onContextMenu={(e) => e.preventDefault()}
      data-testid="hold"
    >
      {on ? <div aria-live="polite">{children}</div> : <strong>{label}</strong>}
    </div>
  );
}

/** The « lumières » moment: 450 ms, only for a verdict. CSS hides it under reduced motion. */
export function Lumieres() {
  return <div class="lumieres" aria-hidden="true" />;
}

export function Sheet({ onClose, children, label }: { onClose: () => void; children: ComponentChildren; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  // Focus moves into the dialog when it opens (title first) and goes back to where it was on close.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = box.current;
    const h = el?.querySelector<HTMLElement>('h1, h2, h3');
    if (h) h.tabIndex = -1;
    (h ?? el?.querySelector<HTMLElement>('button') ?? el)?.focus({ preventScroll: true });
    // Everything around the dialog becomes inert (the dialog may itself sit inside <main>: only its siblings are).
    const inerted: Element[] = [];
    for (let n: Element | null = el?.parentElement ?? null; n && n !== document.body; n = n.parentElement) {
      for (const sib of Array.from(n.parentElement?.children ?? [])) {
        // A toast stays announced: it may be the answer to what was just done in another sheet.
        if (sib !== n && sib.tagName !== 'SCRIPT' && !sib.classList.contains('toast') && !sib.hasAttribute('inert')) { sib.setAttribute('inert', ''); inerted.push(sib); }
      }
    }
    return () => {
      inerted.forEach((x) => x.removeAttribute('inert'));
      // If the element that opened the dialog is gone, the focus goes back to the screen title.
      if (before?.isConnected) before.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} class="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</div>
    </div>
  );
}

/** Switching language changes the height of what is above: the tapped button stays under the finger. */
function keepInPlace(el: HTMLElement, act: () => void) {
  const top = el.getBoundingClientRect().top;
  act();
  requestAnimationFrame(() => window.scrollBy(0, el.getBoundingClientRect().top - top));
}

/** Segmented control: one radio per option, arrow keys move the selection and the focus. */
export function Radios<V extends string>({ id, cls, title, options, value, label, langOf, onPick }: {
  id: string; cls: string; title: string; options: readonly V[]; value: V; label: (v: V) => string; langOf?: (v: V) => string | undefined; onPick: (v: V) => void;
}) {
  return (
    <div class={cls}>
      <span id={id}>{title}</span>
      <div role="radiogroup" aria-labelledby={id}>
        {options.map((v, i) => (
          <button key={v} role="radio" lang={langOf?.(v)} aria-checked={value === v} tabIndex={value === v || (i === 0 && !options.includes(value)) ? 0 : -1}
            onClick={(e) => keepInPlace(e.currentTarget as HTMLElement, () => onPick(v))}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const n = (i + d + options.length) % options.length;
              onPick(options[n]);
              ((e.currentTarget as HTMLElement).parentElement?.children[n] as HTMLElement | undefined)?.focus();
            }}>{label(v)}</button>
        ))}
      </div>
    </div>
  );
}

export function Toast({ msg, onDone }: { msg: string; onDone: () => void }) {
  // Long messages stay longer: they are often read aloud to the group.
  useEffect(() => { const t = setTimeout(onDone, Math.min(5000, Math.max(2800, msg.length * 65))); return () => clearTimeout(t); }, [msg]);
  return <div class="toast" role="status">{msg}</div>;
}

/** Renders "___" in a question as a drawn blank. */
export function QText({ text }: { text: string }) {
  const parts = text.split('___');
  return (
    <span>
      {parts.map((part, i) => (
        <span key={i}>{part}{i < parts.length - 1 && <span class="blank"><span class="sr">{T.common.blank}</span></span>}</span>
      ))}
    </span>
  );
}

export function Scores({ players, scores, gains, of }: { players: Player[]; scores: Record<string, number>; gains?: Record<string, number>; of?: Player[] }) {
  const sc = (p: Player) => scores[p.id] ?? 0;
  // `of`: the whole field, when `players` is only the tail of the ranking (after the podium).
  const all = (of ?? players).slice().sort((a, b) => sc(b) - sc(a));
  const rk = ranks(all.map(sc));
  const sorted = players.slice().sort((a, b) => sc(b) - sc(a));
  return (
    <div class="scores">
      {sorted.map((p) => {
        const r = rk[all.findIndex((x) => x.id === p.id)];
        return (
          <div class="score-row" key={p.id}>
            <small class="rk">{T.common.rank(r, rk.filter((x) => x === r).length > 1)}</small>
            <Chip p={p} />
            {gains && <span class="gain">{gains[p.id] ? '+' + gains[p.id] : ''}</span>}
            <span class="pts">{T.common.pts(sc(p))}</span>
          </div>
        );
      })}
    </div>
  );
}

/** `ranked` is sorted high to low. Tied players share a rank, a label and a column height. */
export function Podium({ ranked }: { ranked: { player: Player; score: number }[] }) {
  const rk = ranks(ranked.map((r) => r.score));
  const step = (i: number) => {
    const x = ranked[i];
    if (!x) return <div />;
    const r = rk[i];
    return (
      <div class={'step s' + Math.min(r, 3)}>
        <div class="n"><FitName>{x.player.name}</FitName></div>
        <div class="sc">{T.common.pts(x.score)}</div>
        <small style={{ color: 'inherit' }}>{T.common.rank(r, rk.filter((y) => y === r).length > 1)}</small>
      </div>
    );
  };
  return <div class="podium">{step(1)}{step(0)}{step(2)}</div>;
}

let audio: AudioContext | null = null;
/** Short beep. Must be first called from a click. */
/** Short beep. `gain` 0.06 is discreet; party games use up to 0.25 to be heard over a noisy room. */
export function beep(freq = 660, ms = 140, gain = 0.06): void {
  try {
    audio ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    // After a call or a switch of app, iOS leaves the context suspended: wake it up.
    if (audio.state === 'suspended') void audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = freq;
    o.type = 'square';
    g.gain.value = gain;
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + ms / 1000);
  } catch { /* no audio */ }
}

export const byId = (players: Player[], id: string | undefined) => players.find((p) => p.id === id);

/** Top bar whose back button asks before leaving a game in progress (window.confirm is blocked in artifacts). */
/**
 * Top bar of a game in progress. With `onPause`, leaving keeps the game (resumable from the
 * home screen) and abandoning needs a second, explicit choice.
 */
export function QuitTop({ title, onQuit, onPause, label, onAsk, report }: { title: string; onQuit: () => void; onPause?: () => void; label?: string; /** The question is open: a running clock must wait. */ onAsk?: (open: boolean) => void; /** Beta: the « report a text » sheet, which replaces this one until it is closed. */ report?: (close: () => void) => ComponentChildren }) {
  const [ask, setAsk] = useState<boolean | 'report'>(false);
  useEffect(() => { onAsk?.(!!ask); }, [ask]);
  // Back from the report sheet, the second tap of a double tap on « Save » lands here: nothing destructive at once.
  const [reported, setReported] = useState(false);
  const leave = () => { setAsk(false); onQuit(); };
  return (
    <>
      <Top title={title} onBack={() => { setReported(false); setAsk(true); }} backLabel={label ?? (onPause ? T.common.pause : T.common.quit)} />
      {ask === 'report' && report?.(() => { setReported(true); setAsk(true); })}
      {ask === true && (
        <Sheet label={T.common.quitGame} onClose={() => setAsk(false)}>
          <div class="stack">
            <h3>{onPause ? T.common.pauseAsk : T.common.quitAsk}</h3>
            <p>{onPause ? T.common.pauseText : T.common.quitText}</p>
            {onPause && (reported
              ? <ArmedButton delay={600} focus={false} onClick={() => { setAsk(false); onPause(); }}>{T.common.pauseHome}</ArmedButton>
              : <button class="btn block" onClick={() => { setAsk(false); onPause(); }}>{T.common.pauseHome}</button>)}
            <button class="ghost" style={{ width: '100%' }} onClick={() => setAsk(false)}>{T.common.keepPlaying}</button>
            {FEEDBACK && report && <button class="link" onClick={() => setAsk('report')}>{T.fb.report}</button>}
            {reported
              ? <ArmedButton focus={false} cls={onPause ? 'link' : 'btn red block'} onClick={leave}>{onPause ? T.common.abandon : T.common.quit}</ArmedButton>
              : <button class={onPause ? 'link' : 'btn red block'} onClick={leave}>{onPause ? T.common.abandon : T.common.quit}</button>}
          </div>
        </Sheet>
      )}
    </>
  );
}
