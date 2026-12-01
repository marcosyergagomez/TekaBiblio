import { BookGenre } from '../library/book-genre';
import { MaterialType } from '../loans/loan-policies';

export enum CopyStatus {
  AVAILABLE = 'AVAILABLE',
  ON_LOAN = 'ON_LOAN',
  IN_TRANSFER = 'IN_TRANSFER',
  LOST = 'LOST',
  DAMAGED = 'DAMAGED',
}

export type MaterialRecord = {
  id: string;
  title: string;
  genre?: BookGenre | null;
  materialType: MaterialType;
  releaseDate: string;
  homeBranchId: string;
  basePrice: number;
  totalCopies?: number;
  availableCopies?: number;
  ratingAvg?: number | null;
  ratingCount?: number;
};

export type CopyRecord = {
  id: string;
  materialId: string;
  branchId: string;
  status: CopyStatus;
};
