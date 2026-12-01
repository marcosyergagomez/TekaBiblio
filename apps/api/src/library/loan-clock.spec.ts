import { loanClock } from './loan-clock';

describe('loan clock', () => {
  const now = new Date('2026-12-01T12:00:00.000Z');

  it('counts whole days until the due date', () => {
    expect(loanClock(new Date('2026-12-07T12:00:00.000Z'), now)).toEqual({
      daysRemaining: 6,
      overdueDays: 0,
    });
  });

  it('counts overdue days after the due date', () => {
    expect(loanClock(new Date('2026-11-28T12:00:00.000Z'), now)).toEqual({
      daysRemaining: 0,
      overdueDays: 3,
    });
  });
});
