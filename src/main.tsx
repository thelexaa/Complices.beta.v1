import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './styles.css';
import { load, save, type Store } from './store';
import { Home, Paywall, Players, Shop } from './ui/screens';
import { Toast } from './ui/kit';
import { Mytho } from './games/mytho';
import { Host, Join } from './games/mythoOnline';
import { Synchro } from './games/synchro';
import { Trait } from './games/trait';
import { Invites } from './games/invites';
import { Coup } from './games/coup';

let current: Store;

function App({ initial }: { initial: Store }) {
  const [S, setS] = useState<Store>(initial);
  current = S;
  const set = (fn: (s: Store) => Store) => setS((prev) => { const next = fn(prev); save(next); return next; });
  useEffect(() => { window.scrollTo(0, 0); }, [S.screen, (S.mytho?.step ?? '') + (S.trait?.step ?? '') + (S.coup?.step ?? '') + (S.invites?.step ?? '') + (S.synchro?.step ?? '')]);
  const props = { S, set };
  const screens = { home: Home, players: Players, shop: Shop, mytho: Mytho, host: Host, join: Join, synchro: Synchro, trait: Trait, invites: Invites, coup: Coup };
  const Screen = screens[S.screen] ?? Home;
  return (
    <>
      <main><Screen {...props} /></main>
      {S.sheet && <Paywall {...props} />}
      {S.toast && <Toast msg={S.toast} onDone={() => set((s) => ({ ...s, toast: null }))} />}
    </>
  );
}

/** One identity per tab, so two tabs of the same browser can be two players in the demo room. */
function tabIdentity(s: Store): Store {
  let cid: string | null = null;
  let known = false;
  try {
    cid = sessionStorage.getItem('complices.cid');
    known = !!cid;
    if (!cid) { cid = 'c' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('complices.cid', cid); }
  } catch { cid = s.me.cid; known = true; }
  const next = { ...s, me: { ...s.me, cid: cid ?? s.me.cid } };
  // A fresh tab must not resume another tab's room as host or guest.
  if (!known && (next.screen === 'host' || next.screen === 'join')) return { ...next, screen: 'home', guest: null };
  return next;
}

function start(hot: unknown) {
  const s = tabIdentity(load(hot));
  const m = /^#salle-([a-z]{4})$/.exec(location.hash);
  if (m) {
    s.screen = 'join';
    if (s.guest?.code !== m[1]) s.guest = { code: m[1], joined: false };
  }
  current = s;
  window.claude?.hot?.snapshot?.(() => current);
  render(<App initial={s} />, document.getElementById('app')!);
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? null);
