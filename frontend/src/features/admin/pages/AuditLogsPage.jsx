import { useEffect } from 'react';
import { Alert } from 'antd';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DataTable } from '../../../components/ui/DataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { formatDate } from '../../../utils/dates';
import {
  loadAdminAuditLogs,
  selectAdminAuditLogs,
  selectAdminAuditLogsError,
  selectAdminAuditLogsStatus,
} from '../store/adminSlice';

export function AuditLogsPage() {
  const dispatch = useAppDispatch();
  const logs = useAppSelector(selectAdminAuditLogs);
  const status = useAppSelector(selectAdminAuditLogsStatus);
  const error = useAppSelector(selectAdminAuditLogsError);

  useEffect(() => {
    dispatch(loadAdminAuditLogs());
  }, [dispatch]);

  const columns = [
    { title: 'Action', dataIndex: 'action', key: 'action' },
    { title: 'User', dataIndex: 'user', key: 'user', render: (value) => value ?? '—' },
    { title: 'Target', dataIndex: 'target', key: 'target', render: (value) => value ?? '—' },
    {
      title: 'Date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value) => (value ? formatDate(String(value).slice(0, 10)) : '—'),
    },
    {
      title: 'Details',
      dataIndex: 'details',
      key: 'details',
      render: (value) => value ?? '—',
    },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          pagination="inside"
          columns={['SNo', 'Action', 'User', 'Target', 'Date', 'Details']}
        />
      ) : (
        <DataTable
          columns={columns}
          data={logs}
          rowKey="id"
          searchKeys={['action', 'user', 'target', 'details']}
          searchPlaceholder="Search audit logs..."
        />
      )}
    </div>
  );
}

export default AuditLogsPage;
