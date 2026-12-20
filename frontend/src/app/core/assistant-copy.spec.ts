import { ASSISTANT_COPY, copyFor } from './assistant-copy';

const SLUGS = ['general', 'writing', 'communication', 'research', 'documents', 'learning', 'career', 'decisions', 'travel'];

describe('ASSISTANT_COPY', () => {
  it('couvre les 9 assistants du catalogue dans les deux langues', () => {
    for (const locale of ['fr', 'en'] as const) {
      expect(Object.keys(ASSISTANT_COPY[locale]).sort()).toEqual([...SLUGS].sort());
    }
  });

  it('a 3 capacités et 3 exemples, sans texte vide, pour chaque assistant', () => {
    for (const locale of ['fr', 'en'] as const) {
      for (const slug of SLUGS) {
        const c = copyFor(locale, slug)!;
        expect(c.capabilities.length).toBe(3);
        expect(c.examples.length).toBe(3);
        expect([c.name, c.description, ...c.capabilities, ...c.examples].every((t) => t.trim().length > 0)).toBe(true);
      }
    }
  });

  it('retourne undefined pour un assistant inconnu', () => {
    expect(copyFor('fr', 'nope')).toBeUndefined();
  });
});
