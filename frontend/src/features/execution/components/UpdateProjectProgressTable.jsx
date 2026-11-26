import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Input, Pagination, Table } from 'antd';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { withSerialNumberColumn } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import {
  PROJECT_PROGRESS_CATEGORY_OPTIONS,
  PROJECT_PROGRESS_STATUS_OPTIONS,
  PROJECT_PROGRESS_TYPE_OPTIONS,
} from '../constants/filters';
import { enrichProgressProject } from '../utils/progressUtils';
import { UpdateProjectProgressModal } from './UpdateProjectProgressModal';

function getActionConfig(status) {
  if (status === 'Completed') {
    return { label: 'View', type: 'default', mode: 'view' };
  }
  return { label: 'Update', type: 'primary', mode: 'update' };
}

export function UpdateProjectProgressTable({
  projects,
  defaultStatus = 'all',
  preFilter = null,
  autoOpenProjectId = null,
}) {
  const [searchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalProject, setModalProject] = useState(null);
  const [modalMode, setModalMode] = useState('update');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeFilters, setActiveFilters] = useState({
    category: null,
    projectType: null,
    projectStatus: defaultStatus && defaultStatus !== 'all' ? [defaultStatus] : null,
  });

  const tableData = useMemo(() => {
    const mapped = projects.map(enrichProgressProject);
    return preFilter ? mapped.filter(preFilter) : mapped;
  }, [projects, preFilter]);

  const categoryFilterOptions = useMemo(
    () => PROJECT_PROGRESS_CATEGORY_OPTIONS.filter((option) => option.value !== 'all').map((option) => ({
      text: option.label,
      value: option.value,
    })),
    []
  );
  const typeFilterOptions = useMemo(
    () => PROJECT_PROGRESS_TYPE_OPTIONS.filter((option) => option.value !== 'all').map((option) => ({
      text: option.label,
      value: option.value,
    })),
    []
  );
  const statusFilterOptions = useMemo(
    () => PROJECT_PROGRESS_STATUS_OPTIONS.filter((option) => option.value !== 'all').map((option) => ({
      text: option.label,
      value: option.value,
    })),
    []
  );

  const filteredData = useMemo(
    () =>
      tableData.filter((item) => {
        if (activeFilters.category?.length && !activeFilters.category.includes(item.category)) {
          return false;
        }
        if (activeFilters.projectType?.length && !activeFilters.projectType.includes(item.projectType)) {
          return false;
        }
        if (activeFilters.projectStatus?.length && !activeFilters.projectStatus.includes(item.projectStatus)) {
          return false;
        }
        if (search.trim()) {
          const query = search.trim().toLowerCase();
          const matches =
            item.projectName?.toLowerCase().includes(query) ||
            item.category?.toLowerCase().includes(query) ||
            item.projectType?.toLowerCase().includes(query);
          if (!matches) return false;
        }
        return true;
      }),
    [tableData, activeFilters, search]
  );

  const maxPage = Math.max(1, Math.ceil(filteredData.length / pageSize) || 1);
  const safePage = Math.min(currentPage, maxPage);
  const pagedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, safePage, pageSize]);

  const openModal = (record) => {
    const action = getActionConfig(record.projectStatus);
    setModalProject(record);
    setModalMode(action.mode);
    setModalOpen(true);
  };

  useEffect(() => {
    const projectId = autoOpenProjectId ?? searchParams.get('project');
    if (projectId && tableData.length > 0) {
      const project = tableData.find((item) => item.projectId === projectId);
      if (project) openModal(project);
    }
  }, [autoOpenProjectId, searchParams, tableData]);

  const baseColumns = useMemo(
    () => [
      {
        title: 'Project',
        dataIndex: 'projectName',
        key: 'projectName',
        width: 240,
        sorter: (a, b) => (a.projectName || '').localeCompare(b.projectName || ''),
        render: (name, record) => (
          <button
            type="button"
            className="block max-w-xs truncate text-left font-medium text-maroon hover:underline"
            onClick={() => openModal(record)}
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
        render: (category) => <span className="status-badge status-blue">{category}</span>,
      },
      {
        title: 'Project Type',
        dataIndex: 'projectType',
        key: 'projectType',
        width: 170,
        filters: typeFilterOptions,
        filteredValue: activeFilters.projectType,
        onFilter: (value, record) => record.projectType === value,
        render: (value) => <span className="status-badge status-neutral">{value || '—'}</span>,
      },
      {
        title: 'Status',
        dataIndex: 'projectStatus',
        key: 'projectStatus',
        width: 140,
        filters: statusFilterOptions,
        filteredValue: activeFilters.projectStatus,
        onFilter: (value, record) => record.projectStatus === value,
        render: (value) => <StatusBadge status={value} />,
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
          const action = getActionConfig(record.projectStatus);
          return (
            <Button size="small" type={action.type} onClick={() => openModal(record)}>
              {action.label}
            </Button>
          );
        },
      },
    ],
    [categoryFilterOptions, typeFilterOptions, statusFilterOptions, activeFilters]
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
        <Input
          allowClear
          suffix={<Search className="h-4 w-4 text-ink-muted" />}
          placeholder="Search projects..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setCurrentPage(1);
          }}
          className="max-w-md"
        />

        <div className="data-table-panel min-w-0 w-full overflow-hidden bg-surface border border-line rounded-md">
          <Table
            rowKey="projectId"
            columns={tableColumns}
            dataSource={pagedData}
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            onChange={(_pagination, filters) => {
              setActiveFilters({
                category: filters.category || null,
                projectType: filters.projectType || null,
                projectStatus: filters.projectStatus || null,
              });
              setCurrentPage(1);
            }}
            locale={{ emptyText: <Empty description="No projects found." /> }}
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
            showTotal={(total) => `Total ${total} projects`}
          />
        </div>
      </div>

      <UpdateProjectProgressModal
        open={modalOpen}
        project={modalProject}
        mode={modalMode}
        onClose={() => {
          setModalOpen(false);
          setModalProject(null);
        }}
      />
    </>
  );
}

export default UpdateProjectProgressTable;
