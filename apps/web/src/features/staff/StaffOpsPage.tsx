import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { CreateMaterialForm } from './CreateMaterialForm';
import { CreatePenaltyForm } from './CreatePenaltyForm';
import { DashboardPanel } from './DashboardPanel';
import { LendingDesk } from './LendingDesk';
import { RegisterPaymentForm } from './RegisterPaymentForm';
import { UpdateMaterialForm } from './UpdateMaterialForm';
import { describeResult, readDashboard, type DashboardSnapshot } from './loan-risk';
import { failureMessage, type Notice, type RunTask } from './staff-shared';

type StaffTab = 'desk' | 'materials' | 'billing' | 'dashboard';

export function StaffOpsPage() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dashboard, setDashboard] = useState<DashboardSnapshot | null>(null);
  const [tab, setTab] = useState<StaffTab>('desk');

  const run: RunTask = async (label, task) => {
    setBusy(true);
    setNotice(null);
    try {
      const response = await task();
      setNotice({
        tone: 'success',
        title: t('staff.resultSuccess', { label }),
        detail: describeResult(response) ?? undefined,
      });
      return response;
    } catch (error) {
      setNotice({
        tone: 'error',
        title: t('staff.resultError', {
          label,
          message: failureMessage(error, t('staff.unknownError')),
        }),
      });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const loadDashboard = () => {
    const label = dashboard
      ? t('staff.actions.refreshDashboard')
      : t('staff.actions.loadDashboard');
    return run(label, async () => {
      const response = await api.get('/reports/dashboard');
      const snapshot = readDashboard(response.data);
      if (!snapshot) {
        throw new Error(t('staff.dashboard.invalid'));
      }

      setDashboard(snapshot);
      return snapshot;
    });
  };

  const tabs: Array<{ id: StaffTab; label: string }> = [
    { id: 'desk', label: t('staff.tabs.desk') },
    { id: 'materials', label: t('staff.tabs.materials') },
    { id: 'billing', label: t('staff.tabs.billing') },
    { id: 'dashboard', label: t('staff.tabs.dashboard') },
  ];

  return (
    <section className="stack" data-testid="staff-page">
      <header className="page-header">
        <div>
          <h2>{t('staff.title')}</h2>
          <p>{t('staff.description')}</p>
        </div>
      </header>

      <div className="tabs" role="group" aria-label={t('staff.tabsLabel')}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className="tab"
            aria-pressed={tab === item.id}
            data-testid={`staff-tab-${item.id}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice ? (
        <div className={`alert ${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          <strong>{notice.title}</strong>
          {notice.detail ? <p>{notice.detail}</p> : null}
        </div>
      ) : null}

      <div hidden={tab !== 'desk'}>
        <LendingDesk busy={busy} run={run} />
      </div>

      <div className="grid two" hidden={tab !== 'materials'}>
        <CreateMaterialForm busy={busy} run={run} />
        <UpdateMaterialForm busy={busy} run={run} />
      </div>

      <div className="grid two" hidden={tab !== 'billing'}>
        <CreatePenaltyForm busy={busy} run={run} />
        <RegisterPaymentForm busy={busy} run={run} />
      </div>

      <div hidden={tab !== 'dashboard'}>
        <DashboardPanel
          busy={busy}
          dashboard={dashboard}
          onLoad={() => void loadDashboard()}
        />
      </div>
    </section>
  );
}
