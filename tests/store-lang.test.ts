import { describe, expect, it } from 'vitest';
import { initial, restore } from '../src/store';

describe('language setting of a saved game', () => {
  const { lang: _, ...old } = initial();
  it('a save from before the setting follows the phone', () => expect(restore(old).lang).toBe('auto'));
  it('an unsupported value follows the phone', () => expect(restore({ ...old, lang: 'de' }).lang).toBe('auto'));
  it('a supported choice is kept', () => expect(restore({ ...old, lang: 'pt' }).lang).toBe('pt'));
});
