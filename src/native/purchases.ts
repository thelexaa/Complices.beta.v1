/**
 * Real purchases of the native app (StoreKit 2, Google Play Billing) through @capgo/native-purchases.
 * No server and no third party: entitlements are what the store on the phone reports (client-side
 * validation). Callers are behind `__NET__ === 'native'`, so the web builds do not carry the plugin.
 */
import type { PURCHASE_TYPE, Transaction } from '@capgo/native-purchases';
import type { Ent } from '../store';

export type BuyResult = 'ok' | 'cancelled' | 'pending' | 'error';
export type RestoreResult = 'ok' | 'empty' | 'error';
/** Ids used by the app: 'pass24', 'lifetime', 'plus' or a pack id. */
export interface ProductInfo { price: string; trial?: boolean; offerToken?: string }

/** Product ids to create in App Store Connect and the Play Console. */
export const SKUS: Record<string, string> = {
  pass24: 'complices.pass24',
  dossiers: 'complices.pack.dossiers',
  fetes: 'complices.pack.fetes',
  culottees: 'complices.pack.culottees',
  lifetime: 'complices.lifetime',
  plus: 'complices.plus.annual',
};
/** Base plan of the subscription in the Play Console (Android only). */
export const PLAY_BASE_PLAN = 'annual';

const DAY = 24 * 3600 * 1000;
/** Play gives no expiry date: a subscription seen active stays open this long without a new answer. */
const PLAY_GRACE = 35 * DAY;

/** Applies a change to the entitlements and saves at once. False when nothing could be saved. */
type Apply = (change: (ent: Ent) => Ent) => boolean;
let apply: Apply = () => false;
/** Where granted entitlements go (the app's store). */
export function bindEntitlements(fn: Apply) { apply = fn; }

function platform(): 'android' | 'ios' | null {
  const w = globalThis as { androidBridge?: unknown; webkit?: { messageHandlers?: { bridge?: unknown } } };
  return w.androidBridge ? 'android' : w.webkit?.messageHandlers?.bridge ? 'ios' : null;
}

/** The module, never the plugin itself: a Capacitor proxy returned from a promise would be read as a thenable. */
const load = () => import('@capgo/native-purchases');
type Plugin = Awaited<ReturnType<typeof load>>['NativePurchases'];

/**
 * One operation at a time: the Android plugin closes its billing client under a concurrent call.
 * Every call to the plugin goes through here; functions taking `p` already hold the turn.
 */
let tail: Promise<unknown> = Promise.resolve();
function withStore<T>(task: (p: Plugin) => Promise<T>): Promise<T> {
  const result = tail.then(async () => task((await load()).NativePurchases));
  tail = result.catch(() => {});
  return result;
}

const idOf = (sku: string) => Object.keys(SKUS).find((id) => SKUS[id] === sku);

/** Delivered passes remembered, so that a transaction seen twice is never credited twice. */
const KEPT = 100;

/** Grants and saves. `saved` is false when the transaction must stay open; `fresh` is false for a pass already delivered. */
function grant(id: string, until: number, key: string): { saved: boolean; fresh: boolean } {
  let fresh: boolean | undefined;
  const saved = apply((e) => {
    if (id === 'pass24') {
      const done = !!e.delivered?.includes(key);
      fresh ??= !done;
      return done ? e : { ...e, passUntil: Math.max(e.passUntil, until), delivered: [...(e.delivered ?? []), key].slice(-KEPT) };
    }
    if (id === 'plus') return e.subUntil === until ? e : { ...e, subUntil: until };
    if (id === 'lifetime') return e.lifetime ? e : { ...e, lifetime: true };
    return e.packs.includes(id) ? e : { ...e, packs: [...e.packs, id] };
  });
  return { saved, fresh: fresh ?? true };
}

/** When the thing just bought or found stops: only meaningful for the pass and the subscription. */
function untilOf(id: string, t: Transaction): number {
  if (id !== 'plus') return Date.now() + DAY;
  if (platform() === 'android') return Date.now() + PLAY_GRACE;
  // Still listed by StoreKit after its date (billing grace period): keep it open for a day.
  const end = t.expirationDate ? Date.parse(t.expirationDate) : 0;
  return Math.max(end || 0, Date.now() + DAY);
}

let cache: Record<string, ProductInfo> | null = null;

/** Localised prices from the store. A product is missing when the store could not give it. */
export async function loadProducts(): Promise<Record<string, ProductInfo>> {
  if (cache) return cache;
  if (!platform()) return {};
  try { return await withStore(products); } catch { return {}; }
}

async function products(p: Plugin): Promise<Record<string, ProductInfo>> {
  if (cache) return cache;
  const out: Record<string, ProductInfo> = {};
  let complete = true;
  const groups: ['inapp' | 'subs', string[]][] = [['inapp', Object.keys(SKUS).filter((id) => id !== 'plus')], ['subs', ['plus']]];
  for (const [productType, ids] of groups) {
    try {
      const found = await p.getProducts({ productIdentifiers: ids.map((id) => SKUS[id]), productType: productType as PURCHASE_TYPE });
      for (const item of found.products) {
        // Android subscriptions: one entry per offer, `identifier` is the base plan and `planIdentifier` the product.
        const id = idOf(item.planIdentifier ?? item.identifier);
        if (!id) continue;
        if (id !== 'plus') { out[id] = { price: item.priceString }; continue; }
        // Play only lists offers this account may use; StoreKit says so with introEligibility (2 = yes).
        const trial = item.introductoryPrice?.price === 0 && (platform() === 'android' || item.introEligibility === 2);
        if (!out.plus || trial) out.plus = { price: item.priceString, trial, offerToken: item.offerToken };
      }
    } catch { complete = false; /* store unreachable */ }
  }
  if (complete && Object.keys(out).length) cache = out;
  return out;
}

const cancelled = (e: unknown) => (e as { code?: string })?.code === 'USER_CANCELED' || /cancel/i.test(String((e as Error)?.message));
const pending = (e: unknown) => (e as { code?: string })?.code === 'PURCHASE_PENDING' || /pending/i.test(String((e as Error)?.message));

export async function buy(id: string): Promise<BuyResult> {
  if (!platform() || !SKUS[id]) return 'error';
  return withStore<BuyResult>(async (p) => {
    try {
      const offer = id === 'plus' ? (await products(p)).plus : undefined;
      const t = await p.purchaseProduct({
        productIdentifier: SKUS[id],
        productType: (id === 'plus' ? 'subs' : 'inapp') as PURCHASE_TYPE,
        ...(id === 'plus' ? { planIdentifier: PLAY_BASE_PLAN, offerToken: offer?.offerToken } : {}),
        // Android: the pass can be bought again once consumed (done by `take`, after delivery).
        isConsumable: id === 'pass24',
      });
      if (t.purchaseState === '2') return 'pending';
      await take(p, t);
      if (id === 'plus') cache = null; // the trial is used up
      return 'ok';
    } catch (e) {
      if (cancelled(e)) return 'cancelled';
      if (pending(e)) return 'pending';
      if ((e as { code?: string })?.code === 'ITEM_ALREADY_OWNED') return (await sync(p).catch(() => [] as string[])).includes(id) ? 'ok' : 'error';
      return 'error';
    }
  }).catch(() => 'error' as const);
}

/** Closes a delivered transaction. A failure is not fatal: it comes back at the next start-up. */
async function finish(p: Plugin, t: Transaction, consumable: boolean): Promise<void> {
  try {
    if (platform() === 'ios') { if (t.needsFinish) await p.finishTransaction({ transactionId: t.transactionId }); }
    else if (consumable) await p.consumePurchase({ purchaseToken: t.purchaseToken! });
    // Play refunds a purchase that is not acknowledged within three days.
    else if (t.isAcknowledged === false) await p.acknowledgePurchase({ purchaseToken: t.purchaseToken! });
  } catch { /* retried later */ }
}

/** Delivers one store transaction: grant, save, then close. Returns its app id, or null when it grants nothing. */
async function take(p: Plugin, t: Transaction): Promise<string | null> {
  const id = idOf(t.productIdentifier);
  const android = platform() === 'android';
  // Android purchaseState: '1' paid, '2' waiting for payment.
  if (!id || (android && t.purchaseState !== undefined && t.purchaseState !== '1')) return null;
  // iOS: a refunded transaction, or an unfinished renewal of a past period, is only cleared from the queue.
  const past = id === 'plus' && !!t.needsFinish && Date.parse(t.expirationDate ?? '') <= Date.now();
  if (t.revocationDate || past) { await finish(p, t, false); return null; }
  let until = 0;
  if (id === 'pass24') {
    // Still open (Play, or unfinished on iOS) means never delivered, unless remembered: a full day from now.
    until = android || t.needsFinish ? Date.now() + DAY : Date.parse(t.purchaseDate) + DAY;
    if (!(until > Date.now())) return null;
  } else until = untilOf(id, t);
  const { saved, fresh } = grant(id, until, t.transactionId || t.purchaseToken!);
  if (saved) await finish(p, t, id === 'pass24');
  return fresh ? id : null;
}

/** Reads what is left to deliver and what the account owns. Throws when the store cannot answer: nothing is then removed. */
async function sync(p: Plugin): Promise<string[]> {
  const ios = platform() === 'ios';
  const found: string[] = [];
  const deliver = async (list: Transaction[]) => {
    for (const t of list) {
      const id = await take(p, t);
      if (id) found.push(id);
    }
  };
  // iOS does not list unfinished consumables with the entitlements. Play lists everything still open in getPurchases.
  if (ios) await deliver((await p.getUnfinishedTransactions().catch(() => ({ transactions: [] }))).transactions);
  const { purchases } = await p.getPurchases(ios ? { onlyCurrentEntitlements: true } : {});
  await deliver(purchases);
  // The answer is complete: no subscription in it means it has ended.
  if (!found.includes('plus')) apply((e) => (e.subUntil ? { ...e, subUntil: 0 } : e));
  return found;
}

/** At start-up and on return to the app: delivers what is pending, brings back purchases and the active subscription. */
export async function refreshEntitlements(): Promise<void> {
  if (!platform()) return;
  try { await withStore(sync); } catch { /* offline: keep what is saved */ }
}

/** « Restaurer mes achats ». */
export async function restore(): Promise<RestoreResult> {
  if (!platform()) return 'error';
  try {
    return await withStore<RestoreResult>(async (p) => {
      await p.restorePurchases();
      return (await sync(p)).length ? 'ok' : 'empty';
    });
  } catch {
    return 'error';
  }
}

/** The store's own screen to change or cancel the subscription. False when it cannot be opened. */
export async function manageSubscriptions(): Promise<boolean> {
  if (!platform()) return false;
  try { await withStore((p) => p.manageSubscriptions()); return true; } catch { return false; }
}

/** Purchases that complete outside `buy` (parental approval, pending payment). */
export async function listenTransactions(): Promise<void> {
  if (!platform()) return;
  try {
    await withStore(async (p) => {
      await p.addListener('transactionUpdated', (t) => void withStore((q) => take(q, t)).catch(() => {}));
    });
  } catch { /* plugin unavailable */ }
}
