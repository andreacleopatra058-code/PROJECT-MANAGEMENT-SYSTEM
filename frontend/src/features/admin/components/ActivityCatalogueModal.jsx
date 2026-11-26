import { useEffect, useState } from 'react';
import { Input, Select } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { ADMIN_CATEGORY_OPTIONS } from '../utils/adminMappers';

export function ActivityCatalogueModal({
  open,
  onCancel,
  onSubmit,
  loading,
  defaultCategory = 'System',
}) {
  const [form, setForm] = useState({
    category: defaultCategory,
    name: '',
  });

  useEffect(() => {
    if (open) {
      setForm({
        category: defaultCategory,
        name: '',
      });
    }
  }, [open, defaultCategory]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const canSubmit = form.name.trim().length > 0 && form.category;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({
      category: form.category,
      name: form.name.trim(),
    });
  };

  return (
    <FormModal
      open={open}
      title="Add Category Activity"
      width={560}
      onCancel={onCancel}
      loading={loading}
      primaryAction={{
        label: 'Create Activity',
        onClick: handleSubmit,
        disabled: !canSubmit,
      }}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Category</label>
          <Select
            className="w-full"
            value={form.category}
            onChange={(value) => updateField('category', value)}
            options={ADMIN_CATEGORY_OPTIONS}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Activity Name</label>
          <Input
            placeholder="Member Portal Enhancement"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
          />
        </div>
      </div>
    </FormModal>
  );
}

export default ActivityCatalogueModal;
