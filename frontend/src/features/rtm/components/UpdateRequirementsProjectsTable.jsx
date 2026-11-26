import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import {
  RTM_PROJECT_CATEGORY_OPTIONS,
  RTM_PROJECT_STATUS_OPTIONS,
  RTM_PROJECT_TYPE_OPTIONS,
} from '../constants/filters';
import { RtmActionMenu } from './RtmActionMenu';
import { UpdateRequirementsModal } from './UpdateRequirementsModal';

function openUpdateModal(project, setModalProject, setModalOpen) {
  setModalProject(project);
  setModalOpen(true);
}

export function UpdateRequirementsProjectsTable({
  projects,
  defaultCategory = 'all',
  defaultProjectType = 'all',
  defaultProjectStatus = 'all',
  autoOpenProjectId = null,
  onRefresh,
}) {
  const [searchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalProject, setModalProject] = useState(null);

  const tableData = useMemo(
    () =>
      projects
        .filter((project) => project.rtmStatus === 'Approved')
        .map((project) => ({
          ...project,
          categoryFilter: project.category,
          projectTypeFilter: project.projectType,
          projectStatusFilter: project.projectStatus,
        })),
    [projects]
  );

  useEffect(() => {
    const projectId = autoOpenProjectId ?? searchParams.get('project');
    if (projectId && tableData.length > 0) {
      const project = tableData.find((item) => item.projectId === projectId);
      if (project) {
        openUpdateModal(project, setModalProject, setModalOpen);
      }
    }
  }, [autoOpenProjectId, searchParams, tableData]);

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalProject(null);
    onRefresh?.();
  };

  const columns = [
    {
      title: 'Project Name',
      dataIndex: 'projectName',
      key: 'projectName',
      render: (name, record) => (
        <button
          type="button"
          className="block max-w-xs truncate text-left font-medium text-maroon hover:underline"
          onClick={() => openUpdateModal(record, setModalProject, setModalOpen)}
        >
          {name}
        </button>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <span className="status-badge status-blue">{category}</span>,
    },
    {
      title: 'Project Type',
      dataIndex: 'projectType',
      key: 'projectType',
      render: (value) => <span className="status-badge status-neutral">{value}</span>,
    },
    {
      title: 'Activity',
      dataIndex: 'projectActivity',
      key: 'projectActivity',
    },
    {
      title: 'Assigned Planner',
      dataIndex: 'assignedPlanner',
      key: 'assignedPlanner',
    },
    {
      title: 'Project Status',
      dataIndex: 'projectStatus',
      key: 'projectStatus',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Overall Implementation',
      dataIndex: 'overallImplementation',
      key: 'overallImplementation',
      render: (value) => <ProgressBar value={value} />,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <RtmActionMenu
          items={[
            {
              key: 'update',
              label: 'Update Requirements',
              onClick: () => openUpdateModal(record, setModalProject, setModalOpen),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={tableData}
        rowKey="projectId"
        searchKeys={['projectName', 'projectCode', 'projectActivity', 'assignedPlanner']}
        searchPlaceholder="Search Projects..."
        filters={[
          { key: 'categoryFilter', options: RTM_PROJECT_CATEGORY_OPTIONS, columnKey: 'category' },
          {
            key: 'projectTypeFilter',
            options: RTM_PROJECT_TYPE_OPTIONS,
            defaultValue: defaultProjectType,
            columnKey: 'projectType',
          },
          {
            key: 'projectStatusFilter',
            options: RTM_PROJECT_STATUS_OPTIONS,
            defaultValue: defaultProjectStatus,
            columnKey: 'projectStatus',
          },
        ]}
      />

      <UpdateRequirementsModal
        open={modalOpen}
        project={modalProject}
        onClose={handleCloseModal}
      />
    </>
  );
}

export default UpdateRequirementsProjectsTable;
