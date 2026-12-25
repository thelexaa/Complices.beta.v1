import { describe, expect, it } from 'vitest';
import { mask, maskNames } from '../src/ui/share';

describe('share image without names', () => {
  const names = ['Léa', 'Hugo', 'Anne', 'Anne-Sophie', '$x'];

  it('masks every player name in the title', () => {
    expect(maskNames('Léa et Hugo remportent la partie ex æquo', names)).toBe(`${mask('Léa')} et ${mask('Hugo')} remportent la partie ex æquo`);
  });

  it('masks names inside a quote, whatever the case, after an elision too', () => {
    expect(maskNames('le chat d’Anne a vu LÉA', names)).toBe(`le chat d’${mask('Anne')} a vu ${mask('Léa')}`);
  });

  it('prefers the longest name and keeps other words intact', () => {
    expect(maskNames('Anne-Sophie et Annecy, Hugoline', names)).toBe(`${mask('Anne-Sophie')} et Annecy, Hugoline`);
  });

  it('treats names as plain text, not patterns', () => {
    expect(maskNames('gagné par $x', names)).toBe(`gagné par ${mask('$x')}`);
  });

  it('leaves a text without names unchanged', () => {
    expect(maskNames('Le mytho de la soirée', names)).toBe('Le mytho de la soirée');
  });
});
