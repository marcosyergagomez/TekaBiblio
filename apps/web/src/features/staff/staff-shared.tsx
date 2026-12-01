import type { ReactNode } from 'react';
import { readApiError } from '../../lib/api-error';

export type Notice = {
  tone: 'success' | 'error';
  title: string;
  detail?: string;
};

export type RunTask = (label: string, task: () => Promise<unknown>) => Promise<unknown>;

export function failureMessage(error: unknown, fallback: string): string {
  const apiMessage = readApiError(error);
  if (apiMessage) {
    return apiMessage;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}
