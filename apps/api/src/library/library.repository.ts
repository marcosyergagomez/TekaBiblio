import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RowDataPacket } from 'mysql2/promise';
import {
  assertMemoryStoreIsTestOnly,
  SqlStoreService,
} from '../database/sql-store.service';
import { escapeLike } from '../common/where-builder';
import { BookGenre } from './book-genre';
import { LibraryBook, LibraryCopy, LibraryReview } from './library.types';

type BookRow = RowDataPacket & LibraryBook;
type CopyRow = RowDataPacket & {
  id: string;
  materialId: string;
  branchId: string;
  branchName: string;
  status: string;
  dueAt: Date | string | null;
};
type ReviewRow = RowDataPacket & {
  id: string;
  materialId: string;
  memberId: string;
  rating: number;
  body: string;
  createdAt: Date | string;
};
type AvgRow = RowDataPacket & { globalAverage: number | null };
type CountRow = RowDataPacket & { total: number };

export type ReviewPool = {
  books: LibraryBook[];
  copies: LibraryCopy[];
  reviews: LibraryReview[];
  globalAverage: number;
};

function asDate(value: Date | string | null): string | null {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(value);
  }

  return String(value).slice(0, 10);
}

function asTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return String(value);
}

@Injectable()
export class LibraryRepository {
  private readonly books = new Map<string, LibraryBook>();
  private readonly copies: LibraryCopy[] = [];
  private readonly reviews: LibraryReview[] = [];
  private readonly borrowed = new Set<string>();

  constructor(@Optional() private readonly sqlStore?: SqlStoreService) {
    assertMemoryStoreIsTestOnly(this.sqlStore, 'LibraryRepository');
  }

  addBook(book: LibraryBook): void {
    this.assertMemory();
    this.books.set(book.id, book);
  }

  addCopy(copy: LibraryCopy): void {
    this.assertMemory();
    this.copies.push(copy);
  }

  addReview(review: LibraryReview): void {
    this.assertMemory();
    this.reviews.push(review);
  }

  recordBorrow(memberId: string, materialId: string): void {
    this.assertMemory();
    this.borrowed.add(`${memberId}|${materialId}`);
  }

  async getBook(materialId: string): Promise<LibraryBook | null> {
    if (!this.isSqlEnabled()) {
      return this.books.get(materialId) ?? null;
    }

    const rows = await this.sqlStore!.query<BookRow>(
      `SELECT id, title, genre, material_type AS materialType
       FROM materials
       WHERE id = ?
       LIMIT 1`,
      [materialId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      title: row.title,
      genre: row.genre ?? null,
      materialType: row.materialType,
    };
  }

  async hasBorrowed(memberId: string, materialId: string): Promise<boolean> {
    if (!this.isSqlEnabled()) {
      return this.borrowed.has(`${memberId}|${materialId}`);
    }

    const rows = await this.sqlStore!.query<CountRow>(
      `SELECT COUNT(*) AS total
       FROM loans l
       INNER JOIN copies c ON c.id = l.copy_id
       WHERE l.member_id = ?
         AND c.material_id = ?
         AND l.status IN ('ACTIVE', 'RETURNED', 'LOST')`,
      [memberId, materialId],
    );
    return Number(rows[0]?.total ?? 0) > 0;
  }

  async listReviews(materialId: string): Promise<LibraryReview[]> {
    if (!this.isSqlEnabled()) {
      return this.reviews
        .filter((review) => review.materialId === materialId)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    }

    const rows = await this.sqlStore!.query<ReviewRow>(
      `SELECT id, material_id AS materialId, member_id AS memberId, rating, body,
              created_at AS createdAt
       FROM material_reviews
       WHERE material_id = ?
       ORDER BY created_at DESC`,
      [materialId],
    );
    return rows.map((row) => this.mapReview(row));
  }

  async upsertReview(input: {
    materialId: string;
    memberId: string;
    rating: number;
    body: string;
  }): Promise<LibraryReview> {
    if (!this.isSqlEnabled()) {
      const existing = this.reviews.find(
        (review) =>
          review.materialId === input.materialId &&
          review.memberId === input.memberId,
      );
      if (existing) {
        existing.rating = input.rating;
        existing.body = input.body;
        existing.createdAt = new Date().toISOString();
        return existing;
      }

      const created: LibraryReview = {
        id: randomUUID(),
        materialId: input.materialId,
        memberId: input.memberId,
        rating: input.rating,
        body: input.body,
        createdAt: new Date().toISOString(),
      };
      this.reviews.push(created);
      return created;
    }

    await this.sqlStore!.execute(
      `INSERT INTO material_reviews (id, material_id, member_id, rating, body)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), body = VALUES(body)`,
      [
        randomUUID(),
        input.materialId,
        input.memberId,
        input.rating,
        input.body,
      ],
    );
    const rows = await this.listReviews(input.materialId);
    const saved = rows.find((review) => review.memberId === input.memberId);
    if (!saved) {
      throw new NotFoundException('Review was not stored');
    }

    return saved;
  }

  async deleteReview(materialId: string, memberId: string): Promise<boolean> {
    if (!this.isSqlEnabled()) {
      const before = this.reviews.length;
      const next = this.reviews.filter(
        (review) =>
          !(review.materialId === materialId && review.memberId === memberId),
      );
      this.reviews.splice(0, this.reviews.length, ...next);
      return next.length !== before;
    }

    const result = await this.sqlStore!.execute(
      `DELETE FROM material_reviews WHERE material_id = ? AND member_id = ?`,
      [materialId, memberId],
    );
    return result.affectedRows > 0;
  }

  async poolForGenre(genre: BookGenre): Promise<ReviewPool> {
    if (!this.isSqlEnabled()) {
      const books = [...this.books.values()].filter(
        (book) => book.genre === genre && book.materialType === 'LIBRO',
      );
      const ids = new Set(books.map((book) => book.id));
      return {
        books,
        copies: this.copies.filter((copy) => ids.has(copy.materialId)),
        reviews: this.reviews.filter((review) => ids.has(review.materialId)),
        globalAverage: this.memoryGlobalAverage(),
      };
    }

    const books = await this.sqlStore!.query<BookRow>(
      `SELECT id, title, genre, material_type AS materialType
       FROM materials
       WHERE material_type = 'LIBRO' AND genre = ?`,
      [genre],
    );
    return this.finishPool(books);
  }

  async poolForTitle(title: string): Promise<ReviewPool> {
    const needle = title.trim().toLowerCase();
    if (!this.isSqlEnabled()) {
      const books = [...this.books.values()].filter(
        (book) =>
          book.materialType === 'LIBRO' &&
          book.title.toLowerCase().includes(needle),
      );
      return this.memoryPool(books.slice(0, 8));
    }

    const books = await this.sqlStore!.query<BookRow>(
      `SELECT id, title, genre, material_type AS materialType
       FROM materials
       WHERE material_type = 'LIBRO' AND title LIKE ? ESCAPE '\\\\'
       ORDER BY title ASC
       LIMIT 8`,
      [`%${escapeLike(title.trim())}%`],
    );
    return this.finishPool(books);
  }

  private memoryPool(books: LibraryBook[]): ReviewPool {
    const ids = new Set(books.map((book) => book.id));
    return {
      books,
      copies: this.copies.filter((copy) => ids.has(copy.materialId)),
      reviews: this.reviews.filter((review) => ids.has(review.materialId)),
      globalAverage: this.memoryGlobalAverage(),
    };
  }

  private async finishPool(books: BookRow[]): Promise<ReviewPool> {
    const averages = await this.sqlStore!.query<AvgRow>(
      `SELECT AVG(book_avg) AS globalAverage
       FROM (
         SELECT AVG(rating) AS book_avg
         FROM material_reviews
         GROUP BY material_id
       ) scored`,
    );
    if (books.length === 0) {
      return {
        books: [],
        copies: [],
        reviews: [],
        globalAverage: Number(averages[0]?.globalAverage ?? 0),
      };
    }

    const ids = books.map((book) => book.id);
    const marks = ids.map(() => '?').join(', ');
    const copies = await this.sqlStore!.query<CopyRow>(
      `SELECT c.id, c.material_id AS materialId, c.branch_id AS branchId, b.name AS branchName,
              c.status, l.due_at AS dueAt
       FROM copies c
       INNER JOIN branches b ON b.id = c.branch_id
       LEFT JOIN loans l ON l.copy_id = c.id AND l.status = 'ACTIVE'
       WHERE c.material_id IN (${marks})`,
      ids,
    );
    const reviews = await this.sqlStore!.query<ReviewRow>(
      `SELECT id, material_id AS materialId, member_id AS memberId, rating, body,
              created_at AS createdAt
       FROM material_reviews
       WHERE material_id IN (${marks})`,
      ids,
    );

    return {
      books: books.map((book) => ({
        id: book.id,
        title: book.title,
        genre: book.genre as BookGenre,
        materialType: book.materialType,
      })),
      copies: copies.map((copy) => ({
        id: copy.id,
        materialId: copy.materialId,
        branchId: copy.branchId,
        branchName: copy.branchName,
        status: copy.status,
        dueAt: asDate(copy.dueAt),
      })),
      reviews: reviews.map((review) => this.mapReview(review)),
      globalAverage: Number(averages[0]?.globalAverage ?? 0),
    };
  }

  private mapReview(row: ReviewRow): LibraryReview {
    return {
      id: row.id,
      materialId: row.materialId,
      memberId: row.memberId,
      rating: Number(row.rating),
      body: row.body,
      createdAt: asTimestamp(row.createdAt),
    };
  }

  private memoryGlobalAverage(): number {
    const byBook = new Map<string, number[]>();
    for (const review of this.reviews) {
      const bucket = byBook.get(review.materialId) ?? [];
      bucket.push(review.rating);
      byBook.set(review.materialId, bucket);
    }

    const means = [...byBook.values()].map(
      (ratings) =>
        ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length,
    );
    if (means.length === 0) {
      return 0;
    }

    return means.reduce((sum, mean) => sum + mean, 0) / means.length;
  }

  private assertMemory(): void {
    if (this.isSqlEnabled()) {
      throw new BadRequestException(
        'In-memory library fixtures are only for unit tests',
      );
    }
  }

  private isSqlEnabled(): boolean {
    return this.sqlStore?.isEnabled() ?? false;
  }
}
