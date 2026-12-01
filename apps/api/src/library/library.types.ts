import { BookGenre } from './book-genre';

export type LibraryBook = {
  id: string;
  title: string;
  genre: BookGenre | null;
  materialType: string;
};

export type LibraryCopy = {
  id: string;
  materialId: string;
  branchId: string;
  branchName: string;
  status: string;
  dueAt: string | null;
};

export type LibraryReview = {
  id: string;
  materialId: string;
  memberId: string;
  rating: number;
  body: string;
  createdAt: string;
};

export type RecommendedBook = {
  materialId: string;
  title: string;
  genre: BookGenre;
  ratingAvg: number;
  ratingCount: number;
  bayesian: number;
  quote: string | null;
  copies: Array<{
    copyId: string;
    branchId: string;
    branchName: string;
    status: string;
    dueAt: string | null;
  }>;
};

export type AssistantReply = {
  conversationId: string;
  answer: string;
  citations: Array<{ materialId: string; title: string }>;
  tools: Array<{ name: string; ok: boolean }>;
  trace: {
    promptVersion: string;
    grounding: string;
    genre: BookGenre | null;
    source: 'classifier' | 'model' | 'none' | 'ollama' | 'unavailable';
  };
};
