import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '../auth/user-role.enum';
import { LibraryRepository } from './library.repository';
import { LibraryReview } from './library.types';

const MIN_REVIEW_LENGTH = 20;

@Injectable()
export class ReviewsService {
  constructor(private readonly library: LibraryRepository) {}

  async list(materialId: string): Promise<{
    items: LibraryReview[];
    ratingAvg: number | null;
    ratingCount: number;
  }> {
    const items = await this.library.listReviews(materialId);
    if (items.length === 0) {
      return { items, ratingAvg: null, ratingCount: 0 };
    }

    const ratingAvg =
      items.reduce((sum, item) => sum + item.rating, 0) / items.length;
    return { items, ratingAvg, ratingCount: items.length };
  }

  async upsert(
    actor: { role: UserRole; memberId?: string },
    materialId: string,
    input: { rating: number; body: string },
  ): Promise<LibraryReview> {
    if (actor.role !== UserRole.SOCIO || !actor.memberId) {
      throw new ForbiddenException('REVIEW_REQUIRES_MEMBER');
    }

    const book = await this.library.getBook(materialId);
    if (!book) {
      throw new NotFoundException(`Material ${materialId} not found`);
    }

    if (book.materialType !== 'LIBRO') {
      throw new BadRequestException('REVIEWS_ARE_FOR_BOOKS');
    }

    const body = input.body.trim();
    if (body.length < MIN_REVIEW_LENGTH || body.length > 500) {
      throw new BadRequestException('REVIEW_BODY_LENGTH');
    }

    const borrowed = await this.library.hasBorrowed(actor.memberId, materialId);
    if (!borrowed) {
      throw new ForbiddenException('REVIEW_REQUIRES_LOAN');
    }

    return this.library.upsertReview({
      materialId,
      memberId: actor.memberId,
      rating: input.rating,
      body,
    });
  }

  async remove(
    actor: { role: UserRole; memberId?: string },
    materialId: string,
  ): Promise<{ deleted: boolean }> {
    if (actor.role !== UserRole.SOCIO || !actor.memberId) {
      throw new ForbiddenException('REVIEW_REQUIRES_MEMBER');
    }

    const deleted = await this.library.deleteReview(materialId, actor.memberId);
    if (!deleted) {
      throw new NotFoundException('Review not found');
    }

    return { deleted: true };
  }
}
