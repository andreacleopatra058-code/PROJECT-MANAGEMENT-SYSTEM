import { useEffect, useMemo, useState } from 'react';
import { Badge, Empty, Input, Pagination, Table, Tabs } from 'antd';
import { Search } from 'lucide-react';
import {
  applyColumnFilters,
  applyColumnSort,
  enhanceColumnsWithFilterSort,
  withSerialNumberColumn,
} from './DataTable';

const BADGE_COLORS = {
  amber: { backgroundColor: '#f59e0b', color: '#ffffff' },
  blue: { backgroundColor: '#2563eb', color: '#ffffff' },
  green: { backgroundColor: '#068737', color: '#ffffff' },
  red: { backgroundColor: '#dc2626', color: '#ffffff' },
};

function TabLabel({ label, count, badgeColor = 'amber' }) {
  const colors = BADGE_COLORS[badgeColor] ?? BADGE_COLORS.amber;

  return (
    <span className="status-tabs-label inline-flex items-center gap-2">
      <span>{label}</span>
      <Badge
        count={count}
        showZero
        overflowCount={999}
        style={{
          ...colors,
          boxShadow: 'none',
          fontWeight: 600,
          minWidth: 22,
          height: 22,
          lineHeight: '22px',
          borderRadius: 999,
        }}
      />
    </span>
  );
}

/**
 * Review-queue layout: card status tabs with count badges, search, maroon table header,
 * and pagination outside the table (right-aligned with total text).
 */
export function StatusTabsDataTable({
  tabs = [],
  activeTab,
  onTabChange,
  columns,
  data = [],
  rowKey = 'id',
  searchKeys = [],
  searchPlaceholder = 'Search...',
  itemLabel = 'items',
  pageSize: initialPageSize = 10,
  emptyText = 'No Records Found.',
  showSerialNumber = true,
  serialTitle = 'SNo',
  filters = null,
}) {
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [activeFilters, setActiveFilters] = useState({});
  const [activeSorter, setActiveSorter] = useState({});

  const searchedData = useMemo(() => {
    if (!search.trim() || searchKeys.length === 0) {
      return data;
    }

    const query = search.trim().toLowerCase();
    return data.filter((row) =>
      searchKeys.some((key) => String(row[key] ?? '').toLowerCase().includes(query))
    );
  }, [data, search, searchKeys]);

  const enhancedColumns = useMemo(
    () => enhanceColumnsWithFilterSort(columns, filters),
    [columns, filters]
  );

  const filteredSortedData = useMemo(() => {
    const filtered = applyColumnFilters(searchedData, enhancedColumns, activeFilters);
    return applyColumnSort(filtered, enhancedColumns, activeSorter);
  }, [searchedData, enhancedColumns, activeFilters, activeSorter]);

  const maxPage = Math.max(1, Math.ceil(filteredSortedData.length / pageSize) || 1);
  const safePage = Math.min(currentPage, maxPage);

  const pagedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSortedData.slice(start, start + pageSize);
  }, [filteredSortedData, safePage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, data.length, activeTab]);

  const tableColumns = useMemo(() => {
    const enhanced = enhancedColumns.map((column) => {
      const next = { ...column };
      if (next.key === 'actions') {
        next.fixed = next.fixed ?? 'right';
        next.width = next.width ?? 120;
        next.align = next.align ?? 'center';
        next.className = [next.className, 'data-table-actions'].filter(Boolean).join(' ');
        next.ellipsis = false;
      } else if (next.width === undefined) {
        if (next.dataIndex === 'projectName' || next.key === 'projectName') {
          next.width = 220;
        } else if (next.key === 'category' || next.dataIndex === 'category') {
          next.width = 140;
        } else {
          next.width = 160;
        }
      }

      if (next.filters) {
        next.filteredValue = activeFilters[next.key] ?? null;
      }
      if (next.sorter) {
        next.sortOrder = activeSorter.columnKey === next.key ? activeSorter.order : null;
      }

      return next;
    });

    if (!showSerialNumber) return enhanced;

    const [serial, ...rest] = withSerialNumberColumn(enhanced, {
      showSerialNumber: true,
      currentPage: safePage,
      pageSize,
    });

    return [{ ...serial, title: serialTitle }, ...rest];
  }, [enhancedColumns, showSerialNumber, serialTitle, safePage, pageSize, activeFilters, activeSorter]);

  const tabItems = tabs.map((tab) => ({
    key: tab.key,
    label: (
      <TabLabel label={tab.label} count={tab.count ?? 0} badgeColor={tab.badgeColor} />
    ),
  }));

  const handleTabChange = (key) => {
    setCurrentPage(1);
    setActiveFilters({});
    setActiveSorter({});
    onTabChange?.(key);
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setCurrentPage(1);
  };

  const handleTableChange = (_pagination, filters, sorter) => {
    setActiveFilters(filters);
    setActiveSorter(Array.isArray(sorter) ? sorter[0] ?? {} : sorter ?? {});
    setCurrentPage(1);
  };

  return (
    <div className="status-tabs-data-table min-w-0 w-full">
      <Tabs
        type="card"
        activeKey={activeTab}
        onChange={handleTabChange}
        items={tabItems}
        className="status-tabs-bar"
        indicator={{ size: 0 }}
      />

      <div className="status-tabs-panel">
        <Input
          allowClear
          suffix={<Search className="h-4 w-4 text-ink-muted" />}
          placeholder={searchPlaceholder}
          value={search}
          onChange={handleSearchChange}
          className="status-tabs-search"
        />

        <div className="data-table-panel min-w-0 w-full">
          <Table
            rowKey={rowKey}
            columns={tableColumns}
            dataSource={pagedData}
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            onChange={handleTableChange}
            locale={{ emptyText: <Empty description={emptyText} /> }}
          />
        </div>

        <div className="status-tabs-pagination">
          <Pagination
            current={safePage}
            pageSize={pageSize}
            total={filteredSortedData.length}
            showSizeChanger
            pageSizeOptions={['10', '20', '50']}
            onChange={(page, nextSize) => {
              setCurrentPage(page);
              setPageSize(nextSize);
            }}
            showTotal={(count) => `Total ${count} ${itemLabel} pending your action`}
          />
        </div>
      </div>
    </div>
  );
}

export default StatusTabsDataTable;
