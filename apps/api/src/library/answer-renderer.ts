import { BookGenre, GENRE_LABEL } from './book-genre';
import { RecommendedBook } from './library.types';

export type AnswerLocale = 'es' | 'en';

function score(value: number, locale: AnswerLocale): string {
  const text = value.toFixed(1);
  return locale === 'es' ? text.replace('.', ',') : text;
}

function copyLine(book: RecommendedBook, locale: AnswerLocale): string[] {
  return book.copies.map((copy) => {
    if (copy.status === 'AVAILABLE') {
      return locale === 'es'
        ? `Ejemplar en ${copy.branchName}: libre ahora.`
        : `Copy at ${copy.branchName}: available now.`;
    }

    if (copy.status === 'ON_LOAN') {
      const when = copy.dueAt ?? (locale === 'es' ? 'sin fecha' : 'no date');
      return locale === 'es'
        ? `Ejemplar en ${copy.branchName}: prestado. Devolucion prevista el ${when}.`
        : `Copy at ${copy.branchName}: on loan. Expected return on ${when}.`;
    }

    if (copy.status === 'IN_TRANSFER') {
      return locale === 'es'
        ? `Ejemplar en ${copy.branchName}: en traslado.`
        : `Copy at ${copy.branchName}: in transfer.`;
    }

    return locale === 'es'
      ? `Ejemplar en ${copy.branchName}: no disponible.`
      : `Copy at ${copy.branchName}: unavailable.`;
  });
}

export function renderRecommendations(
  books: RecommendedBook[],
  genre: BookGenre,
  locale: AnswerLocale,
  availableOnly: boolean,
): string {
  const label = GENRE_LABEL[genre];
  if (books.length === 0) {
    if (availableOnly) {
      return locale === 'es'
        ? `No hay libros de ${label} con un ejemplar libre ahora.`
        : `There are no ${label} books with a copy free right now.`;
    }

    return locale === 'es'
      ? `No hay libros de ${label} en el catalogo.`
      : `There are no ${label} books in the catalog.`;
  }

  return books
    .map((book, index) => {
      const lead = index === 0;
      const header =
        book.ratingCount > 0
          ? locale === 'es'
            ? `${lead ? `En ${label}, la mas valorada por los socios es` : 'Otra opcion es'} "${book.title}" (${score(book.ratingAvg, locale)} sobre 5, ${book.ratingCount} resenas).`
            : `${lead ? `In ${label}, the top member-rated pick is` : 'Another option is'} "${book.title}" (${score(book.ratingAvg, locale)} out of 5, ${book.ratingCount} reviews).`
          : locale === 'es'
            ? `${lead ? `En ${label},` : 'Otra opcion:'} "${book.title}" todavia no tiene resenas.`
            : `${lead ? `In ${label},` : 'Another option:'} "${book.title}" has no reviews yet.`;
      const quote =
        book.quote === null
          ? null
          : locale === 'es'
            ? `Una resena dice: "${book.quote}".`
            : `One review says: "${book.quote}".`;
      return [header, quote, ...copyLine(book, locale)]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');
}

export function renderModelUnavailable(locale: AnswerLocale): string {
  return locale === 'es'
    ? 'El modelo no está disponible.'
    : 'The model is not available.';
}

export function renderGenrePrompt(locale: AnswerLocale): string {
  const labels = Object.values(GENRE_LABEL).join(', ');
  return locale === 'es'
    ? `Puedo recomendar estos estilos: ${labels}. Dime uno.`
    : `I can recommend these genres: ${labels}. Tell me one.`;
}
