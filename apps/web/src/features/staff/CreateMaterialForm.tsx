import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { BRANCH_IDS, MATERIAL_TYPES } from '../../lib/constants';
import { parseAmount } from '../../lib/format';
import { branchLabel, materialTypeLabel } from '../../lib/labels';
import { Field, type RunTask } from './staff-shared';

export function CreateMaterialForm({ busy, run }: { busy: boolean; run: RunTask }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    title: 'Demo Material',
    materialType: 'LIBRO',
    releaseDate: '2024-01-01',
    homeBranchId: 'branch_centro',
    basePrice: '2.50',
  });
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const basePrice = parseAmount(form.basePrice);
    if (basePrice === null) {
      setLocalError(t('common.invalidAmount'));
      return;
    }

    setLocalError(null);
    void run(t('staff.actions.createMaterial'), async () => {
      const response = await api.post('/materials', {
        title: form.title,
        materialType: form.materialType,
        releaseDate: form.releaseDate,
        homeBranchId: form.homeBranchId,
        basePrice,
      });
      return response.data;
    });
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h3>{t('staff.forms.createMaterial.title')}</h3>
      <Field label={t('staff.forms.labels.title')}>
        <input
          value={form.title}
          onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
          required
        />
      </Field>
      <Field label={t('staff.forms.labels.type')}>
        <select
          value={form.materialType}
          onChange={(event) => setForm((prev) => ({ ...prev, materialType: event.target.value }))}
        >
          {MATERIAL_TYPES.map((type) => (
            <option key={type} value={type}>
              {materialTypeLabel(t, type)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('staff.forms.labels.releaseDate')}>
        <input
          value={form.releaseDate}
          onChange={(event) => setForm((prev) => ({ ...prev, releaseDate: event.target.value }))}
          type="date"
          required
        />
      </Field>
      <Field label={t('staff.forms.labels.homeBranch')}>
        <select
          value={form.homeBranchId}
          onChange={(event) => setForm((prev) => ({ ...prev, homeBranchId: event.target.value }))}
        >
          {BRANCH_IDS.map((branchId) => (
            <option key={branchId} value={branchId}>
              {branchLabel(t, branchId)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('staff.forms.labels.basePrice')}>
        <input
          value={form.basePrice}
          onChange={(event) => setForm((prev) => ({ ...prev, basePrice: event.target.value }))}
          type="number"
          step="0.01"
          min="0"
          required
        />
      </Field>
      {localError ? <p className="error">{localError}</p> : null}
      <button type="submit" disabled={busy}>
        {t('staff.forms.createMaterial.button')}
      </button>
    </form>
  );
}
