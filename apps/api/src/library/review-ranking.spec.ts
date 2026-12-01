import { rankBooks } from './review-ranking';

describe('review ranking', () => {
  it('keeps a well supported 4.4 above a single 5 when the catalog average is 3.5', () => {
    const ranked = rankBooks(
      [
        {
          id: 'one',
          title: 'Uno',
          ratingAvg: 5,
          ratingCount: 1,
          reviewBodies: ['unico'],
        },
        {
          id: 'many',
          title: 'Muchos',
          ratingAvg: 4.4,
          ratingCount: 20,
          reviewBodies: ['respaldado'],
        },
      ],
      'lectura',
      3.5,
    );

    expect(ranked[0]?.id).toBe('many');
  });

  it('uses review words as a small bonus that cannot jump a large rating gap', () => {
    const ranked = rankBooks(
      [
        {
          id: 'high',
          title: 'Alto',
          ratingAvg: 5,
          ratingCount: 10,
          reviewBodies: ['otra cosa'],
        },
        {
          id: 'match',
          title: 'Cita',
          ratingAvg: 2,
          ratingCount: 10,
          reviewBodies: ['miedo lento de verdad'],
        },
      ],
      'miedo lento',
      3,
    );

    expect(ranked[0]?.id).toBe('high');
    expect(ranked.find((item) => item.id === 'match')?.bonus).toBeGreaterThan(
      0,
    );
  });
});
