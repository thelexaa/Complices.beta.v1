/**
 * The only door to Capacitor: games and screens import this module, never a plugin.
 * Outside the native app each function falls back to the web API, or does nothing.
 * Plugins are imported behind `__NET__ === 'native'`, so the web builds do not carry them.
 */

/** Online play (rooms) exists on the web builds only. */
export const ONLINE = __NET__ !== 'native';

/** Real store purchases: the native production app only. The beta keeps them simulated everywhere. */
export const STORE = __NET__ === 'native' && !__BETA__;

/**
 * Same test as Capacitor's own (the bridge injected by the native shell), without importing it: in the
 * single-file build its code may not have run yet when the app starts.
 */
export function isNative(): boolean {
  const w = globalThis as { androidBridge?: unknown; webkit?: { messageHandlers?: { bridge?: unknown } } };
  return __NET__ === 'native' && !!(w.androidBridge || w.webkit?.messageHandlers?.bridge);
}

export type Haptic = 'light' | 'medium' | 'success' | 'warning' | 'boom';

const PATTERNS: Record<Haptic, number | number[]> = { light: 10, medium: 30, success: [20, 60, 30], warning: [60, 60, 60], boom: 400 };

export async function haptic(kind: Haptic): Promise<void> {
  try {
    if (__NET__ === 'native' && isNative()) {
      const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
      if (kind === 'boom') await Haptics.vibrate({ duration: 400 });
      else if (kind === 'success' || kind === 'warning') await Haptics.notification({ type: kind === 'success' ? NotificationType.Success : NotificationType.Warning });
      else await Haptics.impact({ style: kind === 'light' ? ImpactStyle.Light : ImpactStyle.Medium });
    } else navigator.vibrate?.(PATTERNS[kind]);
  } catch { /* unsupported: the game goes on */ }
}

export interface ShareData { title: string; text?: string; url?: string; files?: File[] }
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'unavailable';

export function canShareFiles(files: File[]): boolean {
  return isNative() || !!(typeof navigator.share === 'function' && navigator.canShare?.({ files }));
}

const base64 = (file: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(file);
});

export async function share({ files, ...data }: ShareData): Promise<ShareResult> {
  if (__NET__ === 'native' && isNative()) {
    try {
      const { Share } = await import('@capacitor/share');
      // The system sheet only takes files that exist on disk: write them to the cache first.
      let uris: string[] | undefined;
      if (files?.length) {
        const { Filesystem, Directory } = await import('@capacitor/filesystem');
        uris = await Promise.all(files.map(async (f) => (await Filesystem.writeFile({ path: f.name, data: await base64(f), directory: Directory.Cache })).uri));
      }
      await Share.share({ ...data, files: uris });
      return 'shared';
    } catch (e) {
      return /cancel/i.test(String((e as Error)?.message)) ? 'cancelled' : 'unavailable';
    }
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(files && canShareFiles(files) ? { ...data, files } : data);
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText([data.text, data.url].filter(Boolean).join(' '));
    return 'copied';
  } catch {
    return 'unavailable';
  }
}

/** Android back button. When the handler returns false (nothing to go back to), the app quits. */
export function onBackButton(handler: () => boolean): () => void {
  if (!(__NET__ === 'native' && isNative())) return () => {};
  let off = () => {};
  let dropped = false;
  void import('@capacitor/app').then(async ({ App }) => {
    const h = await App.addListener('backButton', () => { if (!handler()) void App.exitApp(); });
    off = () => void h.remove();
    if (dropped) off();
  });
  return () => { dropped = true; off(); };
}

/** System bars following the app's look: light icons on the dark « Salon », dark icons on « Jour ». */
export async function setStatusBar(dark: boolean): Promise<void> {
  if (!(__NET__ === 'native' && isNative())) return;
  try {
    // SystemBars (part of core) keeps the style after a system theme change; StatusBar paints the bar before Android 15.
    const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
    await SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
    const { StatusBar } = await import('@capacitor/status-bar');
    await StatusBar.setBackgroundColor({ color: dark ? '#1B1613' : '#ECE9F5' });
  } catch { /* not supported on this platform */ }
}

export async function hideSplash(): Promise<void> {
  if (!(__NET__ === 'native' && isNative())) return;
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch { /* already hidden */ }
}

/** Asks the system for its rating dialog. No question of our own first (Apple forbids it). */
export async function requestReview(): Promise<void> {
  if (!(__NET__ === 'native' && isNative())) return;
  try {
    const { InAppReview } = await import('@capacitor-community/in-app-review');
    await InAppReview.requestReview();
  } catch { /* quota reached or store unavailable: nothing to say */ }
}

/** Opens a web page outside the app. */
export async function openExternal(url: string): Promise<void> {
  if (!(__NET__ === 'native' && isNative())) return;
  try {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url });
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}
