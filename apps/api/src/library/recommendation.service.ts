import { Injectable } from '@nestjs/common';
import { BookGenre } from './book-genre';
import { LibraryRepository } from './library.repository';
import { LibraryCopy, LibraryReview, RecommendedBook } from './library.types';
import { rankBooks } from './review-ranking';

const STATUS_ORDER: Record<string, number> = {
  AVAILABLE: 0,
  ON_LOAN: 1,
  IN_TRANSFER: 2,
  LOST: 3,
  DAMAGED: 4,
};

function pickQuote(reviews: LibraryReview[]): string | null {
  if (reviews.length === 0) {
    return null;
  }

  const sorted = [...reviews].sort((left, right) => {
    if (left.rating !== right.rating) {
      return right.rating - left.rating;
    }

    return right.createdAt.localeCompare(left.createdAt);
  });
  return sorted[0]?.body ?? null;
}

function sortCopies(copies: LibraryCopy[]): LibraryCopy[] {
  return [...copies].sort((left, right) => {
    const byStatus =
      (STATUS_ORDER[left.status] ?? 9) - (STATUS_ORDER[right.status] ?? 9);
    if (byStatus !== 0) {
      return byStatus;
    }

    return (left.dueAt ?? '').localeCompare(right.dueAt ?? '');
  });
}

@Injectable()
export class RecommendationService {
  constructor(private readonly library: LibraryRepository) {}

  async recommend(input: {
    genre: BookGenre;
    query: string;
    branchId?: string;
    availableOnly?: boolean;
    limit?: number;
  }): Promise<RecommendedBook[]> {
    const pool = await this.library.poolForGenre(input.genre);
    const limit = Math.min(5, Math.max(1, input.limit ?? 3));
    const grouped = pool.books.map((book) => {
      const reviews = pool.reviews.filter(
        (review) => review.materialId === book.id,
      );
      const copies = pool.copies.filter((copy) => copy.materialId === book.id);
      const ratingCount = reviews.length;
      const ratingAvg =
        ratingCount === 0
          ? 0
          : reviews.reduce((sum, review) => sum + review.rating, 0) /
            ratingCount;
      return { book, reviews, copies, ratingAvg, ratingCount };
    });

    const ranked = rankBooks(
      grouped.map((item) => ({
        id: item.book.id,
        title: item.book.title,
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        reviewBodies: item.reviews.map((review) => review.body),
      })),
      input.query,
      pool.globalAverage,
    );
    const byId = new Map(grouped.map((item) => [item.book.id, item]));

    const selected = ranked
      .map((item) => byId.get(item.id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) =>
        this.matchesAvailability(
          item.copies,
          input.branchId,
          input.availableOnly,
        ),
      )
      .slice(0, limit);

    return selected.map((item) => {
      const rankedItem = ranked.find((entry) => entry.id === item.book.id);
      return {
        materialId: item.book.id,
        title: item.book.title,
        genre: input.genre,
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        bayesian: rankedItem?.bayesian ?? 0,
        quote: pickQuote(item.reviews),
        copies: sortCopies(item.copies).map((copy) => ({
          copyId: copy.id,
          branchId: copy.branchId,
          branchName: copy.branchName,
          status: copy.status,
          dueAt: copy.dueAt,
        })),
      };
    });
  }

  async findByTitle(title: string): Promise<RecommendedBook[]> {
    const pool = await this.library.poolForTitle(title);
    return pool.books.slice(0, 5).map((book) => {
      const reviews = pool.reviews.filter(
        (review) => review.materialId === book.id,
      );
      const copies = pool.copies.filter((copy) => copy.materialId === book.id);
      const ratingCount = reviews.length;
      const ratingAvg =
        ratingCount === 0
          ? 0
          : reviews.reduce((sum, review) => sum + review.rating, 0) /
            ratingCount;
      return {
        materialId: book.id,
        title: book.title,
        genre: book.genre ?? BookGenre.DRAMA,
        ratingAvg,
        ratingCount,
        bayesian: 0,
        quote: pickQuote(reviews),
        copies: sortCopies(copies).map((copy) => ({
          copyId: copy.id,
          branchId: copy.branchId,
          branchName: copy.branchName,
          status: copy.status,
          dueAt: copy.dueAt,
        })),
      };
    });
  }

  private matchesAvailability(
    copies: LibraryCopy[],
    branchId: string | undefined,
    availableOnly: boolean | undefined,
  ): boolean {
    const scoped = branchId
      ? copies.filter((copy) => copy.branchId === branchId)
      : copies;
    if (scoped.length === 0) {
      return false;
    }

    if (availableOnly) {
      return scoped.some((copy) => copy.status === 'AVAILABLE');
    }

    return true;
  }
}
