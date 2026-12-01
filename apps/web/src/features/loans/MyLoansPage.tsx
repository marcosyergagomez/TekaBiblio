import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CoverArt } from '../../components/CoverArt';
import { Pager } from '../../components/Pager';
import { QueryView } from '../../components/QueryView';
import { StatusPill } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { PAGE_SIZE } from '../../lib/constants';
import { formatDate, formatMoney, sumMoney } from '../../lib/format';
import { loanStatusLabel, materialTypeLabel } from '../../lib/labels';
import { getPage } from '../../lib/paging';
import type { Loan } from '../../lib/types';

function isLoanOverdue(loan: Loan, now = Date.now()): boolean {
  return loan.status === 'ACTIVE' && new Date(loan.dueDate).getTime() < now;
}

export function MyLoansPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const query = useQuery(
    (signal) => getPage<Loan>('/loans', { page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const items = query.data?.items ?? [];

  return (
    <section data-testid="loans-page">
      <header className="page-header">
        <div>
          <h2>{t('loans.title')}</h2>
          <p>{t('loans.subtitle')}</p>
        </div>
      </header>
      <QueryView
        status={query.status}
        error={query.error}
        onRetry={query.reload}
        hasData={query.data !== null}
        isEmpty={items.length === 0}
        empty={t('loans.empty')}
        emptyAction={
          <Link className="chip" to="/catalog">
            {t('loans.ctaCatalog')}
          </Link>
        }
      >
        <div className="item-list">
          {items.map((loan, index) => {
            const displayTitle = loan.materialTitle ?? loan.id;
            const overdue = isLoanOverdue(loan);
            return (
              <article
                key={loan.id}
                className={`item-card item-card--with-cover row-in${overdue ? ' item-card--risk' : ''}`}
                style={{ animationDelay: `${index * 45}ms` }}
                data-testid={`loan-card-${loan.id}`}
              >
                <CoverArt
                  title={displayTitle}
                  genre={loan.genre}
                  materialType={loan.materialType}
                  seed={loan.materialId ?? loan.id}
                  size="small"
                />
                <div className="item-card-main">
                  <h3>{displayTitle}</h3>
                  <p className="meta">{t('loans.reference', { id: loan.id })}</p>
                  <div className="item-card-meta">
                    <span>{materialTypeLabel(t, loan.materialType)}</span>
                    <span className={overdue ? 'meta meta--risk' : undefined}>
                      {t('loans.table.dueDate')}:{' '}
                      {formatDate(loan.dueDate) ?? t('common.notAvailable')}
                    </span>
                    <span>
                      {formatMoney(sumMoney([loan.finalPrice, loan.shipmentFee, loan.lateFee]))}{' '}
                      {t('common.currency')}
                    </span>
                  </div>
                </div>
                <StatusPill status={loan.status}>{loanStatusLabel(t, loan.status)}</StatusPill>
              </article>
            );
          })}
        </div>
        <Pager
          page={query.data?.page ?? page}
          pageSize={query.data?.pageSize ?? PAGE_SIZE}
          total={query.data?.total ?? 0}
          onPage={setPage}
        />
      </QueryView>
    </section>
  );
}
