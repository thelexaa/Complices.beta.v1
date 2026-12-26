/** Build constants shared by modules that must stay DOM-free (see vite.config.ts `define`). */

/** Real store purchases: the native production app only. The beta keeps them simulated everywhere. */
export const STORE = __NET__ === 'native' && !__BETA__;

/** Tester feedback: beta builds only (never true in a store build, which is not a beta). */
export const FEEDBACK = __BETA__;
