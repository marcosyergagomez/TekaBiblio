import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

type QueryStatus = 'loading' | 'error' | 'ready';

type QueryViewProps = {
  status: QueryStatus;
  error: string | null;
  onRetry: () => void;
  hasData: boolean;
  isEmpty: boolean;
  empty: string;
  emptyAction?: ReactNode;
  children: ReactNode;
};

function SkeletonBlock() {
  return (
    <div className="skeleton-stack" aria-hidden="true">
      <span className="skeleton title" />
      <span className="skeleton line" />
      <span className="skeleton line short" />
      <span className="skeleton block" />
      <span className="skeleton block" />
    </div>
  );
}

export function QueryView({
  status,
  error,
  onRetry,
  hasData,
  isEmpty,
  empty,
  emptyAction,
  children,
}: QueryViewProps) {
  const { t } = useTranslation();
  const alert = (
    <div className="alert error" role="alert">
      <p>{error ?? t('common.errorGeneric')}</p>
      <button type="button" onClick={onRetry}>
        {t('common.retry')}
      </button>
    </div>
  );

  if (!hasData && status === 'loading') {
    return (
      <div aria-live="polite" aria-busy="true">
        <span className="visually-hidden">{t('common.loading')}</span>
        <SkeletonBlock />
      </div>
    );
  }

  if (!hasData && status === 'error') {
    return alert;
  }

  return (
    <>
      {status === 'error' ? alert : null}
      {status === 'loading' ? (
        <div aria-live="polite" aria-busy="true" className="meta">
          {t('common.loading')}
        </div>
      ) : null}
      {isEmpty && status === 'ready' ? (
        <div className="empty-state">
          <strong>{t('common.emptyTitle')}</strong>
          <p>{empty}</p>
          {emptyAction}
        </div>
      ) : (
        children
      )}
    </>
  );
}
