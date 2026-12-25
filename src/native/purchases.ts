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

type Apply = (change: (ent: Ent) => Ent) => void;
let apply: Apply = () => {};
/** Where granted entitlements go (the app's store). */
export function bindEntitlements(fn: Apply) { apply = fn; }

function platform(): 'android' | 'ios' | null {
  const w = globalThis as { androidBridge?: unknown; webkit?: { messageHandlers?: { bridge?: unknown } } };
  return w.androidBridge ? 'android' : w.webkit?.messageHandlers?.bridge ? 'ios' : null;
}

/** The module, never the plugin itself: a Capacitor proxy returned from a promise would be read as a thenable. */
const load = () => import('@capgo/native-purchases');

const idOf = (sku: string) => Object.keys(SKUS).find((id) => SKUS[id] === sku);

function grant(id: string, until: number) {
  apply((e) => {
    if (id === 'pass24') return until > e.passUntil ? { ...e, passUntil: until } : e;
    if (id === 'plus') return { ...e, subUntil: until };
    if (id === 'lifetime') return e.lifetime ? e : { ...e, lifetime: true };
    return e.packs.includes(id) ? e : { ...e, packs: [...e.packs, id] };
  });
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

/** Localised prices from the store. Empty (the app shows its own grid) when the store cannot be reached. */
export async function loadProducts(): Promise<Record<string, ProductInfo>> {
  if (cache) return cache;
  if (!platform()) return {};
  const out: Record<string, ProductInfo> = {};
  try {
    const { NativePurchases } = await load();
    const get = (productType: 'inapp' | 'subs', ids: string[]) =>
      NativePurchases.getProducts({ productIdentifiers: ids.map((id) => SKUS[id]), productType: productType as PURCHASE_TYPE });
    const results = await Promise.allSettled([get('inapp', Object.keys(SKUS).filter((id) => id !== 'plus')), get('subs', ['plus'])]);
    for (const r of results) {
      if (r.status !== 'fulfilled') continue;
      for (const p of r.value.products) {
        // Android subscriptions: one entry per offer, `identifier` is the base plan and `planIdentifier` the product.
        const id = idOf(p.planIdentifier ?? p.identifier);
        if (!id) continue;
        if (id !== 'plus') { out[id] = { price: p.priceString }; continue; }
        // Play only lists offers this account may use; StoreKit says so with introEligibility (1 = no).
        const trial = p.introductoryPrice?.price === 0 && p.introEligibility !== 1;
        if (!out.plus || trial) out.plus = { price: p.priceString, trial, offerToken: p.offerToken };
      }
    }
    if (results.every((r) => r.status === 'fulfilled') && Object.keys(out).length) cache = out;
  } catch { /* store unreachable: fallback prices */ }
  return out;
}

const cancelled = (e: unknown) => (e as { code?: string })?.code === 'USER_CANCELED' || /cancel/i.test(String((e as Error)?.message));
const pending = (e: unknown) => (e as { code?: string })?.code === 'PURCHASE_PENDING' || /pending/i.test(String((e as Error)?.message));

export async function buy(id: string): Promise<BuyResult> {
  if (!platform() || !SKUS[id]) return 'error';
  try {
    const offer = id === 'plus' ? (await loadProducts()).plus : undefined;
    const { NativePurchases } = await load();
    const t = await NativePurchases.purchaseProduct({
      productIdentifier: SKUS[id],
      productType: (id === 'plus' ? 'subs' : 'inapp') as PURCHASE_TYPE,
      ...(id === 'plus' ? { planIdentifier: PLAY_BASE_PLAN, offerToken: offer?.offerToken } : {}),
      // Android: consume the pass so that it can be bought again.
      isConsumable: id === 'pass24',
    });
    if (t.purchaseState === '2') return 'pending';
    grant(id, untilOf(id, t));
    if (id === 'plus') cache = null; // the trial is used up
    return 'ok';
  } catch (e) {
    if (cancelled(e)) return 'cancelled';
    if (pending(e)) return 'pending';
    if ((e as { code?: string })?.code === 'ITEM_ALREADY_OWNED') return (await sync().catch(() => [] as string[])).includes(id) ? 'ok' : 'error';
    return 'error';
  }
}

/** Grants what one store transaction is worth. Returns its app id, or null when it grants nothing. */
async function take(t: Transaction): Promise<string | null> {
  const id = idOf(t.productIdentifier);
  const android = platform() === 'android';
  // Android purchaseState: '1' paid, '2' waiting for payment.
  if (!id || t.revocationDate || (android && t.purchaseState !== undefined && t.purchaseState !== '1')) return null;
  const { NativePurchases } = await load();
  if (id === 'pass24') {
    if (!android) {
      const until = Date.parse(t.purchaseDate) + DAY;
      if (!(until > Date.now())) return null;
      grant(id, until);
      return id;
    }
    // A pass still owned on Play was never delivered (pending payment, app closed): consume, then grant once.
    try { await NativePurchases.consumePurchase({ purchaseToken: t.purchaseToken! }); } catch { return null; }
    grant(id, Date.now() + DAY);
    return id;
  }
  grant(id, untilOf(id, t));
  // Play refunds a purchase that is not acknowledged within three days.
  if (android && t.isAcknowledged === false) await NativePurchases.acknowledgePurchase({ purchaseToken: t.purchaseToken! }).catch(() => {});
  return id;
}

/** Reads what the account owns. Throws when the store cannot answer: nothing is then removed. */
async function sync(): Promise<string[]> {
  const { NativePurchases } = await load();
  const { purchases } = await NativePurchases.getPurchases(platform() === 'ios' ? { onlyCurrentEntitlements: true } : {});
  const found: string[] = [];
  for (const t of purchases) {
    const id = await take(t);
    if (id) found.push(id);
  }
  // The answer is complete: no subscription in it means it has ended.
  if (!found.includes('plus')) apply((e) => (e.subUntil ? { ...e, subUntil: 0 } : e));
  return found;
}

/** At start-up and on return to the app: silently brings back purchases and the active subscription. */
export async function refreshEntitlements(): Promise<void> {
  if (!platform()) return;
  try { await sync(); } catch { /* offline: keep what is saved */ }
}

/** « Restaurer mes achats ». */
export async function restore(): Promise<RestoreResult> {
  if (!platform()) return 'error';
  try {
    const { NativePurchases } = await load();
    await NativePurchases.restorePurchases();
    return (await sync()).length ? 'ok' : 'empty';
  } catch {
    return 'error';
  }
}

/** Purchases that complete outside `buy` (parental approval, pending payment). */
export async function listenTransactions(): Promise<void> {
  if (!platform()) return;
  try {
    const { NativePurchases } = await load();
    await NativePurchases.addListener('transactionUpdated', (t) => void take(t).catch(() => {}));
  } catch { /* plugin unavailable */ }
}
