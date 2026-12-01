import { BookGenre } from './book-genre';
import {
  classifyBranch,
  classifyGenre,
  parseGenreToken,
  wantsAvailableNow,
} from './genre-classifier';

describe('genre classifier', () => {
  it('maps fear to terror and strips accents', () => {
    expect(classifyGenre('quiero algo de miedo')).toBe(BookGenre.TERROR);
    expect(classifyGenre('un romantico para esta noche')).toBe(
      BookGenre.ROMANTICO,
    );
  });

  it('refuses a message that names two genres', () => {
    expect(classifyGenre('terror romantico')).toBeNull();
  });

  it('reads one branch and an availability request', () => {
    expect(classifyBranch('en la sede norte')).toBe('branch_norte');
    expect(classifyBranch('entre norte y sur')).toBeUndefined();
    expect(wantsAvailableNow('para llevarme hoy')).toBe(true);
  });

  it('parses a model token', () => {
    expect(parseGenreToken('TERROR')).toBe(BookGenre.TERROR);
    expect(parseGenreToken('none')).toBeNull();
    expect(parseGenreToken('DROP TABLE')).toBeNull();
  });
});
