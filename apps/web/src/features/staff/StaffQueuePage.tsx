import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pager } from '../../components/Pager';
import { QueryView } from '../../components/QueryView';
import { StatusPill } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { api } from '../../lib/api';
import { readApiError } from '../../lib/api-error';
import { PAGE_SIZE } from '../../lib/constants';
import { branchLabel, reservationStatusLabel } from '../../lib/labels';
import { getPage } from '../../lib/paging';
import type { Reservation, Shipment } from '../../lib/types';

const SHIPMENT_STATUSES = [
  'PREPARING',
  'IN_TRANSIT',
  'ARRIVED',
  'READY_FOR_PICKUP',
  'DELIVERED',
  'CANCELLED',
] as const;

export function StaffQueuePage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const reservations = useQuery(
    (signal) => getPage<Reservation>('/reservations', { page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const shipments = useQuery(
    (signal) => getPage<Shipment>('/shipments', { page: 1, pageSize: 50 }, signal),
    [],
  );
  const reservationItems = reservations.data?.items ?? [];
  const shipmentItems = shipments.data?.items ?? [];
  const queuedCount = reservationItems.filter((item) => item.status === 'QUEUED').length;
  const readyCount = reservationItems.filter((item) => item.status === 'READY_FOR_PICKUP').length;
  const shipmentActive = shipmentItems.filter(
    (item) => item.status !== 'DELIVERED' && item.status !== 'CANCELLED',
  ).length;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      reservations.reload();
      shipments.reload();
      setNotice({ tone: 'success', text: t('queue.updated') });
    } catch (error) {
      setNotice({
        tone: 'error',
        text: readApiError(error) ?? t('queue.failed'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="stack" data-testid="queue-page">
      <header className="page-header">
        <div>
          <h2>{t('queue.title')}</h2>
          <p>{t('queue.description')}</p>
        </div>
      </header>
      {notice ? (
        <p
          className={`alert ${notice.tone === 'error' ? 'error' : 'status'}`}
          role={notice.tone === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      ) : null}
      <div className="staff-board" data-testid="queue-board">
        <div className="staff-board-tile">
          <strong>{t('queue.queuedCount')}</strong>
          <p>{queuedCount}</p>
        </div>
        <div className="staff-board-tile staff-board-tile--accent">
          <strong>{t('queue.readyCount')}</strong>
          <p>{readyCount}</p>
        </div>
        <div className="staff-board-tile">
          <strong>{t('queue.shipmentsActive')}</strong>
          <p>{shipmentActive}</p>
        </div>
      </div>
      <div className="card">
        <h3>{t('queue.reservations')}</h3>
        <QueryView
          status={reservations.status}
          error={reservations.error}
          onRetry={reservations.reload}
          hasData={reservations.data !== null}
          isEmpty={reservationItems.length === 0}
          empty={t('queue.emptyReservations')}
        >
          <div className="item-list">
            {reservationItems.map((reservation) => (
              <div key={reservation.id} className="queue-row">
                <div className="queue-row-main">
                  <strong>{reservation.materialTitle ?? reservation.materialId}</strong>
                  <span className="meta">
                    {branchLabel(t, reservation.pickupBranchId)} ·{' '}
                    {t('reservations.table.queue')} {reservation.queuePosition}
                  </span>
                </div>
                <StatusPill status={reservation.status}>
                  {reservationStatusLabel(t, reservation.status)}
                </StatusPill>
                {reservation.status === 'QUEUED' ? (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        api.post(`/reservations/${reservation.id}/mark-ready`).then(() => undefined),
                      )
                    }
                  >
                    {t('queue.markReady')}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <Pager
            page={reservations.data?.page ?? page}
            pageSize={reservations.data?.pageSize ?? PAGE_SIZE}
            total={reservations.data?.total ?? 0}
            onPage={setPage}
          />
        </QueryView>
      </div>
      <div className="card">
        <h3>{t('queue.shipments')}</h3>
        <QueryView
          status={shipments.status}
          error={shipments.error}
          onRetry={shipments.reload}
          hasData={shipments.data !== null}
          isEmpty={shipmentItems.length === 0}
          empty={t('queue.emptyShipments')}
        >
          <div className="item-list">
            {shipmentItems.map((shipment) => (
              <div key={shipment.id} className="queue-row">
                <div className="queue-row-main">
                  <strong>{shipment.copyId}</strong>
                  <span className="meta">
                    {branchLabel(t, shipment.fromBranchId)} → {branchLabel(t, shipment.toBranchId)}
                  </span>
                </div>
                <StatusPill status={shipment.status}>{shipment.status}</StatusPill>
                <select
                  key={shipment.status}
                  aria-label={t('queue.advance')}
                  defaultValue={shipment.status}
                  disabled={busy}
                  onChange={(event) => {
                    const status = event.target.value;
                    void run(() =>
                      api.post(`/shipments/${shipment.id}/status`, { status }).then(() => undefined),
                    );
                  }}
                >
                  <option value={shipment.status}>{shipment.status}</option>
                  {SHIPMENT_STATUSES.filter((status) => status !== shipment.status).map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </QueryView>
      </div>
    </section>
  );
}
