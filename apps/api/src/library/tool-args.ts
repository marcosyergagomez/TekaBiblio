import { BookGenre, isBookGenre } from './book-genre';

const BRANCHES: Record<string, string> = {
  norte: 'branch_norte',
  sur: 'branch_sur',
  este: 'branch_este',
  oeste: 'branch_oeste',
  centro: 'branch_centro',
  branch_norte: 'branch_norte',
  branch_sur: 'branch_sur',
  branch_este: 'branch_este',
  branch_oeste: 'branch_oeste',
  branch_centro: 'branch_centro',
};

export function normalizeGenre(value: string): BookGenre | null {
  const token = value.trim().toUpperCase().replace(/\s+/g, '_');
  return isBookGenre(token) ? token : null;
}

export function normalizeBranch(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  return BRANCHES[value.trim().toLowerCase()];
}
