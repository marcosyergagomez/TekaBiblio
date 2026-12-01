import { REVIEW_PRIOR_VOTES } from './book-genre';
import { normalizeSearchText } from './genre-classifier';

const STOP_WORDS = new Set([
  'para',
  'como',
  'quiero',
  'libro',
  'libros',
  'algo',
  'este',
  'esta',
  'unos',
  'unas',
  'del',
  'las',
  'los',
  'una',
  'con',
  'que',
  'por',
  'the',
  'and',
  'for',
  'book',
  'books',
  'hoy',
  'libre',
]);

export function bayesianRating(
  average: number,
  votes: number,
  globalAverage: number,
  prior = REVIEW_PRIOR_VOTES,
): number {
  return (
    (votes / (votes + prior)) * average +
    (prior / (votes + prior)) * globalAverage
  );
}

export function reviewTextBonus(query: string, bodies: string[]): number {
  const tokens = normalizeSearchText(query)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4 && !STOP_WORDS.has(token));
  const haystack = normalizeSearchText(bodies.join(' '));
  const hits = new Set(tokens.filter((token) => haystack.includes(token)));
  return Math.min(0.15, hits.size * 0.05);
}

export type RankInput = {
  id: string;
  title: string;
  ratingAvg: number;
  ratingCount: number;
  reviewBodies: string[];
};

export type Ranked = RankInput & {
  bayesian: number;
  bonus: number;
  score: number;
};

export function rankBooks(
  books: RankInput[],
  query: string,
  globalAverage: number,
): Ranked[] {
  const ranked = books.map((book) => {
    const bayesian =
      book.ratingCount > 0
        ? bayesianRating(book.ratingAvg, book.ratingCount, globalAverage)
        : globalAverage;
    const bonus = reviewTextBonus(query, book.reviewBodies);
    return {
      ...book,
      bayesian,
      bonus,
      score: bayesian + bonus,
    };
  });

  ranked.sort((left, right) => {
    const leftReviewed = left.ratingCount > 0 ? 1 : 0;
    const rightReviewed = right.ratingCount > 0 ? 1 : 0;
    if (leftReviewed !== rightReviewed) {
      return rightReviewed - leftReviewed;
    }

    if (left.score !== right.score) {
      return right.score - left.score;
    }

    return left.title.localeCompare(right.title);
  });

  return ranked;
}
