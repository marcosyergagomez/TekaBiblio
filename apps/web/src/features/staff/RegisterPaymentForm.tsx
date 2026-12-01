import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { PAYMENT_METHODS } from '../../lib/constants';
import { parseAmount } from '../../lib/format';
import { paymentMethodLabel } from '../../lib/labels';
import { Field, type RunTask } from './staff-shared';

export function RegisterPaymentForm({ busy, run }: { busy: boolean; run: RunTask }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    memberId: 'mbr_bronce_01',
    loanId: '',
    penaltyId: '',
    amount: '5.00',
    method: 'SIMULATED',
  });
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const amount = parseAmount(form.amount);
    if (amount === null) {
      setLocalError(t('common.invalidAmount'));
      return;
    }

    setLocalError(null);
    void run(t('staff.actions.registerPayment'), async () => {
      const response = await api.post('/payments', {
        memberId: form.memberId,
        loanId: form.loanId || undefined,
        penaltyId: form.penaltyId || undefined,
        amount,
        method: form.method,
      });
      return response.data;
    });
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h3>{t('staff.forms.registerPayment.title')}</h3>
      <Field label={t('staff.forms.labels.memberId')}>
        <input
          value={form.memberId}
          onChange={(event) => setForm((prev) => ({ ...prev, memberId: event.target.value }))}
          required
        />
      </Field>
      <Field label={t('staff.forms.labels.penaltyId')}>
        <input
          value={form.penaltyId}
          onChange={(event) => setForm((prev) => ({ ...prev, penaltyId: event.target.value }))}
        />
      </Field>
      <Field label={t('staff.forms.labels.loanId')}>
        <input
          value={form.loanId}
          onChange={(event) => setForm((prev) => ({ ...prev, loanId: event.target.value }))}
        />
      </Field>
      <Field label={t('staff.forms.labels.amount')}>
        <input
          value={form.amount}
          onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))}
          type="number"
          step="0.01"
          min="0"
          required
        />
      </Field>
      <Field label={t('staff.forms.labels.method')}>
        <select
          value={form.method}
          onChange={(event) => setForm((prev) => ({ ...prev, method: event.target.value }))}
        >
          {PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {paymentMethodLabel(t, method)}
            </option>
          ))}
        </select>
      </Field>
      {localError ? <p className="error">{localError}</p> : null}
      <button type="submit" disabled={busy}>
        {t('staff.forms.registerPayment.button')}
      </button>
    </form>
  );
}
