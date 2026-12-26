/// <reference types="vite/client" />

/** Build target, set by vite.config.ts: 'room' (artifact), 'peer' (GitHub Pages) or 'native' (Capacitor). */
declare const __NET__: string;
/** Beta build (branch beta/i18n): simulated purchases, beta badge and wording, even in the native app. */
declare const __BETA__: boolean;
/** Version and commit (or build date) of this build. */
declare const __BUILD__: string;
