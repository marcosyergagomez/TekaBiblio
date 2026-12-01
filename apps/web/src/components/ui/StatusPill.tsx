import type { ReactNode } from 'react';

export type StatusPillProps = {
  status: string;
  children: ReactNode;
  className?: string;
};

export function StatusPill({ status, children, className }: StatusPillProps) {
  const classes = ['status-pill', status, className].filter(Boolean).join(' ');
  return <span className={classes}>{children}</span>;
}
