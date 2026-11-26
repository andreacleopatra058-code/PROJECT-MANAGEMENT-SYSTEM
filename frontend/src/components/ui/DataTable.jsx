import { useEffect, useMemo, useState } from 'react';
import { Empty, Input, Table } from 'antd';
import { Search } from 'lucide-react';

const SERIAL_COLUMN_KEY = '__sn';

function toAntdFilters(options = []) {
  return options
    .filter((option) => option.value !== 'all')
    .map((option) => ({ text: option.label, value: option.value }));
}

function resolveFilterColumnKey(filter) {
  if (filter.columnKey) return filter.columnKey;
  if (filter.key === 'projectFilter') return 'projectName';
  if (/Filter$/i.test(filter.key)) return filter.key.replace(/Filter$/i, '');
  return filter.key;
}

function columnMatchesFilter(column, filter) {
  const target = resolveFilterColumnKey(filter);
  return (
    column.key === target ||
    column.dataIndex === target ||
    column.key === filter.key ||
    column.dataIndex === filter.key
  );
}

function defaultSorter(dataIndex) {
  return (a, b) => {
    const left = a?.[dataIndex];
    const right = b?.[dataIndex];

    if (typeof left === 'number' && typeof right === 'number') {
      return left - right;
    }

    return String(left ?? '').localeCompare(String(right ?? ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  };
}

const DEFAULT_COLUMN_WIDTH = 160;
const ACTIONS_COLUMN_WIDTH = 120;

function getDefaultColumnWidth(column) {
  if (column.key === 'actions') return ACTIONS_COLUMN_WIDTH;
  if (column.dataIndex === 'email' || column.key === 'email') return 220;
  if (column.dataIndex === 'projectName' || column.key === 'projectName') return 200;
  if (column.dataIndex === 'name' || column.key === 'name') return 180;
  return DEFAULT_COLUMN_WIDTH;
}

function getFluidColumnKey(columns) {
  const unfixed = columns.filter((column) => {
    const { fixed, key } = column;
    return (
      key !== 'actions' &&
      fixed !== 'left' &&
      fixed !== 'right' &&
      fixed !== 'start' &&
      fixed !== 'end'
    );
  });

  return unfixed.find((column) => column.width == null)?.key ?? unfixed[0]?.key;
}

function enhanceColumnsWithFilterSort(columns, tableFilters) {
  const fluidColumnKey = getFluidColumnKey(columns);

  return columns.map((column) => {
    const next = { ...column };
    const matchingFilter = tableFilters?.find((filter) => columnMatchesFilter(column, filter));

    if (matchingFilter && !next.filters) {
      const antdFilters = toAntdFilters(matchingFilter.options);
      const filterField = matchingFilter.filterField ?? matchingFilter.key;
      next.filters = antdFilters;
      next.onFilter =
        next.onFilter ?? ((value, record) => record[filterField] === value);
      next.filterSearch = antdFilters.length > 8;

      if (
        matchingFilter.defaultValue &&
        matchingFilter.defaultValue !== 'all' &&
        next.defaultFilteredValue === undefined
      ) {
        next.defaultFilteredValue = [matchingFilter.defaultValue];
      }
    }

    if (next.dataIndex && next.sorter === undefined && next.key !== SERIAL_COLUMN_KEY) {
      next.sorter = defaultSorter(next.dataIndex);
    }

    if (next.key === 'actions') {
      next.fixed = next.fixed ?? 'right';
      next.width = next.width ?? ACTIONS_COLUMN_WIDTH;
      next.align = next.align ?? 'center';
      next.className = [next.className, 'data-table-actions'].filter(Boolean).join(' ');
      next.ellipsis = false;
    } else if (next.key !== fluidColumnKey && next.width === undefined) {
      next.width = getDefaultColumnWidth(next);
    }

    return next;
  });
}

function resolveSorterCompare(column) {
  if (!column?.sorter) return null;
  if (typeof column.sorter === 'function') return column.sorter;
  if (typeof column.sorter.compare === 'function') return column.sorter.compare;
  if (column.dataIndex) return defaultSorter(column.dataIndex);
  return null;
}

function applyColumnFilters(data, columns, activeFilters = {}) {
  return data.filter((record) =>
    columns.every((column) => {
      const selected = activeFilters[column.key];
      if (!selected?.length || !column.onFilter) return true;
      return selected.some((value) => column.onFilter(value, record));
    })
  );
}

function applyColumnSort(data, columns, sorter = {}) {
  if (!sorter?.columnKey || !sorter.order) return data;

  const column = columns.find((item) => item.key === sorter.columnKey);
  const compare = resolveSorterCompare(column);
  if (!compare) return data;

  const sorted = [...data].sort(compare);
  return sorter.order === 'descend' ? sorted.reverse() : sorted;
}

export { enhanceColumnsWithFilterSort, applyColumnFilters, applyColumnSort };

export function buildSerialNumberColumn({ currentPage = 1, pageSize = 10 } = {}) {
  return {
    title: 'SN',
    key: SERIAL_COLUMN_KEY,
    width: 56,
    align: 'center',
    fixed: 'left',
    ellipsis: false,
    className: 'text-ink-muted tabular-nums',
    render: (_, __, index) => (currentPage - 1) * pageSize + index + 1,
  };
}

export function withSerialNumberColumn(columns, options = {}) {
  if (options.showSerialNumber === false) {
    return columns;
  }

  return [buildSerialNumberColumn(options), ...columns];
}

export function DataTable({
  columns,
  data = [],
  rowKey = 'id',
  searchPlaceholder = 'Search...',
  searchKeys = [],
  filters = null,
  action = null,
  onRowClick,
  pageSize = 10,
  emptyText = 'No Records Found.',
  showSearch = true,
  showSerialNumber = true,
}) {
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const searchedData = useMemo(() => {
    if (!search.trim() || searchKeys.length === 0) {
      return data;
    }

    const query = search.trim().toLowerCase();
    return data.filter((row) =>
      searchKeys.some((key) => String(row[key] ?? '').toLowerCase().includes(query))
    );
  }, [data, search, searchKeys]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, data.length]);

  const enhancedColumns = useMemo(
    () => enhanceColumnsWithFilterSort(columns, filters),
    [columns, filters]
  );

  const tableColumns = useMemo(
    () => withSerialNumberColumn(enhancedColumns, { showSerialNumber, currentPage, pageSize }),
    [enhancedColumns, showSerialNumber, currentPage, pageSize]
  );

  const hasToolbar = showSearch || action;

  return (
    <div className="min-w-0 w-full space-y-3">
      {hasToolbar && (
        <div className="data-table-toolbar flex items-center justify-between gap-4">
          {showSearch ? (
            <Input
              allowClear
              suffix={<Search className="h-4 w-4 text-ink-muted" />}
              placeholder={searchPlaceholder}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="max-w-md"
            />
          ) : (
            <span />
          )}
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      )}

      <div className="data-table-panel min-w-0 w-full overflow-hidden bg-surface border border-line rounded-md">
        <Table
          rowKey={rowKey}
          columns={tableColumns}
          dataSource={searchedData}
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={{
            pageSize,
            showSizeChanger: false,
            current: currentPage,
            onChange: (page) => setCurrentPage(page),
          }}
          locale={{ emptyText: <Empty description={emptyText} /> }}
          onChange={(pagination) => {
            setCurrentPage(pagination.current);
          }}
          onRow={
            onRowClick
              ? (record) => ({
                  onClick: () => onRowClick(record),
                  className: 'cursor-pointer',
                })
              : undefined
          }
        />
      </div>
    </div>
  );
}

export default DataTable;
