import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../lib/format';
import type { DashboardSnapshot } from './loan-risk';

export function DashboardPanel({
  busy,
  dashboard,
  onLoad,
}: {
  busy: boolean;
  dashboard: DashboardSnapshot | null;
  onLoad: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="card form-grid" data-testid="staff-dashboard">
      <div className="section-head">
        <div>
          <h3>{t('staff.dashboard.title')}</h3>
          <p className="meta">{t('staff.dashboard.description')}</p>
        </div>
        <button type="button" onClick={onLoad} disabled={busy}>
          {dashboard ? t('staff.actions.refreshDashboard') : t('staff.actions.loadDashboard')}
        </button>
      </div>
      {dashboard ? (
        <div className="kpi-grid">
          <div className="kpi-tile">
            <strong>{t('staff.dashboard.loans')}</strong>
            <p>{dashboard.income.totals.loans}</p>
          </div>
          <div className="kpi-tile">
            <strong>{t('staff.dashboard.revenue')}</strong>
            <p>
              {formatMoney(dashboard.income.totals.totalRevenue)} {t('common.currency')}
            </p>
          </div>
          <div className="kpi-tile kpi-tile--risk">
            <strong>{t('staff.dashboard.losses')}</strong>
            <p>
              {formatMoney(dashboard.losses.totals.estimatedLossAmount)} {t('common.currency')}
            </p>
          </div>
          <div className="kpi-tile kpi-tile--risk">
            <strong>{t('staff.dashboard.lostCopies')}</strong>
            <p>{dashboard.losses.totals.lostCopies}</p>
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <strong>{t('staff.dashboard.emptyTitle')}</strong>
          <p>{t('staff.dashboard.empty')}</p>
        </div>
      )}
    </div>
  );
}
