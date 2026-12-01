import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { parseAmount } from '../../lib/format';
import { Field, type RunTask } from './staff-shared';

export function UpdateMaterialForm({ busy, run }: { busy: boolean; run: RunTask }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ materialId: '', title: '', basePrice: '' });
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const payload: Record<string, unknown> = {};
    if (form.title.trim()) {
      payload.title = form.title.trim();
    }

    if (form.basePrice.trim()) {
      const basePrice = parseAmount(form.basePrice);
      if (basePrice === null) {
        setLocalError(t('common.invalidAmount'));
        return;
      }
      payload.basePrice = basePrice;
    }

    if (!payload.title && payload.basePrice === undefined) {
      setLocalError(t('staff.forms.updateMaterial.missingChange'));
      return;
    }

    setLocalError(null);
    void run(t('staff.actions.updateMaterial'), async () => {
      const response = await api.patch(`/materials/${form.materialId}`, payload);
      return response.data;
    });
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h3>{t('staff.forms.updateMaterial.title')}</h3>
      <Field label={t('staff.forms.labels.materialId')}>
        <input
          value={form.materialId}
          onChange={(event) => setForm((prev) => ({ ...prev, materialId: event.target.value }))}
          required
        />
      </Field>
      <Field label={t('staff.forms.labels.title')}>
        <input
          value={form.title}
          onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
        />
      </Field>
      <Field label={t('staff.forms.labels.basePrice')}>
        <input
          value={form.basePrice}
          onChange={(event) => setForm((prev) => ({ ...prev, basePrice: event.target.value }))}
          type="number"
          step="0.01"
          min="0"
        />
      </Field>
      {localError ? <p className="error">{localError}</p> : null}
      <button type="submit" disabled={busy}>
        {t('staff.forms.updateMaterial.button')}
      </button>
    </form>
  );
}
