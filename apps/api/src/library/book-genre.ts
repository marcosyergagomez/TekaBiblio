export enum BookGenre {
  TERROR = 'TERROR',
  ROMANTICO = 'ROMANTICO',
  FANTASIA = 'FANTASIA',
  CIENCIA_FICCION = 'CIENCIA_FICCION',
  POLICIACO = 'POLICIACO',
  HISTORICO = 'HISTORICO',
  AVENTURA = 'AVENTURA',
  DRAMA = 'DRAMA',
  HUMOR = 'HUMOR',
  NO_FICCION = 'NO_FICCION',
}

export const BOOK_GENRES = Object.values(BookGenre);

export const GENRE_LABEL: Record<BookGenre, string> = {
  [BookGenre.TERROR]: 'terror',
  [BookGenre.ROMANTICO]: 'romantico',
  [BookGenre.FANTASIA]: 'fantasia',
  [BookGenre.CIENCIA_FICCION]: 'ciencia ficcion',
  [BookGenre.POLICIACO]: 'policiaco',
  [BookGenre.HISTORICO]: 'historico',
  [BookGenre.AVENTURA]: 'aventura',
  [BookGenre.DRAMA]: 'drama',
  [BookGenre.HUMOR]: 'humor',
  [BookGenre.NO_FICCION]: 'no ficcion',
};

export const REVIEW_PRIOR_VOTES = 5;
export const PROMPT_VERSION = 'v1';

export function isBookGenre(value: string): value is BookGenre {
  return (BOOK_GENRES as string[]).includes(value);
}
