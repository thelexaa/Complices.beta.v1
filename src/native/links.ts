/** Store pages of the native app, shared with result images. */
export const STORE_URL_ANDROID = 'https://play.google.com/store/apps/details?id=io.github.thelexaa.complices';
/** Empty until App Store Connect gives the app its numeric id (GUIDE-PUBLICATION.md). */
export const STORE_URL_IOS: string = '';

/** The page of the phone's own store, undefined when there is none yet. */
export function storeUrl(): string | undefined {
  return ((globalThis as { androidBridge?: unknown }).androidBridge ? STORE_URL_ANDROID : STORE_URL_IOS) || undefined;
}
