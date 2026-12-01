import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { CreateMaterialForm } from './CreateMaterialForm';
import { CreatePenaltyForm } from './CreatePenaltyForm';
import { DashboardPanel } from './DashboardPanel';
import { LendingDesk } from './LendingDesk';
import { RegisterPaymentForm } from './RegisterPaymentForm';
import { UpdateMaterialForm } from './UpdateMaterialForm';
import { Tabs } from '../../components/ui';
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

  const railTiles: Array<{ id: StaffTab; label: string; hint: string }> = [
    { id: 'desk', label: t('staff.rail.desk'), hint: t('staff.rail.deskHint') },
    { id: 'materials', label: t('staff.rail.materials'), hint: t('staff.rail.materialsHint') },
    { id: 'billing', label: t('staff.rail.billing'), hint: t('staff.rail.billingHint') },
    { id: 'dashboard', label: t('staff.rail.dashboard'), hint: t('staff.rail.dashboardHint') },
  ];

  return (
    <section className="stack" data-testid="staff-page">
      <header className="page-header">
        <div>
          <h2>{t('staff.title')}</h2>
          <p>{t('staff.description')}</p>
        </div>
      </header>

      <div className="staff-rail" role="navigation" aria-label={t('staff.rail.label')}>
        {railTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            className={`staff-rail-tile${tab === tile.id ? ' staff-rail-tile--active' : ''}`}
            data-testid={`staff-rail-${tile.id}`}
            onClick={() => setTab(tile.id)}
          >
            <strong>{tile.label}</strong>
            <span className="meta">{tile.hint}</span>
          </button>
        ))}
      </div>

      <Tabs
        ariaLabel={t('staff.tabsLabel')}
        tabs={tabs.map((item) => ({
          id: item.id,
          label: item.label,
          testId: `staff-tab-${item.id}`,
        }))}
        active={tab}
        onChange={setTab}
      />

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
