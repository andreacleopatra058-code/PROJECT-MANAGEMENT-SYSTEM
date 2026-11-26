import { useEffect, useMemo, useState } from 'react';
import { Alert } from 'antd';
import { DataTable } from '../../../components/ui/DataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { fetchProjectsPage } from '../../shared/api/workflowProjectsApi';
import { formatDate } from '../../../utils/dates';

export function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchProjectsPage()
      .then((items) => {
        if (active) setProjects(items);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Failed To Load Projects.');
      })
      .finally(() => {
        if (active) setStatus('succeeded');
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo(
    () =>
      projects.map((project) => ({
        ...project,
        id: project.project_id ?? project.id,
        projectName: project.name ?? project.project_name ?? 'Untitled Project',
        projectType: project.project_type ?? project.projectType ?? '—',
        planStatus: project.implementation_plan_status ?? '—',
        rtmStatus: project.rtm_status ?? '—',
        updatedAt: project.updated_at ?? null,
      })),
    [projects]
  );

  const columns = [
    { title: 'Project', dataIndex: 'projectName', key: 'projectName' },
    { title: 'Category', dataIndex: 'category', key: 'category' },
    { title: 'Project Type', dataIndex: 'projectType', key: 'projectType' },
    { title: 'Phase', dataIndex: 'phase', key: 'phase', render: (value) => <StatusBadge status={value} /> },
    { title: 'Plan Status', dataIndex: 'planStatus', key: 'planStatus', render: (value) => <StatusBadge status={value} /> },
    { title: 'RTM Status', dataIndex: 'rtmStatus', key: 'rtmStatus', render: (value) => <StatusBadge status={value} /> },
    { title: 'Last Updated', dataIndex: 'updatedAt', key: 'updatedAt', render: formatDate },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}
      {status === 'loading' ? (
        <PageTableSkeleton columns={['SNo', 'Project', 'Category', 'Project Type', 'Phase', 'Plan Status', 'RTM Status', 'Last Updated']} />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          rowKey="id"
          showSerialNumber
          searchKeys={['projectName', 'category', 'projectType', 'phase', 'planStatus', 'rtmStatus']}
          searchPlaceholder="Search projects..."
          emptyText="No projects found."
        />
      )}
    </div>
  );
}

export default ProjectsPage;
