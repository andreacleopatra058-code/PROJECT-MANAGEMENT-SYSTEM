import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button } from 'antd';
import { StatusTabsDataTable } from '../../../components/ui/StatusTabsDataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { usePersistentTab } from '../../../hooks/usePersistentTab';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolveReviewerId } from '../../shared/data/projects';
import { RTM_PROJECT_CATEGORY_OPTIONS } from '../constants/filters';
import { FinalizeUatModal } from '../components/FinalizeUatModal';
import {
  loadUatFinalizationQueue,
  selectRtmError,
  selectUatFinalizationQueue,
  selectUatFinalizationQueueStatus,
} from '../store/rtmSlice';

export function FinalizeUatPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const rows = useAppSelector(selectUatFinalizationQueue);
  const status = useAppSelector(selectUatFinalizationQueueStatus);
  const error = useAppSelector(selectRtmError);
  const [activeRow, setActiveRow] = useState(null);
  const [activeTab, setActiveTab] = usePersistentTab({
    validValues: ['awaiting', 'finalized'],
    fallback: 'awaiting',
  });

  const refresh = useCallback(() => {
    const reviewerId = resolveReviewerId(user);
    dispatch(loadUatFinalizationQueue(reviewerId));
  }, [dispatch, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleCloseModal = () => {
    setActiveRow(null);
    refresh();
  };

  const tabCounts = useMemo(
    () => ({
      awaiting: rows.filter((row) => row.status === 'Awaiting Finalization').length,
      finalized: rows.filter((row) => row.status === 'Finalized').length,
    }),
    [rows]
  );

  const tableData = useMemo(
    () =>
      rows.filter((row) =>
        activeTab === 'awaiting' ? row.status === 'Awaiting Finalization' : row.status === 'Finalized'
      ),
    [rows, activeTab]
  );

  const projectOptions = useMemo(
    () => [
      { label: 'All Projects', value: 'all' },
      ...Array.from(new Map(rows.map((row) => [row.projectId, row.projectName])).entries()).map(
        ([value, label]) => ({ label, value })
      ),
    ],
    [rows]
  );

  const tabs = [
    { key: 'awaiting', label: 'Awaiting Finalization', count: tabCounts.awaiting, badgeColor: 'amber' },
    { key: 'finalized', label: 'Finalized', count: tabCounts.finalized, badgeColor: 'green' },
  ];

  const columns = [
    { title: 'Project', dataIndex: 'projectName', key: 'projectName' },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <span className="status-badge status-blue">{category}</span>,
    },
    { title: 'Activity', dataIndex: 'activityName', key: 'activityName' },
    { title: 'SRS Reference', dataIndex: 'srsReference', key: 'srsReference' },
    {
      title: 'Requirement',
      dataIndex: 'requirement',
      key: 'requirement',
      render: (text) => (
        <span className="block max-w-xs truncate" title={text}>
          {text}
        </span>
      ),
    },
    {
      title: 'Tested Date',
      dataIndex: 'testedAt',
      key: 'testedAt',
      render: (value) => formatDate(value),
    },
    ...(activeTab === 'finalized'
      ? [
          {
            title: 'Finalized Date',
            dataIndex: 'finalizedAt',
            key: 'finalizedAt',
            render: (value) => formatDate(value),
          },
        ]
      : []),
    {
      title: 'Action',
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_, record) =>
        activeTab === 'awaiting' ? (
          <Button size="small" type="primary" onClick={() => setActiveRow(record)}>
            Finalize
          </Button>
        ) : (
          <span className="status-badge status-success">Finalized</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          tabs={['Awaiting Finalization', 'Finalized']}
          columns={['SNo', 'Project', 'Category', 'Activity', 'SRS Reference', 'Requirement', 'Tested Date', 'Action']}
        />
      ) : (
        <StatusTabsDataTable
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          columns={columns}
          data={tableData}
          rowKey="rowId"
          searchKeys={['projectName', 'activityName', 'srsReference', 'requirement']}
          searchPlaceholder="Search UAT results..."
          itemLabel="UAT results"
          emptyText="No UAT results awaiting finalization."
          filters={[
            { key: 'projectFilter', options: projectOptions, columnKey: 'projectName' },
            { key: 'category', options: RTM_PROJECT_CATEGORY_OPTIONS, columnKey: 'category' },
          ]}
        />
      )}

      <FinalizeUatModal open={Boolean(activeRow)} row={activeRow} onClose={handleCloseModal} />
    </div>
  );
}

export default FinalizeUatPage;
