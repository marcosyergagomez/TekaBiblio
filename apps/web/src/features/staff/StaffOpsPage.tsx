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

export function StaffOpsPage() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dashboard, setDashboard] = useState<DashboardSnapshot | null>(null);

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

  const loadDashboard = () =>
    run(t('staff.actions.loadDashboard'), async () => {
      const response = await api.get('/reports/dashboard');
      const snapshot = readDashboard(response.data);
      if (!snapshot) {
        throw new Error(t('staff.dashboard.invalid'));
      }

      setDashboard(snapshot);
      return snapshot;
    });

  return (
    <section className="stack">
      <div className="card headline">
        <h2>{t('staff.title')}</h2>
        <p>{t('staff.description')}</p>
      </div>
      {notice ? (
        <div className={`alert ${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          <strong>{notice.title}</strong>
          {notice.detail ? <p>{notice.detail}</p> : null}
        </div>
      ) : null}
      <LendingDesk busy={busy} run={run} />
      <div className="grid two">
        <CreateMaterialForm busy={busy} run={run} />
        <UpdateMaterialForm busy={busy} run={run} />
        <CreatePenaltyForm busy={busy} run={run} />
        <RegisterPaymentForm busy={busy} run={run} />
        <DashboardPanel busy={busy} dashboard={dashboard} onLoad={() => void loadDashboard()} />
      </div>
    </section>
  );
}
