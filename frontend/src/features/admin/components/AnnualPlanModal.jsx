import { useEffect, useState } from 'react';
import { Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';

const EMPTY_FORM = {
  reference: '',
  financial_year: '',
  title: '',
};

function buildDefaultTitle(reference, financialYear) {
  const ref = reference.trim();
  const year = financialYear.trim();

  if (ref && year) {
    return `${ref} — DICT Annual Plan ${year}`;
  }

  if (year) {
    return `DICT Annual Plan for Financial Year ${year}`;
  }

  return '';
}

export function AnnualPlanModal({ open, onCancel, onSubmit, loading }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [titleEdited, setTitleEdited] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(EMPTY_FORM);
      setTitleEdited(false);
    }
  }, [open]);

  const updateField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };

      if (!titleEdited && (key === 'reference' || key === 'financial_year')) {
        next.title = buildDefaultTitle(
          key === 'reference' ? value : prev.reference,
          key === 'financial_year' ? value : prev.financial_year
        );
      }

      return next;
    });
  };

  const updateTitle = (value) => {
    setTitleEdited(true);
    setForm((prev) => ({ ...prev, title: value }));
  };

  const canSubmit =
    form.reference.trim().length > 0 &&
    form.financial_year.trim().length > 0 &&
    form.title.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({
      reference: form.reference.trim(),
      financial_year: form.financial_year.trim(),
      title: form.title.trim(),
    });
  };

  return (
    <FormModal
      open={open}
      title="Add DICT Annual Plan"
      width={560}
      onCancel={onCancel}
      loading={loading}
      primaryAction={{
        label: 'Create Plan',
        onClick: handleSubmit,
        disabled: !canSubmit,
      }}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Reference</label>
          <Input
            placeholder="NSSF-HRM-PLAN-001"
            value={form.reference}
            onChange={(e) => updateField('reference', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Financial Year</label>
          <Input
            placeholder="2025/2026"
            value={form.financial_year}
            onChange={(e) => updateField('financial_year', e.target.value)}
          />
          <p className="mt-1 text-xs text-ink-muted">Use the quoted format, e.g. 2025/2026.</p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Title</label>
          <Input
            placeholder="NSSF HRM ANNUAL PLAN FOR FINANCIAL YEAR 2025/2026"
            value={form.title}
            onChange={(e) => updateTitle(e.target.value)}
          />
        </div>
      </div>
    </FormModal>
  );
}

export default AnnualPlanModal;
