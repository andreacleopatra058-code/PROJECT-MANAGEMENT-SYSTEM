import { Skeleton, Table, Tabs } from 'antd';

export function SkeletonBar({ width = 80, height = 14 }) {
  return (
    <Skeleton.Input
      active
      size="small"
      style={{ width, minWidth: width, height }}
    />
  );
}

function defaultColumnWidth(title) {
  if (title === 'SNo') return 70;
  if (title === 'Action' || title === 'Actions') return 120;
  if (title === 'Project' || title === 'Project Name') return 240;
  if (title === 'Category') return 140;
  if (title === 'Activity') return 200;
  if (title === 'Email') return 220;
  if (title === 'Implementation Plan Status') return 210;
  if (
    title === 'Last Updated' ||
    title === 'Date Registered' ||
    title === 'Date Completed' ||
    title === 'Date'
  ) {
    return 140;
  }
  return 160;
}

function defaultBarWidth(title, columnWidth) {
  if (title === 'SNo') return 20;
  return Math.min(180, Math.max(56, Math.round(columnWidth * 0.7)));
}

function normalizeColumns(columns) {
  return columns.map((column, index) => {
    const title = typeof column === 'string' ? column : column.title;
    const width = (typeof column === 'object' && column.width) || defaultColumnWidth(title);
    const isAction = title === 'Action' || title === 'Actions';
    const isSerial = title === 'SNo';

    return {
      title,
      key: `skeleton-${index}`,
      width,
      align: isAction || isSerial ? 'center' : undefined,
      className: isAction ? 'data-table-actions' : undefined,
      render: () =>
        isAction ? (
          <Skeleton.Button active size="small" style={{ width: 64, minWidth: 64 }} />
        ) : (
          <SkeletonBar width={defaultBarWidth(title, width)} />
        ),
    };
  });
}

function PaginationSkeleton({ align = 'end' }) {
  return (
    <div
      className={`status-tabs-pagination flex items-center gap-2 ${
        align === 'between' ? 'justify-between' : 'justify-end'
      }`}
    >
      <SkeletonBar width={110} />
      <div className="flex items-center gap-2">
        <Skeleton.Button active size="small" />
        <Skeleton.Button active size="small" />
        <Skeleton.Button active size="small" />
      </div>
    </div>
  );
}

function SkeletonTable({ columns, rowCount, bordered = true, showPagination = false }) {
  const dataSource = Array.from({ length: rowCount }, (_, index) => ({
    key: `page-table-skeleton-${index}`,
  }));

  return (
    <div
      className={`data-table-panel min-w-0 w-full overflow-hidden ${
        bordered ? 'bg-surface border border-line rounded-md' : ''
      }`}
    >
      <Table
        rowKey="key"
        columns={columns}
        dataSource={dataSource}
        size="middle"
        scroll={{ x: 'max-content' }}
        pagination={false}
      />
      {showPagination ? (
        <div className="flex justify-end px-4 py-3 border-t border-line">
          <div className="flex items-center gap-2">
            <Skeleton.Button active size="small" />
            <Skeleton.Button active size="small" />
            <Skeleton.Button active size="small" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PageTableSkeleton({
  columns,
  tabs = null,
  showSearch = true,
  showActionButton = false,
  pagination = 'outside',
  rowCount = 8,
}) {
  const tableColumns = normalizeColumns(columns);

  const toolbar =
    showSearch || showActionButton ? (
      <div className="flex items-center justify-between gap-4">
        {showSearch ? (
          <Skeleton.Input active style={{ width: 320, maxWidth: '100%', height: 32 }} />
        ) : (
          <span />
        )}
        {showActionButton ? (
          <Skeleton.Button active style={{ width: 118, height: 32 }} />
        ) : null}
      </div>
    ) : null;

  if (tabs?.length) {
    return (
      <div className="status-tabs-data-table min-w-0 w-full">
        <Tabs
          type="card"
          items={tabs.map((label, index) => ({
            key: String(index),
            label: (
              <span className="status-tabs-label inline-flex items-center gap-2">
                <span>{label}</span>
                <Skeleton.Avatar active size={22} shape="circle" />
              </span>
            ),
          }))}
          className="status-tabs-bar"
          indicator={{ size: 0 }}
        />
        <div className="status-tabs-panel">
          {showSearch ? (
            <Skeleton.Input active style={{ width: 280, maxWidth: '100%', height: 32 }} />
          ) : null}
          <SkeletonTable columns={tableColumns} rowCount={rowCount} bordered={false} />
          {pagination === 'outside' ? <PaginationSkeleton /> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 min-w-0 w-full">
      {toolbar}
      <SkeletonTable
        columns={tableColumns}
        rowCount={rowCount}
        showPagination={pagination === 'inside'}
      />
      {pagination === 'outside' ? <PaginationSkeleton align="between" /> : null}
    </div>
  );
}

export default PageTableSkeleton;
