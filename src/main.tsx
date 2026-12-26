import { render } from 'preact';
import { useEffect, useErrorBoundary, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './styles.css';
import { resolve, setLang, T, type LangSetting } from './i18n';
import { setContentLang } from './content';
import { HTML_LANG } from './i18n/core';
import { canAskReview } from './core/review';
import { bump, finishedGames, GAME_IDS, KEY, load, privacyReset, restore, save, type GameId, type Store } from './store';
import { Home, Paywall, Players, Shop } from './ui/screens';
import { Toast } from './ui/kit';
import { hideSplash, isNative, onBackButton, ONLINE, requestReview, setStatusBar } from './native';
import { bindEntitlements, listenTransactions, refreshEntitlements } from './native/purchases';
import { scheduleReminder } from './native/reminder';
import { Mytho } from './games/mytho';
import { Host, Join } from './games/mythoOnline';
import { Synchro } from './games/synchro';
import { Trait } from './games/trait';
import { Invites } from './games/invites';
import { Coup } from './games/coup';
import { Meche } from './games/meche';
import { Ecart } from './games/ecart';

const screens = { home: Home, players: Players, shop: Shop, mytho: Mytho, ...(ONLINE ? { host: Host, join: Join } : {}), synchro: Synchro, trait: Trait, invites: Invites, coup: Coup, meche: Meche, ecart: Ecart };
const isGame = (x: string): x is GameId => (GAME_IDS as string[]).includes(x);
const localDemo = () => /[?&]local\b/.test(location.search);
const uiLangOf = (setting: LangSetting) => resolve(setting, navigator.languages?.length ? navigator.languages : [navigator.language]);

let current: Store;

/** Screen plus the step of every game: changes whenever the player moves on. */
const where = (s: Store) => s.screen + '|' + [s.mytho, s.trait, s.coup, s.invites, s.synchro, s.meche, s.ecart].map((x) => (x as { step?: string } | null)?.step ?? '').join('|');

/** Shown instead of a screen that crashed: the app stays usable and the faulty game can be reset. */
function Crash({ S, set, reset }: { S: Store; set: (fn: (s: Store) => Store) => void; reset: () => void }) {
  return (
    <div class="stack-lg" style={{ paddingTop: '40px' }}>
      <div class="paper stack">
        <h1 class="display" style={{ fontSize: '30px' }}>{T.common.crashTitle}</h1>
        <p>{T.common.crashText}</p>
        <button class="btn block" onClick={() => { set((s) => ({ ...s, ...(isGame(S.screen) ? { [S.screen]: null } : {}), host: S.screen === 'host' ? null : s.host, guest: S.screen === 'join' ? null : s.guest, screen: 'home' })); reset(); }}>
          {T.common.crashHome}
        </button>
      </div>
    </div>
  );
}

function App({ initial }: { initial: Store }) {
  const [S, setS] = useState<Store>(initial);
  current = S;
  // Before anything renders: `T` must be in the chosen language.
  // Auto follows the phone while the app is open.
  const [, setDeviceChange] = useState(0);
  useEffect(() => {
    const on = () => { if (current.lang === 'auto') setDeviceChange((n) => n + 1); };
    window.addEventListener('languagechange', on);
    return () => window.removeEventListener('languagechange', on);
  }, []);
  const uiLang = uiLangOf(S.lang);
  setLang(uiLang);
  setContentLang(uiLang);
  useLayoutEffect(() => {
    document.documentElement.lang = HTML_LANG[uiLang];
    document.title = __BETA__ ? 'Complices Beta FR·EN·PT' : T.common.docTitle;
  }, [uiLang]);
  // A planned reminder holds its text: written again in the new language (also at start-up, after a phone language change).
  useEffect(() => {
    if (current.reminderAt > Date.now()) void scheduleReminder(current.reminderAt, false);
  }, [uiLang]);
  const [error, resetError] = useErrorBoundary();
  // Look chosen by the user (Auto, Salon, Jour) and the game's gel, both read by the CSS.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (S.amb === 'auto') delete root.dataset.amb; else root.dataset.amb = S.amb;
    const bars = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    bars.forEach((m, i) => { m.content = S.amb === 'salon' ? '#1B1613' : S.amb === 'jour' ? '#ECE9F5' : i === 0 ? '#ECE9F5' : '#1B1613'; });
  }, [S.amb]);
  // Native app: status bar in step with the look, and the Android back button.
  useEffect(() => {
    if (!isNative()) return;
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => void setStatusBar(S.amb === 'salon' || (S.amb === 'auto' && dark.matches));
    apply();
    dark.addEventListener('change', apply);
    return () => dark.removeEventListener('change', apply);
  }, [S.amb]);
  useEffect(() => onBackButton(() => {
    if (document.querySelector('.sheet')) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; }
    if (current.screen === 'home') return false;
    // The top bar already knows the way back (and asks « pause ? » during a game); pass screens have none.
    const back = document.querySelector<HTMLButtonElement>('main .topbar button.back');
    if (back) back.click(); else set((s) => ({ ...s, screen: 'home' }));
    return true;
  }), []);
  const game = isGame(S.screen) ? S.screen : S.screen === 'host' || S.screen === 'join' ? 'mytho' : S.screen === 'players' ? S.pending : null;
  useLayoutEffect(() => { if (game) document.body.dataset.game = game; else delete document.body.dataset.game; }, [game]);
  const set = (fn: (s: Store) => Store) => setS((prev) => {
    let next = fn(prev);
    // Leaving a game never leaves a secret on screen for whoever resumes it later.
    if (prev.screen !== next.screen) next = privacyReset(next);
    // A toast belongs to the screen or step that raised it: it goes when the screen or the step changes.
    if (next.toast && next.toast === prev.toast && where(prev) !== where(next)) next = { ...next, toast: null };
    // Time-based revision: two tabs that started from the same state never tie.
    if (next !== prev) next = { ...next, rev: Math.max(prev.rev + 1, Date.now()) };
    return next;
  });

  // Native app: purchases feed the entitlements, re-read from the store at start-up and on return.
  // The beta keeps purchases simulated: it never asks the store, which would revoke them.
  useEffect(() => {
    if (__NET__ !== 'native' || __BETA__) return;
    // Saved before the transaction is closed, without waiting for the render or the delayed save.
    bindEntitlements((change) => {
      const ent = change(current.ent);
      if (ent !== current.ent) {
        current = { ...current, ent, rev: Math.max(current.rev + 1, Date.now()) };
        set((s) => { const next = change(s.ent); return next === s.ent ? s : { ...s, ent: next }; });
      }
      return save(current);
    });
    void listenTransactions();
    void refreshEntitlements();
    const again = () => { if (document.visibilityState === 'visible') void refreshEntitlements(); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, []);

  // Save shortly after changes (not on every keystroke), and right away when the page is hidden.
  // Throttled, not debounced: a stream of network updates must never postpone the save forever.
  const warned = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set once another tab has written: from then on every change is saved immediately. */
  const otherTabs = useRef(false);
  useEffect(() => {
    if (saveTimer.current !== null) return;
    // Another tab may be open: save at once so it never adopts an older state than ours.
    if (otherTabs.current) { save(current); return; }
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      const ok = save(current);
      if (!ok && !warned.current) setS((s) => ({ ...s, toast: T.common.saveFailed }));
      // Warns again after a save that worked: the storage filled up a second time.
      warned.current = !ok;
    }, 250);
  }, [S]);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') save(current); };
    window.addEventListener('pagehide', () => save(current));
    document.addEventListener('visibilitychange', flush);
    return () => document.removeEventListener('visibilitychange', flush);
  }, []);

  // Two tabs on the same phone: adopt the other tab's newer games instead of overwriting them.
  useEffect(() => {
    if (localDemo()) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return;
      otherTabs.current = true;
      try {
        const other = restore(JSON.parse(e.newValue));
        setS((s) => (other.rev > s.rev ? { ...other, screen: s.screen, me: s.me, host: s.host, guest: s.guest, sheet: s.sheet, toast: s.toast, refused: s.refused } : s));
      } catch { /* ignore a torn write */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Counters for the beta, focus for screen readers, screen kept awake during games.
  const prevScreen = useRef(S.screen);
  const step = [S.mytho, S.trait, S.coup, S.invites, S.synchro, S.meche, S.ecart].map((x) => (x as { step?: string } | null)?.step ?? '').join('|');
  useEffect(() => {
    if (prevScreen.current !== S.screen && isGame(S.screen)) setS((s) => ({ ...s, stats: bump(s.stats, 'games', S.screen) }));
    prevScreen.current = S.screen;
    window.scrollTo(0, 0);
    const h = document.querySelector<HTMLElement>('main h1');
    h?.focus({ preventScroll: true });
  }, [S.screen, step]);
  // Games played to the end, counted when an end screen appears (not when it is found again after a reload).
  const ended = finishedGames(S).join();
  const prevEnded = useRef(ended);
  useEffect(() => {
    const before = prevEnded.current.split(',');
    const count = ended.split(',').filter((g) => g && !before.includes(g)).length;
    prevEnded.current = ended;
    if (count) set((s) => ({ ...s, review: { ...s.review, finished: s.review.finished + count } }));
  }, [ended]);
  // Native app: the store rating is only asked on a podium, a group result with nothing secret on screen.
  const podium = (S.screen === 'mytho' || S.screen === 'ecart' || S.screen === 'invites') && S[S.screen]?.step === 'end';
  useEffect(() => {
    if (!podium || !isNative()) return;
    // Let the group see the ranking first; leaving the screen cancels the request.
    const t = setTimeout(() => {
      const now = Date.now();
      if (current.sheet || !canAskReview(current.review, current.stats.opens, now)) return;
      set((s) => ({ ...s, review: { ...s.review, askedAt: now } }));
      void requestReview();
    }, 2500);
    return () => clearTimeout(t);
  }, [podium]);
  const lastSheet = useRef<string | null>(null);
  useEffect(() => {
    if (S.sheet && S.sheet !== lastSheet.current) setS((s) => ({ ...s, stats: bump(s.stats, 'paywall', S.sheet!) }));
    lastSheet.current = S.sheet;
  }, [S.sheet]);
  useWakeLock(isGame(S.screen) || S.screen === 'host' || S.screen === 'join');

  // Website: the Android back button pauses the game instead of leaving the site.
  useEffect(() => {
    if (__NET__ !== 'peer') return;
    try {
      if (S.screen !== 'home' && history.state?.complices !== 1) history.pushState({ complices: 1 }, '');
    } catch { /* history unavailable */ }
  }, [S.screen]);
  useEffect(() => {
    if (__NET__ !== 'peer') return;
    const onPop = () => set((s) => (s.screen === 'home' ? s : { ...s, screen: 'home', sheet: null }));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (error) return <main><Crash S={S} set={set} reset={resetError} /></main>;
  const props = { S, set };
  const Screen = (screens as Partial<Record<Store['screen'], typeof Home>>)[S.screen] ?? Home;
  return (
    <>
      <main><Screen {...props} /></main>
      {S.sheet && <Paywall {...props} />}
      {S.toast && <Toast msg={S.toast} onDone={() => set((s) => ({ ...s, toast: null }))} />}
    </>
  );
}

function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    type Sentinel = { release: () => Promise<void> };
    let lock: Sentinel | null = null;
    let alive = true;
    const request = async () => {
      try {
        const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
        const l = await wl?.request('screen');
        if (!alive) { await l?.release(); return; }
        lock = l ?? null;
      } catch { /* not allowed here: the screen may dim */ }
    };
    const again = () => { if (document.visibilityState === 'visible') void request(); };
    void request();
    document.addEventListener('visibilitychange', again);
    return () => { alive = false; document.removeEventListener('visibilitychange', again); void lock?.release().catch(() => {}); };
  }, [on]);
}

/** One identity per tab, so two tabs of the same browser can be two players in the demo room. */
function tabIdentity(s: Store): Store {
  // Only the same-browser demo (?local) needs one identity per tab. Elsewhere the saved
  // identity must survive a closed tab, or the host would lose its seat in its own game.
  if (!localDemo()) {
    const hostId = s.host?.h.lobby[0]?.id;
    return hostId && hostId !== s.me.cid ? { ...s, me: { ...s.me, cid: hostId } } : s;
  }
  let cid: string | null = null;
  let known = false;
  try {
    cid = sessionStorage.getItem('complices.cid');
    known = !!cid;
    if (!cid) { cid = 'c' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('complices.cid', cid); }
  } catch { cid = s.me.cid; known = true; }
  const next = { ...s, me: { ...s.me, cid: cid ?? s.me.cid } };
  // A fresh tab must not resume another tab's room as host or guest.
  if (!known) return { ...next, screen: next.screen === 'host' || next.screen === 'join' ? 'home' : next.screen, guest: null, host: null };
  return next;
}

function start(hot: unknown) {
  let s = tabIdentity(load(hot));
  s = { ...s, stats: { ...s.stats, opens: s.stats.opens + 1 } };
  const m = ONLINE ? /^#salle-([a-z]{4})$/.exec(location.hash) : null;
  if (m) {
    s.screen = 'join';
    if (s.guest?.code !== m[1]) s.guest = { code: m[1], joined: false };
  }
  current = s;
  setLang(uiLangOf(s.lang));
  setContentLang(uiLangOf(s.lang));
  window.claude?.hot?.snapshot?.(() => current);
  render(<App initial={s} />, document.getElementById('app')!);
  if (isNative()) requestAnimationFrame(() => void hideSplash());
}

// Canvas drawings (share image, drawing board) need the fonts loaded before they are drawn.
void document.fonts?.load('800 86px "Bricolage Grotesque"');
void document.fonts?.load('700 34px "Atkinson Hyperlegible Next"');

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? null);
