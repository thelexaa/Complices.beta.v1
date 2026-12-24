import type { ComponentChildren } from 'preact';
import type { GameId } from '../store';

// Seven gobos (the stencils that shape a stage light), one per game. Stroke only, 32 x 32.
const PATHS: Record<GameId, ComponentChildren> = {
  mytho: <><circle cx="13" cy="13" r="8" /><path d="M19 19L27 27" /></>,
  meche: <><rect x="9" y="13" width="14" height="16" rx="3" /><path d="M16 13c0-4 4-3 4-7" /><path d="M20 2v3M17 3.5l1.5 1.5M23 3.5L21.5 5" /></>,
  ecart: <><path d="M16 5v21M8 26h16M5 10h22" /><path d="M5 10L2 19h6zM27 10l-3 9h6z" /></>,
  invites: <path d="M16 4l3.6 8 8.4 1-6.2 5.8 1.7 8.7L16 23l-7.5 4.5 1.7-8.7L4 13l8.4-1z" />,
  synchro: <><path d="M6 26L26 6M16 6h10v10" /><path d="M6 6L26 26M26 16v10H16" /></>,
  trait: <><path d="M6 26l2-7L21 6l5 5L13 24z" /><path d="M18 9l5 5" /></>,
  coup: <><circle cx="16" cy="16" r="11" /><circle cx="16" cy="16" r="5" /><circle cx="16" cy="16" r="1" /></>,
};

export function Gobo({ game }: { game: GameId }) {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      {PATHS[game]}
    </svg>
  );
}

/** Logo: two discs of light that cross; the overlap is a third colour (clip path, no blend mode). */
export function Logo() {
  return (
    <svg class="logo" viewBox="0 0 84 48" width="84" height="48" aria-hidden="true" focusable="false">
      <defs><clipPath id="logo-a"><circle cx="30" cy="24" r="22" /></clipPath></defs>
      <circle cx="30" cy="24" r="22" fill="var(--g-mytho)" />
      <circle cx="54" cy="24" r="22" fill="var(--g-ecart)" />
      <circle cx="54" cy="24" r="22" fill="var(--g-invites)" clip-path="url(#logo-a)" />
    </svg>
  );
}
