import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Input, Pagination, Table } from 'antd';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { withSerialNumberColumn } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { PreparePlanModal } from './PreparePlanModal';
import { formatDate } from '../../../utils/dates';

export const PP_PLAN_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Draft', value: 'Draft' },
  { label: 'Pending Review', value: 'Pending Review' },
  { label: 'Returned', value: 'Returned' },
  { label: 'Approved', value: 'Approved' },
];

export function planHasDueActivities(plan) {
  return (plan.activities ?? []).some(
    (activity) => !activity.document && activity.endDate <= '2026-03-31'
  );
}

function openPlanModal(plan, setModalPlan, setModalReadOnly, setModalOpen) {
  setModalPlan(plan);
  setModalReadOnly(['Pending Review', 'Submitted', 'Approved'].includes(plan.status));
  setModalOpen(true);
}

export function PpImplementationPlanTable({
  items,
  defaultStatus = 'all',
  preFilter = null,
  autoOpenProjectId = null,
}) {
  const [searchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPlan, setModalPlan] = useState(null);
  const [modalReadOnly, setModalReadOnly] = useState(false);

  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeFilters, setActiveFilters] = useState({
    category: null,
    projectType: null,
    status: defaultStatus && defaultStatus !== 'all' ? [defaultStatus] : null,
  });

  useEffect(() => {
    if (defaultStatus && defaultStatus !== 'all') {
      setActiveFilters((prev) => ({ ...prev, status: [defaultStatus] }));
    } else {
      setActiveFilters((prev) => ({ ...prev, status: null }));
    }
  }, [defaultStatus]);

  const categoryFilterOptions = useMemo(() => {
    const unique = Array.from(
      new Set(items.map((plan) => plan.category).filter(Boolean))
    ).sort();
    return unique.map((cat) => ({ text: cat, value: cat }));
  }, [items]);

  const typeFilterOptions = useMemo(() => {
    const unique = Array.from(
      new Set(items.map((plan) => plan.projectType).filter(Boolean))
    ).sort();
    return unique.map((t) => ({ text: t, value: t }));
  }, [items]);

  const statusFilterOptions = useMemo(
    () => [
      { text: 'Draft', value: 'Draft' },
      { text: 'Pending Review', value: 'Pending Review' },
      { text: 'Returned', value: 'Returned' },
      { text: 'Approved', value: 'Approved' },
    ],
    []
  );

  useEffect(() => {
    const projectId = autoOpenProjectId ?? searchParams.get('project');
    if (projectId && items.length > 0) {
      const plan = items.find((p) => p.projectId === projectId);
      if (plan) {
        openPlanModal(plan, setModalPlan, setModalReadOnly, setModalOpen);
      }
    }
  }, [autoOpenProjectId, searchParams, items]);

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalPlan(null);
    setModalReadOnly(false);
  };

  const handleCreate = () => {
    setModalPlan(null);
    setModalReadOnly(false);
    setModalOpen(true);
  };

  const filteredData = useMemo(() => {
    const base = preFilter ? items.filter(preFilter) : items;
    return base.filter((item) => {
      if (activeFilters.category?.length && !activeFilters.category.includes(item.category)) {
        return false;
      }
      if (activeFilters.projectType?.length && !activeFilters.projectType.includes(item.projectType)) {
        return false;
      }
      if (activeFilters.status?.length && !activeFilters.status.includes(item.status)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches =
          (item.projectName && item.projectName.toLowerCase().includes(q)) ||
          (item.category && item.category.toLowerCase().includes(q)) ||
          (item.projectType && item.projectType.toLowerCase().includes(q)) ||
          (item.status && item.status.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [items, preFilter, activeFilters, search]);

  const handleTableChange = (_pagination, filters) => {
    setActiveFilters({
      category: filters.category || null,
      projectType: filters.projectType || null,
      status: filters.status || null,
    });
    setCurrentPage(1);
  };

  const maxPage = Math.max(1, Math.ceil(filteredData.length / pageSize) || 1);
  const safePage = Math.min(currentPage, maxPage);

  const pagedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, safePage, pageSize]);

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
            onClick={() => openPlanModal(record, setModalPlan, setModalReadOnly, setModalOpen)}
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
        title: 'Project Type',
        dataIndex: 'projectType',
        key: 'projectType',
        width: 180,
        filters: typeFilterOptions,
        filteredValue: activeFilters.projectType,
        onFilter: (value, record) => record.projectType === value,
        sorter: (a, b) => (a.projectType || '').localeCompare(b.projectType || ''),
        render: (value) => (
          <span className="status-badge status-neutral">{value || '—'}</span>
        ),
      },
      {
        title: 'Plan Status',
        dataIndex: 'status',
        key: 'status',
        width: 160,
        filters: statusFilterOptions,
        filteredValue: activeFilters.status,
        onFilter: (value, record) => record.status === value,
        sorter: (a, b) => (a.status || '').localeCompare(b.status || ''),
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
          if (record.status === 'Draft') {
            return (
              <Button
                size="small"
                type="primary"
                onClick={() => openPlanModal(record, setModalPlan, setModalReadOnly, setModalOpen)}
              >
                Continue
              </Button>
            );
          }
          if (record.status === 'Returned') {
            return (
              <Button
                size="small"
                type="primary"
                onClick={() => openPlanModal(record, setModalPlan, setModalReadOnly, setModalOpen)}
              >
                Update
              </Button>
            );
          }
          return (
            <Button
              size="small"
              type="default"
              onClick={() => openPlanModal(record, setModalPlan, setModalReadOnly, setModalOpen)}
            >
              View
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
        {/* Toolbar: Search on the top left, Button on the top right */}
        <div className="flex items-center justify-between gap-4">
          <Input
            allowClear
            suffix={<Search className="h-4 w-4 text-ink-muted" />}
            placeholder="Search Plans..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="max-w-md"
          />

          <Button
            type="primary"
            onClick={handleCreate}
          >
            Prepare Implementation Plan
          </Button>
        </div>

        {/* Table styled with data-table-panel matching review plan */}
        <div className="data-table-panel min-w-0 w-full overflow-hidden bg-surface border border-line rounded-md">
          <Table
            rowKey="id"
            columns={tableColumns}
            dataSource={pagedData}
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            onChange={handleTableChange}
            locale={{ emptyText: <Empty description="No Plans Found." /> }}
          />
        </div>

        {/* Pagination outside table, flush below right-aligned, matching review plan */}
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
            showTotal={(total) => `Total ${total} plans`}
          />
        </div>
      </div>

      <PreparePlanModal
        open={modalOpen}
        plans={items}
        initialPlan={modalPlan}
        readOnly={modalReadOnly}
        onClose={handleCloseModal}
      />
    </>
  );
}

export default PpImplementationPlanTable;
