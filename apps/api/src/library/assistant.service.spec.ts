import { BookGenre } from './book-genre';
import { AssistantService } from './assistant.service';
import { HttpGenreModel } from './http-genre-model';
import { LibraryRepository } from './library.repository';
import { RecommendationService } from './recommendation.service';

describe('AssistantService', () => {
  function build() {
    const library = new LibraryRepository();
    library.addBook({
      id: 'terror-free',
      title: 'Faro rojo',
      genre: BookGenre.TERROR,
      materialType: 'LIBRO',
    });
    library.addBook({
      id: 'terror-loan',
      title: 'Casa oscura',
      genre: BookGenre.TERROR,
      materialType: 'LIBRO',
    });
    library.addBook({
      id: 'romance',
      title: 'Jardin eterno',
      genre: BookGenre.ROMANTICO,
      materialType: 'LIBRO',
    });
    library.addCopy({
      id: 'c1',
      materialId: 'terror-free',
      branchId: 'branch_norte',
      branchName: 'Norte',
      status: 'AVAILABLE',
      dueAt: null,
    });
    library.addCopy({
      id: 'c2',
      materialId: 'terror-free',
      branchId: 'branch_sur',
      branchName: 'Sur',
      status: 'ON_LOAN',
      dueAt: '2026-12-12',
    });
    library.addCopy({
      id: 'c3',
      materialId: 'terror-loan',
      branchId: 'branch_oeste',
      branchName: 'Oeste',
      status: 'ON_LOAN',
      dueAt: '2026-12-20',
    });
    library.addCopy({
      id: 'c4',
      materialId: 'romance',
      branchId: 'branch_este',
      branchName: 'Este',
      status: 'AVAILABLE',
      dueAt: null,
    });
    library.addReview({
      id: 'r1',
      materialId: 'terror-free',
      memberId: 'm1',
      rating: 5,
      body: 'miedo lento, no gore, muy recomendable para una noche',
      createdAt: '2026-11-01T00:00:00.000Z',
    });
    const model = {
      pickGenre: jest.fn(
        (): Promise<BookGenre | null> => Promise.resolve(null),
      ),
    };
    const service = new AssistantService(
      new RecommendationService(library),
      model as unknown as HttpGenreModel,
    );
    return { service, model };
  }

  it('recommends terror from the catalog and prints the real return date', async () => {
    const { service, model } = build();
    const reply = await service.chat({ message: 'recomiendame algo de miedo' });

    expect(model.pickGenre).not.toHaveBeenCalled();
    expect(reply.answer).toContain('Faro rojo');
    expect(reply.answer).toContain('2026-12-12');
    expect(reply.answer).toContain('miedo lento, no gore');
    expect(reply.answer).not.toContain('Jardin eterno');
    expect(reply.answer).not.toContain('99');
    expect(reply.trace.genre).toBe(BookGenre.TERROR);
    expect(reply.trace.grounding).toBe('ok');
  });

  it('keeps loaned-only books out when the user wants a copy today', async () => {
    const { service } = build();
    const reply = await service.chat({ message: 'terror para llevarme hoy' });

    expect(reply.answer).toContain('Faro rojo');
    expect(reply.answer).not.toContain('Casa oscura');
  });

  it('says the model is unavailable when the Python assistant does not respond', async () => {
    const { service } = build();
    const previous = process.env.ASSISTANT_URL;
    process.env.ASSISTANT_URL = 'http://127.0.0.1:9';

    try {
      const reply = await service.chat(
        { message: 'recomiendame algo de miedo' },
        'Bearer socio',
      );

      expect(reply.answer).toContain('El modelo no está disponible');
      expect(reply.answer).not.toContain('Faro rojo');
      expect(reply.citations).toEqual([]);
      expect(reply.trace.source).toBe('unavailable');
      expect(reply.trace.source).not.toBe('classifier');
      expect(reply.trace.source).not.toBe('ollama');
    } finally {
      if (previous === undefined) {
        delete process.env.ASSISTANT_URL;
      } else {
        process.env.ASSISTANT_URL = previous;
      }
    }
  });

  it('uses the model only when the local classifier does not recognize a genre', async () => {
    const { service, model } = build();
    model.pickGenre.mockResolvedValue(BookGenre.ROMANTICO);
    const reply = await service.chat({
      message: 'sorprendeme con algo distinto',
    });

    expect(model.pickGenre).toHaveBeenCalled();
    expect(reply.answer).toContain('Jardin eterno');
    expect(reply.trace.source).toBe('model');
  });
});
