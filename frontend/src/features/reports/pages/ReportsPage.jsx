import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Modal } from 'antd';
import { FileText } from 'lucide-react';
import { DataTable } from '../../../components/ui/DataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { fetchProjectsPage } from '../../shared/api/workflowProjectsApi';
import { ReportDownloadRow } from '../../shared/components/ReportDownloadRow';
import { formatDate } from '../../../utils/dates';

export function ReportsPage() {
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [activeProject, setActiveProject] = useState(null);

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
        updatedAt: project.updated_at ?? null,
      })),
    [projects]
  );

  const columns = [
    { title: 'Project', dataIndex: 'projectName', key: 'projectName' },
    { title: 'Category', dataIndex: 'category', key: 'category' },
    { title: 'Project Type', dataIndex: 'projectType', key: 'projectType' },
    { title: 'Phase', dataIndex: 'phase', key: 'phase', render: (value) => <StatusBadge status={value} /> },
    { title: 'Last Updated', dataIndex: 'updatedAt', key: 'updatedAt', render: formatDate },
    {
      title: 'Action',
      key: 'actions',
      width: 140,
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          type="primary"
          icon={<FileText className="h-3.5 w-3.5" />}
          onClick={() => setActiveProject(record)}
        >
          Download
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}
      {status === 'loading' ? (
        <PageTableSkeleton columns={['SNo', 'Project', 'Category', 'Project Type', 'Phase', 'Last Updated', 'Action']} />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          rowKey="id"
          showSerialNumber
          searchKeys={['projectName', 'category', 'projectType', 'phase']}
          searchPlaceholder="Search projects..."
          emptyText="No projects found."
        />
      )}

      <Modal
        open={Boolean(activeProject)}
        title={activeProject ? `Download Reports — ${activeProject.projectName}` : 'Download Reports'}
        onCancel={() => setActiveProject(null)}
        footer={null}
        destroyOnClose
      >
        {activeProject && (
          <div className="space-y-3">
            <ReportDownloadRow
              label="Progress Report"
              projectId={activeProject.id}
              projectName={activeProject.projectName}
              reportType="progress"
            />
            <ReportDownloadRow
              label="Final Project Report"
              projectId={activeProject.id}
              projectName={activeProject.projectName}
              reportType="final"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}

export default ReportsPage;
