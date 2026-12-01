const DAY_MS = 86_400_000;

export function loanClock(
  dueAt: Date,
  now: Date,
): { daysRemaining: number; overdueDays: number } {
  const diff = dueAt.getTime() - now.getTime();
  if (diff > 0) {
    return { daysRemaining: Math.ceil(diff / DAY_MS), overdueDays: 0 };
  }
  if (diff === 0) {
    return { daysRemaining: 0, overdueDays: 0 };
  }
  return { daysRemaining: 0, overdueDays: Math.ceil(Math.abs(diff) / DAY_MS) };
}
