import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Input, Pagination, Table } from 'antd';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { withSerialNumberColumn } from '../../../components/ui/DataTable';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { formatDate } from '../../../utils/dates';
import { UpdateRtmModal } from './UpdateRtmModal';

function isImplementationComplete(progress) {
  return (progress ?? 0) >= 100;
}

function getActionButtonConfig(progress) {
  if (isImplementationComplete(progress)) {
    return { label: 'View', type: 'default', mode: 'view' };
  }
  return { label: 'Update', type: 'primary', mode: 'update' };
}

function openUpdateModal(row, setModalProject, setModalMode, setModalOpen) {
  const { mode } = getActionButtonConfig(row.overallImplementation);
  setModalProject(row);
  setModalMode(mode);
  setModalOpen(true);
}

export function UpdateRtmProjectsTable({
  projects,
  autoOpenProjectId = null,
  onRefresh,
}) {
  const [searchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalProject, setModalProject] = useState(null);
  const [modalMode, setModalMode] = useState('update');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeFilters, setActiveFilters] = useState({
    projectName: null,
    category: null,
  });

  const projectFilterOptions = useMemo(() => {
    return Array.from(
      new Map(
        projects
          .filter((row) => row.projectId && row.projectName)
          .map((row) => [row.projectId, row.projectName])
      ).entries()
    )
      .sort((left, right) => left[1].localeCompare(right[1]))
      .map(([value, text]) => ({ text, value }));
  }, [projects]);

  const categoryFilterOptions = useMemo(() => {
    const unique = Array.from(new Set(projects.map((row) => row.category).filter(Boolean))).sort();
    return unique.map((category) => ({ text: category, value: category }));
  }, [projects]);

  const filteredData = useMemo(
    () =>
      projects.filter((item) => {
        if (activeFilters.projectName?.length && !activeFilters.projectName.includes(item.projectId)) {
          return false;
        }
        if (activeFilters.category?.length && !activeFilters.category.includes(item.category)) {
          return false;
        }
        if (search.trim()) {
          const query = search.trim().toLowerCase();
          const matches =
            item.projectName?.toLowerCase().includes(query) ||
            item.activityName?.toLowerCase().includes(query) ||
            item.category?.toLowerCase().includes(query);
          if (!matches) return false;
        }
        return true;
      }),
    [projects, activeFilters, search]
  );

  const handleTableChange = (_pagination, filters) => {
    setActiveFilters({
      projectName: filters.projectName || null,
      category: filters.category || null,
    });
    setCurrentPage(1);
  };

  const maxPage = Math.max(1, Math.ceil(filteredData.length / pageSize) || 1);
  const safePage = Math.min(currentPage, maxPage);

  const pagedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, safePage, pageSize]);

  useEffect(() => {
    const projectId = autoOpenProjectId ?? searchParams.get('project');
    if (projectId && projects.length > 0) {
      const project = projects.find((item) => item.projectId === projectId);
      if (project) {
        openUpdateModal(project, setModalProject, setModalMode, setModalOpen);
      }
    }
  }, [autoOpenProjectId, searchParams, projects]);

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalProject(null);
    setModalMode('update');
    onRefresh?.();
  };

  const baseColumns = useMemo(
    () => [
      {
        title: 'Project',
        dataIndex: 'projectName',
        key: 'projectName',
        width: 240,
        filters: projectFilterOptions,
        filteredValue: activeFilters.projectName,
        onFilter: (value, record) => record.projectId === value,
        sorter: (a, b) => (a.projectName || '').localeCompare(b.projectName || ''),
        render: (name, record) => (
          <button
            type="button"
            className="block max-w-xs truncate text-left font-medium text-maroon hover:underline"
            onClick={() => openUpdateModal(record, setModalProject, setModalMode, setModalOpen)}
          >
            {name}
          </button>
        ),
      },
      {
        title: 'Category',
        dataIndex: 'category',
        key: 'category',
        width: 140,
        filters: categoryFilterOptions,
        filteredValue: activeFilters.category,
        onFilter: (value, record) => record.category === value,
        sorter: (a, b) => (a.category || '').localeCompare(b.category || ''),
        render: (category) => <span className="status-badge status-blue">{category}</span>,
      },
      {
        title: 'Activity',
        dataIndex: 'activityName',
        key: 'activityName',
        width: 200,
        sorter: (a, b) => (a.activityName || '').localeCompare(b.activityName || ''),
      },
      {
        title: 'Progress',
        dataIndex: 'overallImplementation',
        key: 'overallImplementation',
        width: 180,
        sorter: (a, b) => (a.overallImplementation ?? 0) - (b.overallImplementation ?? 0),
        render: (value) => <ProgressBar value={value ?? 0} />,
      },
      {
        title: 'Last Updated',
        dataIndex: 'lastUpdated',
        key: 'lastUpdated',
        width: 140,
        sorter: (a, b) => (a.lastUpdated || '').localeCompare(b.lastUpdated || ''),
        render: (value) => formatDate(value),
      },
      {
        title: 'Action',
        key: 'actions',
        width: 120,
        align: 'center',
        fixed: 'right',
        className: 'data-table-actions',
        render: (_, record) => {
          const buttonConfig = getActionButtonConfig(record.overallImplementation);
          return (
            <Button
              size="small"
              type={buttonConfig.type}
              onClick={() => openUpdateModal(record, setModalProject, setModalMode, setModalOpen)}
            >
              {buttonConfig.label}
            </Button>
          );
        },
      },
    ],
    [projectFilterOptions, categoryFilterOptions, activeFilters]
  );

  const tableColumns = useMemo(() => {
    const [serial, ...rest] = withSerialNumberColumn(baseColumns, {
      showSerialNumber: true,
      currentPage: safePage,
      pageSize,
    });
    return [{ ...serial, title: 'SNo', width: 70, align: 'center' }, ...rest];
  }, [baseColumns, safePage, pageSize]);

  return (
    <>
      <div className="space-y-3 min-w-0 w-full">
        <div className="flex items-center justify-between gap-4">
          <Input
            allowClear
            suffix={<Search className="h-4 w-4 text-ink-muted" />}
            placeholder="Search RTM records..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            className="max-w-md"
          />
        </div>

        <div className="data-table-panel min-w-0 w-full overflow-hidden bg-surface border border-line rounded-md">
          <Table
            rowKey="rowId"
            columns={tableColumns}
            dataSource={pagedData}
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            onChange={handleTableChange}
            locale={{ emptyText: <Empty description="No RTM records found." /> }}
          />
        </div>

        <div className="status-tabs-pagination">
          <Pagination
            current={safePage}
            pageSize={pageSize}
            total={filteredData.length}
            showSizeChanger
            pageSizeOptions={['10', '20', '50']}
            onChange={(page, nextSize) => {
              setCurrentPage(page);
              setPageSize(nextSize);
            }}
            showTotal={(total) => `Total ${total} RTMs`}
          />
        </div>
      </div>

      <UpdateRtmModal
        open={modalOpen}
        project={modalProject}
        mode={modalMode}
        onClose={handleCloseModal}
        onRefresh={onRefresh}
      />
    </>
  );
}

export default UpdateRtmProjectsTable;
