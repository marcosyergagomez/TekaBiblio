import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { branchLabel, membershipLevelLabel } from '../../lib/labels';
import { buildCheckoutPayload } from './loan-risk';
import { Field, type RunTask } from './staff-shared';

export function LendingDesk({ busy, run }: { busy: boolean; run: RunTask }) {
  const { t } = useTranslation();
  const [members, setMembers] = useState<
    { id: string; fullName: string; membershipLevel: string; homeBranchId: string }[]
  >([]);
  const [copies, setCopies] = useState<{ id: string; title: string; branchId: string }[]>([]);
  const [loans, setLoans] = useState<
    { id: string; memberId: string; copyId: string; dueDate: string; status: string }[]
  >([]);
  const [memberId, setMemberId] = useState('');
  const [copyId, setCopyId] = useState('');

  const reload = async () => {
    let memberResponse;
    let materialResponse;
    let copyResponse;
    let loanResponse;
    try {
      [memberResponse, materialResponse, copyResponse, loanResponse] = await Promise.all([
        api.get('/members'),
        api.get('/materials', { params: { pageSize: 100 } }),
        api.get('/copies', { params: { status: 'AVAILABLE', pageSize: 100 } }),
        api.get('/loans', { params: { status: 'ACTIVE', pageSize: 100 } }),
      ]);
    } catch {
      setMembers([]);
      setCopies([]);
      setLoans([]);
      return;
    }
    const titles = new Map<string, string>(
      (materialResponse.data.items ?? []).map((item: { id: string; title: string }) => [
        item.id,
        item.title,
      ]),
    );
    setMembers(memberResponse.data.items ?? []);
    setCopies(
      (copyResponse.data.items ?? []).map(
        (item: { id: string; materialId: string; branchId: string }) => ({
          id: item.id,
          title: titles.get(item.materialId) ?? item.id,
          branchId: item.branchId,
        }),
      ),
    );
    setLoans(loanResponse.data.items ?? []);
  };

  useEffect(() => {
    void reload();
  }, []);

  const selectedMember = members.find((member) => member.id === memberId);
  const selectedCopy = copies.find((copy) => copy.id === copyId);

  const lend = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedMember || !selectedCopy) {
      return;
    }

    void run(t('staff.actions.createLoan'), async () => {
      const response = await api.post(
        '/loans',
        buildCheckoutPayload({
          memberId: selectedMember.id,
          copyId: selectedCopy.id,
          pickupBranchId: selectedCopy.branchId,
          membershipLevel: selectedMember.membershipLevel,
        }),
      );
      await reload();
      setCopyId('');
      return response.data;
    });
  };

  const giveBack = (loanId: string) => {
    void run(t('staff.desk.returnAction'), async () => {
      const response = await api.post('/loans/return', { loanId });
      await reload();
      return response.data;
    });
  };

  const renew = (loanId: string) => {
    void run(t('staff.desk.renewAction'), async () => {
      const response = await api.post('/loans/renew', { loanId });
      await reload();
      return response.data;
    });
  };

  return (
    <div className="grid two">
      <form className="card form-grid" onSubmit={lend}>
        <h3>{t('staff.desk.lendTitle')}</h3>
        <Field label={t('staff.desk.member')}>
          <select value={memberId} onChange={(event) => setMemberId(event.target.value)} required>
            <option value="">{t('staff.desk.choose')}</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName} · {membershipLevelLabel(t, member.membershipLevel)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('staff.desk.copy')}>
          <select value={copyId} onChange={(event) => setCopyId(event.target.value)} required>
            <option value="">{t('staff.desk.choose')}</option>
            {copies.map((copy) => (
              <option key={copy.id} value={copy.id}>
                {copy.title} · {branchLabel(t, copy.branchId)}
              </option>
            ))}
          </select>
        </Field>
        <button type="submit" disabled={busy || !selectedMember || !selectedCopy}>
          {t('staff.forms.createLoan.button')}
        </button>
      </form>
      <div className="card">
        <h3>{t('staff.desk.returnTitle')}</h3>
        {loans.length === 0 ? <p className="empty">{t('staff.desk.emptyLoans')}</p> : null}
        <ul className="desk-list">
          {loans.map((loan) => (
            <li key={loan.id}>
              <span>
                {loan.copyId} · {loan.memberId}
              </span>
              <button type="button" className="secondary" disabled={busy} onClick={() => renew(loan.id)}>
                {t('staff.desk.renewAction')}
              </button>
              <button type="button" className="secondary" disabled={busy} onClick={() => giveBack(loan.id)}>
                {t('staff.desk.returnAction')}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
