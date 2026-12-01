import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Pager } from '../../components/Pager';
import { QueryView } from '../../components/QueryView';
import { useQuery } from '../../hooks/useQuery';
import { PAGE_SIZE } from '../../lib/constants';
import { formatDate, formatMoney, sumMoney } from '../../lib/format';
import { loanStatusLabel, materialTypeLabel } from '../../lib/labels';
import { getPage } from '../../lib/paging';
import type { Loan } from '../../lib/types';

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
          {items.map((loan, index) => (
            <article
              key={loan.id}
              className="item-card row-in"
              style={{ animationDelay: `${index * 45}ms` }}
              data-testid={`loan-card-${loan.id}`}
            >
              <div className="item-card-main">
                <h3>{loan.id}</h3>
                <div className="item-card-meta">
                  <span>{materialTypeLabel(t, loan.materialType)}</span>
                  <span>
                    {t('loans.table.dueDate')}: {formatDate(loan.dueDate) ?? t('common.notAvailable')}
                  </span>
                  <span>
                    {formatMoney(sumMoney([loan.finalPrice, loan.shipmentFee, loan.lateFee]))}{' '}
                    {t('common.currency')}
                  </span>
                </div>
              </div>
              <span className={`status-pill ${loan.status}`}>{loanStatusLabel(t, loan.status)}</span>
            </article>
          ))}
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
