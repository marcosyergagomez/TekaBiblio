import { BookGenre } from './book-genre';
import { normalizeBranch, normalizeGenre } from './tool-args';

describe('tool args', () => {
  it('accepts a genre written as normal words', () => {
    expect(normalizeGenre('ciencia ficcion')).toBe(BookGenre.CIENCIA_FICCION);
    expect(normalizeGenre('terror')).toBe(BookGenre.TERROR);
    expect(normalizeGenre('cocina')).toBeNull();
  });

  it('maps a branch name to the catalog id', () => {
    expect(normalizeBranch('Norte')).toBe('branch_norte');
    expect(normalizeBranch('branch_sur')).toBe('branch_sur');
    expect(normalizeBranch('Madrid')).toBeUndefined();
  });
});
