import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CoverArt } from '../../components/CoverArt';
import { Pager } from '../../components/Pager';
import { QueryView } from '../../components/QueryView';
import { StatusPill } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { PAGE_SIZE } from '../../lib/constants';
import { formatDate } from '../../lib/format';
import { branchLabel, reservationStatusLabel } from '../../lib/labels';
import { getPage } from '../../lib/paging';
import type { Reservation } from '../../lib/types';

export function MyReservationsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const query = useQuery(
    (signal) => getPage<Reservation>('/reservations', { page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const items = query.data?.items ?? [];

  return (
    <section data-testid="reservations-page">
      <header className="page-header">
        <div>
          <h2>{t('reservations.title')}</h2>
          <p>{t('reservations.subtitle')}</p>
        </div>
      </header>
      <QueryView
        status={query.status}
        error={query.error}
        onRetry={query.reload}
        hasData={query.data !== null}
        isEmpty={items.length === 0}
        empty={t('reservations.empty')}
        emptyAction={
          <Link className="chip" to="/catalog">
            {t('reservations.ctaCatalog')}
          </Link>
        }
      >
        <div className="item-list">
          {items.map((reservation, index) => {
            const displayTitle = reservation.materialTitle ?? reservation.materialId;
            return (
              <article
                key={reservation.id}
                className="item-card item-card--with-cover row-in"
                style={{ animationDelay: `${index * 45}ms` }}
                data-testid={`reservation-card-${reservation.id}`}
              >
                <CoverArt
                  title={displayTitle}
                  genre={reservation.genre}
                  materialType={reservation.materialType}
                  seed={reservation.materialId}
                  size="small"
                />
                <div className="item-card-main">
                  <h3 data-testid={`reservation-material-${reservation.materialId}`}>
                    {displayTitle}
                  </h3>
                  <div className="item-card-meta">
                    <span>
                      {t('reservations.table.pickupBranch')}:{' '}
                      {branchLabel(t, reservation.pickupBranchId)}
                    </span>
                    <span>
                      {t('reservations.table.queue')}: {reservation.queuePosition}
                    </span>
                    <span>
                      {t('reservations.table.expiresAt')}:{' '}
                      {formatDate(reservation.expiresAt, true) ?? t('common.notAvailable')}
                    </span>
                  </div>
                </div>
                <StatusPill status={reservation.status}>
                  {reservationStatusLabel(t, reservation.status)}
                </StatusPill>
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
