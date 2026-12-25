/**
 * Transport for the public website: phones talk directly to each other (WebRTC)
 * through PeerJS. The host owns the id "<PREFIX><code>", guests connect to it.
 * Star topology: guests send their presence to the host; the host sends only its
 * own presence back, so guests never see each other's answers.
 */
import type { DataConnection, Peer as PeerT, PeerOptions } from 'peerjs';
import type { Peer, Transport } from './transport';

// Test builds keep their own rooms: a code typed across the two sites must not connect their different contents.
const PREFIX = __BETA__ ? 'complices-intl-v1-' : 'complices-v1-';
const MAX_BYTES = 8192;
const MAX_CONNS = 12;
const BEAT_MS = 5000;
const SILENCE_MS = 15000;

/** Tests may point signalling to a local server, but only when the page itself runs on localhost. */
function options(): Partial<PeerOptions> {
  const m = /[?&]peerhost=([a-z0-9.-]+):(\d+)/.exec(location.search);
  if (m && location.hostname === 'localhost') return { host: m[1], port: Number(m[2]), path: '/', secure: false };
  return {};
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const small = (x: unknown) => { try { return JSON.stringify(x).length <= MAX_BYTES; } catch { return false; } };

export async function peerTransport(room: string, selfId: string, role: 'host' | 'guest'): Promise<Transport> {
  const { Peer } = await import('peerjs');
  const hostId = PREFIX + room;
  let mine: Record<string, unknown> = {};
  let ok = false;
  let closed = false;
  const listeners = new Set<(p: Peer[]) => void>();
  const connListeners = new Set<(ok: boolean) => void>();
  const probListeners = new Set<(c: 'taken' | 'unreachable') => void>();
  const problem = (c: 'taken' | 'unreachable') => probListeners.forEach((f) => f(c));
  const onProblem = (fn: (c: 'taken' | 'unreachable') => void) => { probListeners.add(fn); return () => { probListeners.delete(fn); }; };
  const setOk = (v: boolean) => { if (ok !== v) { ok = v; connListeners.forEach((f) => f(v)); } };
  let peer: PeerT | null = null;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.delete(t); if (!closed) fn(); }, ms); timers.add(t); };

  if (role === 'host') {
    const conns = new Map<string, DataConnection>();
    const pres = new Map<string, Record<string, unknown>>();
    const list = (): Peer[] => [{ id: selfId, isMe: true, presence: mine }, ...[...pres].map(([id, p]) => ({ id, isMe: false, presence: p }))];
    const notify = () => { const l = list(); listeners.forEach((f) => f(l)); };
    const sendHost = (c: DataConnection) => { if (c.open) c.send({ t: 'host', p: mine }); };
    const live = new Set<DataConnection>();
    const beat = setInterval(() => conns.forEach(sendHost), BEAT_MS);
    let tries = 0;
    const start = () => {
      const p = new Peer(hostId, options());
      peer = p;
      p.on('open', () => { tries = 0; setOk(true); });
      p.on('disconnected', () => { if (closed) return; setOk(false); later(() => { if (!p.destroyed) p.reconnect(); }, 1500); });
      p.on('error', (err) => {
        // After a reload the server may still hold our id for a few seconds.
        if (err.type === 'unavailable-id') {
          if (tries < 8) { tries++; p.destroy(); later(start, 2500); } else { setOk(false); problem('taken'); p.destroy(); tries = 0; later(start, 5000); }
          return;
        }
        if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') setOk(false);
      });
      p.on('connection', (c) => {
        if (live.size >= MAX_CONNS) { c.on('open', () => c.close()); c.close(); return; }
        live.add(c);
        c.on('open', () => { conns.set(c.peer, c); sendHost(c); });
        c.on('data', (d) => {
          if (!isObj(d) || d.t !== 'presence' || !isObj(d.p) || !small(d.p)) return;
          pres.set(c.peer, { ...d.p });
          notify();
        });
        const drop = () => {
          live.delete(c);
          if (conns.get(c.peer) === c) { conns.delete(c.peer); if (pres.delete(c.peer)) notify(); }
        };
        c.on('close', drop);
        c.on('error', drop);
      });
    };
    start();
    return {
      kind: 'peer',
      setPresence(p) { mine = { ...mine, ...p }; conns.forEach(sendHost); notify(); },
      peers: list,
      onPeers(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      connected: () => ok,
      onConnection(fn) { connListeners.add(fn); fn(ok); return () => connListeners.delete(fn); },
      onProblem,
      leave() { closed = true; clearInterval(beat); timers.forEach(clearTimeout); conns.forEach((c) => c.close()); peer?.destroy(); listeners.clear(); },
    };
  }

  // Guest
  let hostPres: Record<string, unknown> | null = null;
  let conn: DataConnection | null = null;
  const list = (): Peer[] => [{ id: selfId, isMe: true, presence: mine }, ...(hostPres ? [{ id: hostId, isMe: false, presence: hostPres }] : [])];
  const notify = () => { const l = list(); listeners.forEach((f) => f(l)); };
  const p = new Peer(options());
  peer = p;
  let lastMsg = 0;
  const lose = () => { if (hostPres) { hostPres = null; notify(); } };
  const watch = setInterval(() => {
    if (conn && hostPres && Date.now() - lastMsg > SILENCE_MS) {
      const c = conn;
      conn = null;
      lose();
      setOk(false);
      c.close();
      later(connect, 1000);
    }
  }, 3000);
  const expect = () => later(() => { if (!ok) problem('unreachable'); }, SILENCE_MS);
  expect();
  const connect = () => {
    if (closed || p.destroyed) return;
    if (p.disconnected) { p.reconnect(); return; }
    const c = p.connect(hostId, { reliable: true });
    conn = c;
    lastMsg = Date.now();
    later(() => { if (conn === c && !c.open) { conn = null; c.close(); problem('unreachable'); later(connect, 1000); } }, SILENCE_MS);
    c.on('open', () => { lastMsg = Date.now(); setOk(true); c.send({ t: 'presence', p: mine }); });
    c.on('data', (d) => {
      if (!isObj(d) || d.t !== 'host' || !isObj(d.p)) return;
      lastMsg = Date.now();
      hostPres = d.p;
      notify();
    });
    const lost = () => {
      if (conn !== c) return;
      conn = null;
      lose();
      setOk(false);
      later(connect, 2000);
    };
    c.on('close', lost);
    c.on('error', lost);
  };
  p.on('open', () => { if (!conn) connect(); });
  p.on('disconnected', () => later(() => { if (!p.destroyed) p.reconnect(); }, 1500));
  p.on('error', (err) => {
    // Host not there yet (or reloading): try again.
    if (err.type === 'peer-unavailable') { conn = null; lose(); setOk(false); later(connect, 2500); }
  });
  return {
    kind: 'peer',
    setPresence(patch) { mine = { ...mine, ...patch }; if (conn?.open) conn.send({ t: 'presence', p: mine }); notify(); },
    peers: list,
    onPeers(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    connected: () => ok,
    onConnection(fn) { connListeners.add(fn); fn(ok); return () => connListeners.delete(fn); },
    onProblem,
    leave() { closed = true; clearInterval(watch); timers.forEach(clearTimeout); conn?.close(); p.destroy(); listeners.clear(); },
  };
}
