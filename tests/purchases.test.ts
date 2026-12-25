import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initial, type Ent } from '../src/store';

const plugin = {
  getProducts: vi.fn(), purchaseProduct: vi.fn(), getPurchases: vi.fn(), restorePurchases: vi.fn(),
  consumePurchase: vi.fn(), acknowledgePurchase: vi.fn(), addListener: vi.fn(),
};
vi.mock('@capgo/native-purchases', () => ({ NativePurchases: plugin }));

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2027, 0, 1);
let ent: Ent;
let iap: typeof import('../src/native/purchases');

const on = async (os: 'android' | 'ios' | null) => {
  if (os === 'android') vi.stubGlobal('androidBridge', {});
  if (os === 'ios') vi.stubGlobal('webkit', { messageHandlers: { bridge: {} } });
  vi.resetModules();
  iap = await import('../src/native/purchases');
  iap.bindEntitlements((change) => { ent = change(ent); });
};
const tx = (sku: string, more: object = {}) => ({ transactionId: '1', productIdentifier: sku, purchaseDate: new Date(NOW).toISOString(), purchaseState: '1', isAcknowledged: true, purchaseToken: 'tok', willCancel: null, ...more });
const fail = (message: string, code?: string) => Object.assign(new Error(message), { code });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  ent = initial().ent;
  for (const f of Object.values(plugin)) f.mockReset().mockResolvedValue(undefined);
  plugin.getProducts.mockResolvedValue({ products: [] });
  plugin.getPurchases.mockResolvedValue({ purchases: [] });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('purchases outside a native shell', () => {
  it('never calls the plugin', async () => {
    await on(null);
    expect(await iap.loadProducts()).toEqual({});
    expect(await iap.buy('pass24')).toBe('error');
    expect(await iap.restore()).toBe('error');
    await iap.refreshEntitlements();
    await iap.listenTransactions();
    for (const f of Object.values(plugin)) expect(f).not.toHaveBeenCalled();
  });
});

describe('products', () => {
  it('maps store prices and the Android trial offer', async () => {
    await on('android');
    plugin.getProducts.mockImplementation(async ({ productType }) => ({
      products: productType === 'inapp'
        ? [{ identifier: 'complices.pack.fetes', priceString: 'CHF 3.00' }]
        : [
          { identifier: 'annual', planIdentifier: 'complices.plus.annual', priceString: 'CHF 15', offerToken: 'base', introductoryPrice: null },
          { identifier: 'annual', planIdentifier: 'complices.plus.annual', priceString: 'CHF 15', offerToken: 'free', introductoryPrice: { price: 0 } },
        ],
    }));
    expect(await iap.loadProducts()).toEqual({ fetes: { price: 'CHF 3.00' }, plus: { price: 'CHF 15', trial: true, offerToken: 'free' } });
    await iap.buy('plus');
    expect(plugin.purchaseProduct).not.toHaveBeenCalledWith(expect.objectContaining({ offerToken: 'base' }));
  });

  it('shows no trial to an account that used it (StoreKit)', async () => {
    await on('ios');
    plugin.getProducts.mockImplementation(async ({ productType }) => ({ products: productType === 'subs' ? [{ identifier: 'complices.plus.annual', priceString: '14,99 €', introductoryPrice: { price: 0 }, introEligibility: 1 }] : [] }));
    expect((await iap.loadProducts()).plus.trial).toBe(false);
  });

  it('returns nothing without network', async () => {
    await on('android');
    plugin.getProducts.mockRejectedValue(fail('offline', 'NETWORK_ERROR'));
    expect(await iap.loadProducts()).toEqual({});
  });
});

describe('buy', () => {
  it('the pass is consumable and lasts 24 hours', async () => {
    await on('android');
    plugin.purchaseProduct.mockResolvedValue(tx('complices.pass24'));
    expect(await iap.buy('pass24')).toBe('ok');
    expect(plugin.purchaseProduct).toHaveBeenCalledWith({ productIdentifier: 'complices.pass24', productType: 'inapp', isConsumable: true });
    expect(ent.passUntil).toBe(NOW + DAY);
  });

  it('a pack and lifetime are kept', async () => {
    await on('ios');
    plugin.purchaseProduct.mockImplementation(async (o) => tx(o.productIdentifier));
    await iap.buy('fetes');
    await iap.buy('lifetime');
    expect(ent).toMatchObject({ packs: ['fetes'], lifetime: true });
  });

  it('the subscription runs until its expiry on iOS, on a rolling window on Android', async () => {
    await on('ios');
    plugin.purchaseProduct.mockResolvedValue(tx('complices.plus.annual', { expirationDate: new Date(NOW + 3 * DAY).toISOString() }));
    await iap.buy('plus');
    expect(plugin.purchaseProduct).toHaveBeenCalledWith(expect.objectContaining({ productType: 'subs', planIdentifier: 'annual', isConsumable: false }));
    expect(ent.subUntil).toBe(NOW + 3 * DAY);
    await on('android');
    vi.stubGlobal('webkit', undefined);
    plugin.purchaseProduct.mockResolvedValue(tx('complices.plus.annual'));
    await iap.buy('plus');
    expect(ent.subUntil).toBe(NOW + 35 * DAY);
  });

  it.each([
    ['cancelled', fail('Purchase is not purchased', 'USER_CANCELED')],
    ['cancelled', fail('User cancelled')],
    ['pending', fail('Purchase is pending', 'PURCHASE_PENDING')],
    ['pending', fail('Transaction pending')],
    ['error', fail('Purchase is not purchased', 'NETWORK_ERROR')],
  ])('reports %s and grants nothing', async (result, error) => {
    await on('android');
    plugin.purchaseProduct.mockRejectedValue(error);
    expect(await iap.buy('lifetime')).toBe(result);
    expect(ent).toEqual(initial().ent);
  });

  it('an item already owned is brought back', async () => {
    await on('android');
    plugin.purchaseProduct.mockRejectedValue(fail('Purchase is not purchased', 'ITEM_ALREADY_OWNED'));
    plugin.getPurchases.mockResolvedValue({ purchases: [tx('complices.lifetime')] });
    expect(await iap.buy('lifetime')).toBe('ok');
    expect(ent.lifetime).toBe(true);
  });
});

describe('refresh and restore', () => {
  it('brings back non consumables and the subscription, and acknowledges them', async () => {
    await on('android');
    plugin.getPurchases.mockResolvedValue({ purchases: [tx('complices.pack.dossiers', { isAcknowledged: false }), tx('complices.plus.annual'), tx('complices.lifetime', { purchaseState: '2' })] });
    await iap.refreshEntitlements();
    expect(ent).toMatchObject({ packs: ['dossiers'], lifetime: false, subUntil: NOW + 35 * DAY });
    expect(plugin.acknowledgePurchase).toHaveBeenCalledWith({ purchaseToken: 'tok' });
    expect(plugin.restorePurchases).not.toHaveBeenCalled();
  });

  it('ends a subscription the store no longer lists, but not when the store cannot answer', async () => {
    await on('ios');
    ent = { ...ent, subUntil: NOW + DAY, packs: ['fetes'] };
    plugin.getPurchases.mockRejectedValue(fail('offline'));
    await iap.refreshEntitlements();
    expect(ent.subUntil).toBe(NOW + DAY);
    plugin.getPurchases.mockResolvedValue({ purchases: [] });
    await iap.refreshEntitlements();
    expect(plugin.getPurchases).toHaveBeenLastCalledWith({ onlyCurrentEntitlements: true });
    expect(ent).toMatchObject({ subUntil: 0, packs: ['fetes'] });
  });

  it('delivers a pass never consumed on Play, only if the consume succeeds', async () => {
    await on('android');
    plugin.getPurchases.mockResolvedValue({ purchases: [tx('complices.pass24')] });
    plugin.consumePurchase.mockRejectedValueOnce(fail('offline'));
    await iap.refreshEntitlements();
    expect(ent.passUntil).toBe(0);
    await iap.refreshEntitlements();
    expect(plugin.consumePurchase).toHaveBeenLastCalledWith({ purchaseToken: 'tok' });
    expect(ent.passUntil).toBe(NOW + DAY);
  });

  it('restore says whether something was found', async () => {
    await on('ios');
    expect(await iap.restore()).toBe('empty');
    plugin.getPurchases.mockResolvedValue({ purchases: [tx('complices.lifetime')] });
    expect(await iap.restore()).toBe('ok');
    expect(plugin.restorePurchases).toHaveBeenCalled();
    plugin.restorePurchases.mockRejectedValue(fail('offline'));
    expect(await iap.restore()).toBe('error');
  });

  it('grants a purchase approved later, but not a revoked one', async () => {
    await on('ios');
    await iap.listenTransactions();
    const listener = plugin.addListener.mock.calls[0][1];
    listener(tx('complices.lifetime', { revocationDate: 'x' }));
    listener(tx('complices.pass24'));
    await vi.waitFor(() => expect(ent.passUntil).toBe(NOW + DAY));
    expect(ent.lifetime).toBe(false);
  });
});
