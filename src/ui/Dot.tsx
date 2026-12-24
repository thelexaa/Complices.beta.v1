import { shapeOf } from '../store';

// Twelve shapes on a 24 x 24 grid, one per player colour. Inline SVG: no Unicode glyph, no emoji fallback.
export const SHAPES = [
  'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z',
  'M12 3L22 20H2z',
  'M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z',
  'M12 2L22 12L12 22L2 12z',
  'M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6z',
  'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  'M15 3A9 9 0 1 0 21 15A7 7 0 0 1 15 3z',
  'M12 21C4 14 2 10 2 7.5A4.5 4.5 0 0 1 12 6A4.5 4.5 0 0 1 22 7.5C22 10 20 14 12 21z',
  'M12 2L21 7V17L12 22L3 17V7z',
  'M12 2C12 2 4.5 11 4.5 15A7.5 7.5 0 0 0 19.5 15C19.5 11 12 2 12 2z',
  'M13 2L4 14H11L10 22L20 9H13z',
  'M12 2L22 9.5L18 21H6L2 9.5z',
];

/** A player's mark: colour plus shape. The name next to it carries the identity for screen readers. */
export function Dot({ p, size = 24, color }: { p: { color: string }; size?: number; color?: string }) {
  return (
    <svg class="dot" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={SHAPES[shapeOf(p.color)]} fill={color ?? p.color} stroke="var(--dot-ring)" stroke-width="2" stroke-linejoin="round" paint-order="stroke" />
    </svg>
  );
}
