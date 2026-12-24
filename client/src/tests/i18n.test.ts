import { describe, it, expect } from 'vitest';
import { translations } from '../i18n/translations';

describe('Bilingual i18n Dictionary Parity (English & Hindi)', () => {
  it('defines matching non-empty Hindi translations for every English UI key', () => {
    const enKeys = Object.keys(translations.en) as (keyof typeof translations.en)[];
    const hiKeys = Object.keys(translations.hi);
    expect(hiKeys.sort()).toEqual([...enKeys].sort());
    for (const k of enKeys) {
      expect(translations.en[k].trim().length).toBeGreaterThan(0);
      expect(translations.hi[k].trim().length).toBeGreaterThan(0);
    }
  });
});
