import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { StatusTabsDataTable } from '../../../components/ui/StatusTabsDataTable';
import { usePersistentTab } from '../../../hooks/usePersistentTab';
import { RTM_PROJECT_CATEGORY_OPTIONS } from '../constants/filters';
import { ReviewRtmModal } from './ReviewRtmModal';

const PENDING_RTM_STATUSES = ['Pending Review', 'Awaiting Review', 'Draft', 'Pending Approval'];

function resolveInitialTab(defaultRtmStatus) {
  if (!defaultRtmStatus || defaultRtmStatus === 'all') return 'pending';
  if (PENDING_RTM_STATUSES.includes(defaultRtmStatus) || defaultRtmStatus === 'Pending Review') {
    return 'pending';
  }
  if (defaultRtmStatus === 'Returned') return 'returned';
  if (defaultRtmStatus === 'Approved') return 'approved';
  return 'pending';
}

function normalizeReviewerStatus(status) {
  return status ?? 'Awaiting Review';
}

function matchesRtmTab(status, tabKey) {
  const normalized = normalizeReviewerStatus(status);
  if (tabKey === 'pending') return PENDING_RTM_STATUSES.includes(normalized);
  if (tabKey === 'returned') return normalized === 'Returned';
  if (tabKey === 'approved') return normalized === 'Approved';
  return false;
}

function getRtmAction(tabKey) {
  if (tabKey === 'approved') {
    return { label: 'View' };
  }
  return { label: tabKey === 'pending' ? 'Review' : 'View' };
}

function openReviewModal(row, setModalRow, setModalOpen) {
  setModalRow(row);
  setModalOpen(true);
}

export function ApproveRtmProjectsTable({
  projects,
  defaultRtmStatus = 'all',
  preFilter = null,
  autoOpenProjectId = null,
  onRefresh,
}) {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = usePersistentTab({
    validValues: ['pending', 'returned', 'approved'],
    fallback: 'pending',
    fallbackFromParams: () => resolveInitialTab(defaultRtmStatus),
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalRow, setModalRow] = useState(null);
  const didAutoOpen = useRef(false);

  const baseData = useMemo(() => {
    const mapped = projects.map((project) => ({
      ...project,
      reviewerRtmStatus: normalizeReviewerStatus(project.reviewerRtmStatus),
    }));
    const filtered = preFilter ? mapped.filter(preFilter) : mapped;
    return filtered.filter((row) => {
      const status = row.reviewerRtmStatus;
      return (
        PENDING_RTM_STATUSES.includes(status) ||
        status === 'Returned' ||
        status === 'Approved'
      );
    });
  }, [projects, preFilter]);

  const tabCounts = useMemo(
    () => ({
      pending: baseData.filter((row) => PENDING_RTM_STATUSES.includes(row.reviewerRtmStatus))
        .length,
      returned: baseData.filter((row) => row.reviewerRtmStatus === 'Returned').length,
      approved: baseData.filter((row) => row.reviewerRtmStatus === 'Approved').length,
    }),
    [baseData]
  );

  const projectOptions = useMemo(
    () => [
      { label: 'All Projects', value: 'all' },
      ...Array.from(
        new Map(baseData.map((row) => [row.projectId, row.projectName])).entries()
      ).map(([value, label]) => ({ label, value })),
    ],
    [baseData]
  );

  const tableData = useMemo(
    () =>
      baseData
        .filter((row) => matchesRtmTab(row.reviewerRtmStatus, activeTab))
        .map((row) => ({
          ...row,
          projectFilter: row.projectId,
        })),
    [baseData, activeTab]
  );

  useEffect(() => {
    if (didAutoOpen.current) return;
    const projectId = autoOpenProjectId ?? searchParams.get('project');
    if (projectId && projects.length > 0) {
      const project = projects.find((item) => item.projectId === projectId);
      if (project) {
        didAutoOpen.current = true;
        openReviewModal(project, setModalRow, setModalOpen);
      }
    }
  }, [autoOpenProjectId, searchParams, projects]);

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalRow(null);
    onRefresh?.();
  };

  const tabs = [
    { key: 'pending', label: 'Pending Review', count: tabCounts.pending, badgeColor: 'amber' },
    { key: 'returned', label: 'Returned', count: tabCounts.returned, badgeColor: 'red' },
    { key: 'approved', label: 'Approved', count: tabCounts.approved, badgeColor: 'green' },
  ];

  const columns = [
    { title: 'Project', dataIndex: 'projectName', key: 'projectName' },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <span className="status-badge status-blue">{category}</span>,
    },
    {
      title: 'Activity',
      dataIndex: 'activityName',
      key: 'activityName',
    },
    {
      title: 'Planner',
      dataIndex: 'assignedPlanner',
      key: 'assignedPlanner',
    },
    {
      title: 'Action',
      key: 'actions',
      render: (_, record) => {
        const action = getRtmAction(activeTab);
        return (
          <Button
            type="primary"
            onClick={() => openReviewModal(record, setModalRow, setModalOpen)}
          >
            {action.label}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <StatusTabsDataTable
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        columns={columns}
        data={tableData}
        rowKey="rowId"
        searchKeys={['projectName', 'activityName', 'assignedPlanner', 'category']}
        searchPlaceholder="Search..."
        itemLabel="RTMs"
        filters={[
          {
            key: 'projectFilter',
            options: projectOptions,
            columnKey: 'projectName',
          },
          { key: 'category', options: RTM_PROJECT_CATEGORY_OPTIONS, columnKey: 'category' },
        ]}
      />

      <ReviewRtmModal
        open={modalOpen}
        projects={projects}
        initialRow={modalRow}
        onClose={handleCloseModal}
      />
    </>
  );
}

export default ApproveRtmProjectsTable;
