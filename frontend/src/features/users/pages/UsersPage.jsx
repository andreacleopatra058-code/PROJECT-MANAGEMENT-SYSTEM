import { useEffect, useState } from 'react';
import { Alert, Button } from 'antd';
import { Plus } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DataTable } from '../../../components/ui/DataTable';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { mapUserRolesLabel, mapUserStatus } from '../../authentication/utils/authMappers';
import { loadRoles, selectRoles } from '../../roles/store/rolesSlice';
import { UserModal } from '../components/UserModal';
import {
  deactivateUserAccount,
  deleteUserAccount,
  loadUsers,
  reactivateUserAccount,
  selectUsers,
  selectUsersError,
  selectUsersMutationStatus,
  selectUsersStatus,
  submitUser,
} from '../store/usersSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function UsersPage() {
  const dispatch = useAppDispatch();
  const users = useAppSelector(selectUsers);
  const roles = useAppSelector(selectRoles);
  const status = useAppSelector(selectUsersStatus);
  const error = useAppSelector(selectUsersError);
  const mutationStatus = useAppSelector(selectUsersMutationStatus);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    dispatch(loadUsers());
    dispatch(loadRoles());
  }, [dispatch]);

  const handleCreateUser = async (payload) => {
    try {
      await dispatch(submitUser(payload)).unwrap();
      await dispatch(loadUsers()).unwrap();
      notifySuccess('User Created Successfully.');
      setUserModalOpen(false);
    } catch (err) {
      notifyError(err || 'Failed To Create User.');
    }
  };

  const handleToggleUserStatus = async (record) => {
    const isActive = record.status === '1';
    try {
      if (isActive) {
        await dispatch(deactivateUserAccount(record.user_id)).unwrap();
        notifySuccess('User deactivated.');
      } else {
        await dispatch(reactivateUserAccount(record.user_id)).unwrap();
        notifySuccess('User reactivated.');
      }
      await dispatch(loadUsers()).unwrap();
    } catch (err) {
      notifyError(err || 'Failed to update user status.');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;

    try {
      await dispatch(deleteUserAccount(deleteTarget.user_id)).unwrap();
      const refreshedUsers = await dispatch(loadUsers()).unwrap();
      const stillExists = refreshedUsers.some(
        (user) => String(user.user_id) === String(deleteTarget.user_id)
      );

      if (stillExists) {
        notifyError('The backend did not permanently delete this user.');
        return;
      }

      notifySuccess('User permanently deleted.');
      setDeleteTarget(null);
    } catch (err) {
      notifyError(err || 'This user cannot be permanently deleted.');
    }
  };

  const columns = [
    {
      title: 'Name',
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
      title: 'Roles',
      key: 'roles',
      render: (_, record) => mapUserRolesLabel(record) || '—',
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => {
        const isActive = record.status === '1';

        return (
          <div className="flex flex-wrap gap-2">
            <Button
              size="small"
              danger={isActive}
              onClick={() => handleToggleUserStatus(record)}
            >
              {isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
            {!isActive && (
              <Button size="small" danger onClick={() => setDeleteTarget(record)}>
                Delete Permanently
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          showActionButton
          pagination="inside"
          columns={['SNo', 'Name', 'Email', 'Status', 'Roles', 'Actions']}
        />
      ) : (
        <DataTable
          columns={columns}
          data={users}
          rowKey="user_id"
          searchKeys={['name', 'email']}
          searchPlaceholder="Search By Name Or Email..."
          action={
            <Button
              type="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setUserModalOpen(true)}
            >
              Add User
            </Button>
          }
        />
      )}

      <UserModal
        open={userModalOpen}
        onCancel={() => setUserModalOpen(false)}
        onSubmit={handleCreateUser}
        loading={mutationStatus === 'loading'}
        roles={roles}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Permanently Delete User"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name}? This is allowed only for an unused account with no roles or system history, and it cannot be undone.`
            : ''
        }
        confirmLabel="Delete Permanently"
        confirmDanger
        loading={mutationStatus === 'loading'}
        onConfirm={handleDeleteUser}
        onCancel={() => setDeleteTarget(null)}
      />

    </div>
  );
}

export default UsersPage;
