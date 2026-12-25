/**
 * Presence-only transport. Every device publishes one small JSON object;
 * the host folds guests' objects into the game, guests read the host's object.
 * Two implementations share this interface: the claude.ai "room" capability
 * (real multi-device) and BroadcastChannel (same browser, for tests and demos).
 */
export interface Peer { id: string; isMe: boolean; presence: Record<string, unknown> }

export interface Transport {
  kind: 'room' | 'local' | 'peer';
  setPresence(p: Record<string, unknown>): void;
  peers(): Peer[];
  onPeers(fn: (peers: Peer[]) => void): () => void;
  connected(): boolean;
  onConnection(fn: (ok: boolean) => void): () => void;
  /** Optional (peer transport): 'taken' = host id already used, 'unreachable' = host not reachable. */
  onProblem?(fn: (code: 'taken' | 'unreachable') => void): () => void;
  leave(): void;
}

export const ROOM_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;

/* ---------------------------- BroadcastChannel ---------------------------- */

export function localTransport(room: string, selfId: string): Transport {
  // The beta never shares a local room with the production page (same origin on the website).
  const bc = new BroadcastChannel((typeof __BETA__ !== 'undefined' && __BETA__ ? 'complices-intl-' : 'complices-') + room);
  const others = new Map<string, { presence: Record<string, unknown>; at: number }>();
  let mine: Record<string, unknown> = {};
  const listeners = new Set<(p: Peer[]) => void>();
  const list = (): Peer[] => [{ id: selfId, isMe: true, presence: mine }, ...[...others].map(([id, v]) => ({ id, isMe: false, presence: v.presence }))];
  const notify = () => { const l = list(); listeners.forEach((f) => f(l)); };
  const send = () => bc.postMessage({ from: selfId, presence: mine });
  bc.onmessage = (e) => {
    const { from, presence, bye } = e.data ?? {};
    if (!from || from === selfId) return;
    if (bye) { others.delete(from); notify(); return; }
    if (!presence || typeof presence !== 'object' || Array.isArray(presence)) return;
    const prev = others.get(from);
    others.set(from, { presence, at: Date.now() });
    if (!prev) send();
    if (!prev || JSON.stringify(prev.presence) !== JSON.stringify(presence)) notify();
  };
  const beat = setInterval(() => {
    send();
    const now = Date.now();
    let changed = false;
    for (const [id, v] of others) if (now - v.at > 6000) { others.delete(id); changed = true; }
    if (changed) notify();
  }, 2000);
  send();
  return {
    kind: 'local',
    setPresence(p) { mine = { ...mine, ...p }; send(); notify(); },
    peers: list,
    onPeers(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    connected: () => true,
    onConnection: () => () => {},
    leave() { clearInterval(beat); bc.postMessage({ from: selfId, bye: true }); bc.close(); listeners.clear(); },
  };
}

/* ------------------------------ claude.ai room ----------------------------- */

interface RoomPeer { peer: string; isMe: boolean; presence?: Record<string, unknown> }
interface NamedRoom {
  presence(patch: Record<string, unknown>): Promise<void> | void;
  peers(): RoomPeer[];
  onPeers(fn: (c: { peers: RoomPeer[] }) => void): () => void;
  connected(): boolean;
  onConnection(fn: (ok: boolean) => void): () => void;
  leave(): Promise<void> | void;
}
interface RoomApi { join(name: string): NamedRoom | Promise<NamedRoom> }

declare global {
  interface Window { claude?: { use?: (cap: string) => Promise<unknown>; hot?: { snapshot?: (fn: () => unknown) => void; ready?: (fn: (data: unknown) => void) => void; data?: unknown } } }
}

let roomApi: Promise<RoomApi | null> | null = null;

export function roomAvailable(): Promise<boolean> {
  if (!roomApi) {
    roomApi = (async () => {
      try {
        // The runtime may attach window.claude slightly after the page starts.
        for (let i = 0; i < 30 && !window.claude?.use; i++) await new Promise((r) => setTimeout(r, 100));
        const api = window.claude;
        if (!api?.use) return null;
        return ((await api.use('room')) as RoomApi | null) ?? null;
      } catch {
        return null;
      }
    })();
  }
  return roomApi.then((r) => !!r);
}

export async function roomTransport(room: string): Promise<Transport | null> {
  await roomAvailable();
  const api = await roomApi;
  if (!api || !ROOM_RE.test(room)) return null;
  const r = await api.join('complices-' + room);
  const conv = (p: RoomPeer): Peer => ({ id: p.peer, isMe: p.isMe, presence: p.presence ?? {} });
  return {
    kind: 'room',
    setPresence: (p) => { void Promise.resolve(r.presence(p)).catch(() => { /* over budget or disconnected: next update retries */ }); },
    peers: () => r.peers().map(conv),
    onPeers: (fn) => r.onPeers((c) => fn(c.peers.map(conv))),
    connected: () => r.connected(),
    onConnection: (fn) => r.onConnection(fn),
    leave: () => { void Promise.resolve(r.leave()).catch(() => {}); },
  };
}

declare const __NET__: string;

/**
 * Website build (NET=peer): direct phone-to-phone connection through PeerJS.
 * Artifact build: the claude.ai room, BroadcastChannel outside claude.ai.
 * `?local` forces BroadcastChannel (same browser only) in both builds.
 */
export async function openTransport(room: string, selfId: string, role: 'host' | 'guest'): Promise<Transport> {
  const forceLocal = /[?&]local\b/.test(location.search);
  if (forceLocal) return localTransport(room, selfId);
  if (typeof __NET__ === 'string' && __NET__ === 'peer') {
    const { peerTransport } = await import('./peer');
    return peerTransport(room, selfId, role);
  }
  const t = await roomTransport(room);
  return t ?? localTransport(room, selfId);
}
