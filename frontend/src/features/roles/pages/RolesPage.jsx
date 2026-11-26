import { useEffect, useState } from 'react';
import { Alert, Button, Tag } from 'antd';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { DataTable } from '../../../components/ui/DataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatRoleLabel } from '../../../lib/userUtils';
import { mapUserStatus } from '../../authentication/utils/authMappers';
import { loadRoles, selectRoles } from '../store/rolesSlice';
import { AssignRoleModal } from '../../users/components/AssignRoleModal';
import {
  assignRole,
  loadUsers,
  revokeRole,
  selectUsers,
  selectUsersError,
  selectUsersMutationStatus,
  selectUsersStatus,
} from '../../users/store/usersSlice';
import { getActiveUserRoles } from '../../users/utils/userRoleUtils';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function RolesPage() {
  const dispatch = useAppDispatch();
  const users = useAppSelector(selectUsers);
  const roles = useAppSelector(selectRoles);
  const status = useAppSelector(selectUsersStatus);
  const error = useAppSelector(selectUsersError);
  const mutationStatus = useAppSelector(selectUsersMutationStatus);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);

  useEffect(() => {
    dispatch(loadUsers());
    dispatch(loadRoles());
  }, [dispatch]);

  const handleAssignRole = async ({ userId, roleId, projectCategory }) => {
    try {
      await dispatch(assignRole({ userId, roleId, projectCategory })).unwrap();
      await dispatch(loadUsers()).unwrap();
      notifySuccess('Role Assigned Successfully.');
      setAssignModalOpen(false);
      setSelectedUser(null);
    } catch (err) {
      notifyError(err || 'Failed To Assign Role.');
    }
  };

  const handleRevokeRole = async () => {
    if (!revokeTarget) return;

    try {
      await dispatch(
        revokeRole({ userId: revokeTarget.userId, roleId: revokeTarget.roleId })
      ).unwrap();
      await dispatch(loadUsers()).unwrap();
      notifySuccess('Role Revoked Successfully.');
      setRevokeTarget(null);
    } catch (err) {
      notifyError(err || 'Failed To Revoke Role.');
    }
  };

  const columns = [
    {
      title: 'User',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      filters: [
        { text: 'Active', value: '1' },
        { text: 'Inactive', value: '0' },
      ],
      onFilter: (value, record) => (record.status === '1' ? '1' : '0') === value,
      render: (_, record) => <StatusBadge status={mapUserStatus(record)} />,
    },
    {
      title: 'Assigned Roles',
      key: 'assignedRoles',
      render: (_, record) => {
        const activeRoles = getActiveUserRoles(record);

        if (activeRoles.length === 0) {
          return <span className="text-ink-muted">No Roles Assigned</span>;
        }

        return (
          <div className="flex flex-nowrap gap-2 overflow-hidden">
            {activeRoles.map((role) => (
              <Tag
                key={role.role_id}
                closable
                onClose={(e) => {
                  e.preventDefault();
                  setRevokeTarget({
                    userId: record.user_id,
                    roleId: role.role_id,
                    userName: record.name,
                    roleName: formatRoleLabel(role.name),
                  });
                }}
              >
                {formatRoleLabel(role.name)}
                {role.pivot?.category ? ` — ${role.pivot.category}` : ''}
              </Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Button
          size="small"
          onClick={() => {
            setSelectedUser(record);
            setAssignModalOpen(true);
          }}
        >
          Assign Role
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          pagination="inside"
          columns={['SNo', 'User', 'Email', 'Status', 'Assigned Roles', 'Actions']}
        />
      ) : (
        <DataTable
          columns={columns}
          data={users}
          rowKey="user_id"
          searchKeys={['name', 'email']}
          searchPlaceholder="Search Users..."
        />
      )}

      <AssignRoleModal
        open={assignModalOpen}
        onCancel={() => {
          setAssignModalOpen(false);
          setSelectedUser(null);
        }}
        onSubmit={handleAssignRole}
        loading={mutationStatus === 'loading'}
        user={selectedUser}
        roles={roles}
      />

      <ConfirmModal
        open={Boolean(revokeTarget)}
        title="Revoke Role"
        message={
          revokeTarget
            ? `Remove ${revokeTarget.roleName} From ${revokeTarget.userName}? They Will Lose Access Tied To This Role.`
            : ''
        }
        confirmLabel="Revoke"
        confirmDanger
        loading={mutationStatus === 'loading'}
        onConfirm={handleRevokeRole}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}

export default RolesPage;
