import { useEffect, useState } from 'react';
import { Input, Select } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { formatRoleLabel } from '../../../lib/userUtils';
import {
  isProjectApproverRole,
  PROJECT_CATEGORY_OPTIONS,
} from '../utils/userRoleUtils';

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  status: '1',
  roles: [],
  category: null,
};

export function UserModal({ open, onCancel, onSubmit, loading, roles = [] }) {
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (open) {
      setForm(EMPTY_FORM);
    }
  }, [open]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const canSubmit =
    form.name.trim() &&
    form.email.trim() &&
    form.password.length >= 8 &&
    (!form.roles.some((roleId) => {
      const role = roles.find((item) => String(item.role_id) === String(roleId));
      return isProjectApproverRole(role);
    }) || form.category);

  const handleSubmit = () => {
    if (!canSubmit) return;

    onSubmit({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      status: form.status,
      roles: form.roles.length > 0 ? form.roles : undefined,
      category: form.category ?? undefined,
    });
  };

  const roleOptions = roles.map((role) => ({
    label: formatRoleLabel(role.name),
    value: role.role_id,
  }));
  const hasProjectApproverRole = form.roles.some((roleId) => {
    const role = roles.find((item) => String(item.role_id) === String(roleId));
    return isProjectApproverRole(role);
  });

  return (
    <FormModal
      open={open}
      title="Add User"
      width={560}
      onCancel={onCancel}
      loading={loading}
      primaryAction={{
        label: 'Create User',
        onClick: handleSubmit,
        disabled: !canSubmit,
      }}
      onCancel={onCancel}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Full Name</label>
          <Input
            placeholder="Enter Full Name"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Email</label>
          <Input
            type="email"
            placeholder="user@example.com"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Password</label>
          <Input.Password
            placeholder="Minimum 8 Characters"
            value={form.password}
            onChange={(e) => updateField('password', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Status</label>
          <Select
            className="w-full"
            value={form.status}
            onChange={(value) => updateField('status', value)}
            options={[
              { label: 'Active', value: '1' },
              { label: 'Inactive', value: '0' },
            ]}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Roles (Optional)</label>
          <Select
            mode="multiple"
            allowClear
            placeholder="Assign Roles On Creation"
            className="w-full"
            value={form.roles}
            onChange={(value) => {
              updateField('roles', value);
              const includesPca = value.some((roleId) => {
                const role = roles.find((item) => String(item.role_id) === String(roleId));
                return isProjectApproverRole(role);
              });
              if (!includesPca) updateField('category', null);
            }}
            options={roleOptions}
          />
        </div>
        {hasProjectApproverRole && (
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Project Category <span className="text-maroon">*</span>
            </label>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select project category"
              className="w-full"
              value={form.category}
              onChange={(value) => updateField('category', value)}
              options={PROJECT_CATEGORY_OPTIONS}
            />
            <p className="mt-1 text-xs text-ink-muted">
              The new Project Approver will receive projects from this category.
            </p>
          </div>
        )}
      </div>
    </FormModal>
  );
}

export default UserModal;
