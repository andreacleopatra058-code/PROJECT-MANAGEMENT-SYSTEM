import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { DataTable } from '../../../components/ui/DataTable';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ViewProjectModal } from './ViewProjectModal';

export const MY_PROJECTS_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Not Started', value: 'Not Started' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'Blocked', value: 'Blocked' },
];

export const MY_PROJECTS_CATEGORY_OPTIONS = [
  { label: 'All Categories', value: 'all' },
  { label: 'System', value: 'System' },
  { label: 'Infrastructure', value: 'Infrastructure' },
  { label: 'Security', value: 'Security' },
];

export function MyProjectsTable({
  items,
  defaultStatus = 'all',
  preFilter = null,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);

  const tableData = useMemo(() => {
    if (!preFilter) return items;
    return items.filter(preFilter);
  }, [items, preFilter]);

  const openViewModal = (projectId) => {
    setSelectedProjectId(projectId);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedProjectId(null);
  };

  const columns = [
    {
      title: 'Project Name',
      dataIndex: 'projectName',
      key: 'projectName',
      render: (name) => <span className="font-medium text-ink">{name}</span>,
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <span className="status-badge status-blue">{category}</span>,
    },
    {
      title: 'Registered By',
      dataIndex: 'registeredBy',
      key: 'registeredBy',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Overall Progress',
      dataIndex: 'overallProgress',
      key: 'overallProgress',
      render: (value) => <ProgressBar value={value} />,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Button size="small" type="primary" onClick={() => openViewModal(record.id)}>
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={tableData}
        rowKey="id"
        searchKeys={['projectName', 'category', 'registeredBy']}
        searchPlaceholder="Search Projects..."
        filters={[
          { key: 'status', options: MY_PROJECTS_STATUS_OPTIONS, defaultValue: defaultStatus },
          { key: 'category', options: MY_PROJECTS_CATEGORY_OPTIONS },
        ]}
      />

      <ViewProjectModal
        open={modalOpen}
        projectId={selectedProjectId}
        onClose={handleCloseModal}
      />
    </>
  );
}

export default MyProjectsTable;
