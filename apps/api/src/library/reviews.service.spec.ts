import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../auth/user-role.enum';
import { BookGenre } from './book-genre';
import { LibraryRepository } from './library.repository';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  const actor = { role: UserRole.SOCIO, memberId: 'm1' };

  function setup() {
    const library = new LibraryRepository();
    library.addBook({
      id: 'b1',
      title: 'Faro rojo',
      genre: BookGenre.TERROR,
      materialType: 'LIBRO',
    });
    return new ReviewsService(library);
  }

  it('rejects a review from a member who never borrowed the book', async () => {
    const service = setup();
    await expect(
      service.upsert(actor, 'b1', {
        rating: 5,
        body: 'una resena larga de quien no lo tuvo',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('replaces the same member review and deletes it', async () => {
    const library = new LibraryRepository();
    library.addBook({
      id: 'b1',
      title: 'Faro rojo',
      genre: BookGenre.TERROR,
      materialType: 'LIBRO',
    });
    library.recordBorrow('m1', 'b1');
    const service = new ReviewsService(library);
    await service.upsert(actor, 'b1', {
      rating: 4,
      body: 'primera resena con texto suficiente',
    });
    await service.upsert(actor, 'b1', {
      rating: 5,
      body: 'segunda resena con texto suficiente',
    });

    const listed = await service.list('b1');
    expect(listed.ratingCount).toBe(1);
    expect(listed.items[0]?.body).toBe('segunda resena con texto suficiente');

    await service.remove(actor, 'b1');
    expect((await service.list('b1')).ratingCount).toBe(0);
  });
});
