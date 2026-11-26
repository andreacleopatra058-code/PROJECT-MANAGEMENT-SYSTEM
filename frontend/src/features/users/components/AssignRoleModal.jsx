import { useEffect, useMemo, useState } from 'react';
import { Select } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { formatRoleLabel } from '../../../lib/userUtils';
import {
  getActiveUserRoles,
  isProjectApproverRole,
  PROJECT_CATEGORY_OPTIONS,
} from '../utils/userRoleUtils';

export function AssignRoleModal({
  open,
  onCancel,
  onSubmit,
  loading,
  user = null,
  roles = [],
}) {
  const [roleId, setRoleId] = useState(null);
  const [projectCategory, setProjectCategory] = useState(null);

  useEffect(() => {
    if (open) {
      setRoleId(null);
      setProjectCategory(null);
    }
  }, [open, user?.user_id]);

  const activeRoles = useMemo(
    () => getActiveUserRoles(user),
    [user]
  );
  const assignedRoleIds = useMemo(
    () => new Set(activeRoles.map((role) => role.role_id)),
    [activeRoles]
  );

  const availableRoles = roles.filter(
    (role) => !assignedRoleIds.has(role.role_id) || isProjectApproverRole(role)
  );

  const roleOptions = availableRoles.map((role) => ({
    label: `${formatRoleLabel(role.name)}${assignedRoleIds.has(role.role_id) ? ' (Update Category)' : ''}`,
    value: role.role_id,
  }));

  const selectedRole = roles.find((role) => String(role.role_id) === String(roleId));
  const isProjectApprover = isProjectApproverRole(selectedRole);
  const assignedPcaRole = activeRoles.find(isProjectApproverRole);

  const handleSubmit = () => {
    if (!user || !roleId) return;
    if (isProjectApprover && !projectCategory) return;
    onSubmit({ userId: user.user_id, roleId, projectCategory: isProjectApprover ? projectCategory : undefined });
  };

  return (
    <FormModal
      open={open}
      title="Assign Role"
      width={480}
      onCancel={onCancel}
      loading={loading}
      primaryAction={{
        label: 'Assign',
        onClick: handleSubmit,
        disabled: !roleId || availableRoles.length === 0 || (isProjectApprover && !projectCategory),
      }}
      onCancel={onCancel}
    >
      <div className="space-y-4">
        <div>
          <span className="text-xs font-bold tracking-wider text-ink-muted">User</span>
          <p className="mt-1 text-sm font-medium text-ink">{user?.name ?? '—'}</p>
          <p className="text-sm text-ink-muted">{user?.email ?? ''}</p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Role</label>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder={
              availableRoles.length === 0
                ? 'All Roles Already Assigned'
                : 'Select A Role To Assign'
            }
            className="w-full"
            value={roleId}
            onChange={(value) => {
              setRoleId(value);
              const nextRole = roles.find((role) => String(role.role_id) === String(value));
              setProjectCategory(
                isProjectApproverRole(nextRole) && String(assignedPcaRole?.role_id) === String(value)
                  ? assignedPcaRole?.pivot?.category ?? null
                  : null
              );
            }}
            options={roleOptions}
            disabled={availableRoles.length === 0}
          />
        </div>
        {isProjectApprover && (
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Project Category <span className="text-maroon">*</span>
            </label>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select project category"
              className="w-full"
              value={projectCategory}
              onChange={setProjectCategory}
              options={PROJECT_CATEGORY_OPTIONS}
            />
            <p className="mt-1 text-xs text-ink-muted">
              Project Approvers are assigned per category (System, Infrastructure, or Security).
              {assignedPcaRole && String(assignedPcaRole.role_id) === String(roleId)
                ? ' Selecting another category updates the existing assignment.'
                : ''}
            </p>
          </div>
        )}
      </div>
    </FormModal>
  );
}

export default AssignRoleModal;
