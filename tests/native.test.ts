import { afterEach, describe, expect, it, vi } from 'vitest';
import { canShareFiles, haptic, hideSplash, isNative, onBackButton, setStatusBar, share } from '../src/native';

const nav = (n: object) => vi.stubGlobal('navigator', n);
afterEach(() => vi.unstubAllGlobals());

describe('native layer without Capacitor', () => {
  it('is not native, and native-only functions do nothing', async () => {
    expect(isNative()).toBe(false);
    const handler = vi.fn(() => true);
    onBackButton(handler)();
    await expect(setStatusBar(true)).resolves.toBeUndefined();
    await expect(hideSplash()).resolves.toBeUndefined();
    expect(handler).not.toHaveBeenCalled();
  });

  it('haptic falls back to navigator.vibrate, and never throws', async () => {
    const vibrate = vi.fn();
    nav({ vibrate });
    await haptic('light');
    await haptic('boom');
    expect(vibrate.mock.calls).toEqual([[10], [400]]);
    nav({});
    await expect(haptic('success')).resolves.toBeUndefined();
    nav({ vibrate: () => { throw new Error('blocked'); } });
    await expect(haptic('warning')).resolves.toBeUndefined();
  });

  const files = [new File(['x'], 'a.png', { type: 'image/png' })];

  it('share uses the Web Share API, with files when accepted', async () => {
    const send = vi.fn(async () => {});
    nav({ share: send, canShare: () => true });
    expect(canShareFiles(files)).toBe(true);
    expect(await share({ title: 'T', text: 't', files })).toBe('shared');
    expect(send).toHaveBeenCalledWith({ title: 'T', text: 't', files });
    nav({ share: send, canShare: () => false });
    expect(canShareFiles(files)).toBe(false);
    await share({ title: 'T', url: 'u', files });
    expect(send).toHaveBeenLastCalledWith({ title: 'T', url: 'u' });
  });

  it('share reports a cancelled sheet without copying', async () => {
    const writeText = vi.fn(async () => {});
    nav({ share: async () => { throw new DOMException('no', 'AbortError'); }, clipboard: { writeText } });
    expect(await share({ title: 'T', text: 't' })).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('share copies to the clipboard otherwise', async () => {
    const writeText = vi.fn(async () => {});
    nav({ clipboard: { writeText } });
    expect(await share({ title: 'T', text: 'Viens', url: 'https://x' })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('Viens https://x');
    nav({});
    expect(await share({ title: 'T', text: 't' })).toBe('unavailable');
  });
});
