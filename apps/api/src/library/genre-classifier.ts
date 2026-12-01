import { BookGenre, isBookGenre } from './book-genre';

const RULES: Array<[BookGenre, string[]]> = [
  [BookGenre.TERROR, ['terror', 'horror', 'miedo']],
  [BookGenre.ROMANTICO, ['romantico', 'romance', 'de amor']],
  [BookGenre.CIENCIA_FICCION, ['ciencia ficcion', 'espacial']],
  [BookGenre.POLICIACO, ['polici', 'misterio', 'crimen']],
  [BookGenre.HUMOR, ['humor', 'comedia', 'risa']],
  [BookGenre.FANTASIA, ['fantasia']],
  [BookGenre.HISTORICO, ['historico']],
  [BookGenre.AVENTURA, ['aventura']],
  [BookGenre.DRAMA, ['drama']],
  [BookGenre.NO_FICCION, ['no ficcion', 'ensayo']],
];

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export function classifyGenre(message: string): BookGenre | null {
  const text = normalizeSearchText(message);
  const matches = RULES.filter(([, words]) =>
    words.some((word) => text.includes(word)),
  ).map(([genre]) => genre);
  const unique = [...new Set(matches)];
  return unique.length === 1 ? unique[0] : null;
}

export function parseGenreToken(raw: string): BookGenre | null {
  const token = raw
    .trim()
    .toUpperCase()
    .split(/\s+/)[0]
    ?.replace(/[^A-Z_]/g, '');
  if (!token || token === 'NONE') {
    return null;
  }

  return isBookGenre(token) ? token : null;
}

const BRANCH_WORDS: Array<[string, string]> = [
  ['norte', 'branch_norte'],
  ['sur', 'branch_sur'],
  ['este', 'branch_este'],
  ['oeste', 'branch_oeste'],
  ['centro', 'branch_centro'],
];

export function classifyBranch(message: string): string | undefined {
  const text = normalizeSearchText(message);
  const hits = BRANCH_WORDS.filter(([word]) =>
    new RegExp(`\\b${word}\\b`).test(text),
  );
  return hits.length === 1 ? hits[0][1] : undefined;
}

export function wantsAvailableNow(message: string): boolean {
  const text = normalizeSearchText(message);
  return ['hoy', 'libre', 'llevar', 'disponible', 'available', 'today'].some(
    (word) => text.includes(word),
  );
}
