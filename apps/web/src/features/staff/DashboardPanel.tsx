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
    <div className="card form-grid">
      <h3>{t('staff.dashboard.title')}</h3>
      <p>{t('staff.dashboard.description')}</p>
      <button type="button" onClick={onLoad} disabled={busy}>
        {t('staff.actions.loadDashboard')}
      </button>
      {dashboard ? (
        <div className="kpi-grid">
          <div>
            <strong>{t('staff.dashboard.loans')}</strong>
            <p>{dashboard.income.totals.loans}</p>
          </div>
          <div>
            <strong>{t('staff.dashboard.revenue')}</strong>
            <p>
              {formatMoney(dashboard.income.totals.totalRevenue)} {t('common.currency')}
            </p>
          </div>
          <div>
            <strong>{t('staff.dashboard.losses')}</strong>
            <p>
              {formatMoney(dashboard.losses.totals.estimatedLossAmount)} {t('common.currency')}
            </p>
          </div>
          <div>
            <strong>{t('staff.dashboard.lostCopies')}</strong>
            <p>{dashboard.losses.totals.lostCopies}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
