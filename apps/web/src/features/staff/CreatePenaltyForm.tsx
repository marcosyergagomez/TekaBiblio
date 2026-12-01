import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { PENALTY_TYPES } from '../../lib/constants';
import { parseAmount } from '../../lib/format';
import { penaltyTypeLabel } from '../../lib/labels';
import { Field, type RunTask } from './staff-shared';

export function CreatePenaltyForm({ busy, run }: { busy: boolean; run: RunTask }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    memberId: 'mbr_bronce_01',
    penaltyType: 'DAMAGE',
    amount: '5.00',
    reason: 'Front desk incident',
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
    void run(t('staff.actions.createPenalty'), async () => {
      const response = await api.post('/penalties', { ...form, amount });
      return response.data;
    });
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h3>{t('staff.forms.createPenalty.title')}</h3>
      <Field label={t('staff.forms.labels.memberId')}>
        <input
          value={form.memberId}
          onChange={(event) => setForm((prev) => ({ ...prev, memberId: event.target.value }))}
          required
        />
      </Field>
      <Field label={t('staff.forms.labels.penaltyType')}>
        <select
          value={form.penaltyType}
          onChange={(event) => setForm((prev) => ({ ...prev, penaltyType: event.target.value }))}
        >
          {PENALTY_TYPES.map((penaltyType) => (
            <option key={penaltyType} value={penaltyType}>
              {penaltyTypeLabel(t, penaltyType)}
            </option>
          ))}
        </select>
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
      <Field label={t('staff.forms.labels.reason')}>
        <input
          value={form.reason}
          onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
          required
        />
      </Field>
      {localError ? <p className="error">{localError}</p> : null}
      <button type="submit" disabled={busy}>
        {t('staff.forms.createPenalty.button')}
      </button>
    </form>
  );
}
