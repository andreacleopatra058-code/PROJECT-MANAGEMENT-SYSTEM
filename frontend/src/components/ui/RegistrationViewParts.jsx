import { useMemo, useState, Children, isValidElement } from 'react';
import { Alert, Badge, Button, Empty, Input, Pagination, Table, Tabs, Timeline } from 'antd';
import {
  FileTextOutlined,
  EyeOutlined,
  FileOutlined,
} from '@ant-design/icons';
import { StatusBadge } from './StatusBadge';
import { formatDate } from '../../utils/dates';

export function DetailRow({ label, children, span = 1 }) {
  return (
    <div className="view-detail-field" style={span > 1 ? { gridColumn: `span ${span}` } : undefined}>
      <span className="view-detail-label">{label}</span>
      <span className="view-detail-value">{children ?? '—'}</span>
    </div>
  );
}
DetailRow.__kind = 'DetailRow';
DetailRow.displayName = 'DetailRow';

function isDetailRowElement(child) {
  return (
    isValidElement(child) &&
    (child.type === DetailRow ||
      child.type?.__kind === 'DetailRow' ||
      child.type?.displayName === 'DetailRow')
  );
}

export function DetailGroup({ title, children, extra = null, status = null, column = 3 }) {
  const childList = Children.toArray(children);
  const descriptionItems = childList.filter(isDetailRowElement);
  const otherContent = childList.filter((child) => !isDetailRowElement(child));

  return (
    <section className="view-detail-card">
      <div className="view-detail-card-header">
        <h4 className="view-detail-card-title">{title}</h4>
        <div className="view-detail-card-header-right">
          {status ? <StatusBadge status={status} /> : null}
          {extra ? <div className="view-detail-card-extra">{extra}</div> : null}
        </div>
      </div>
      <div className="view-detail-card-body">
        {descriptionItems.length > 0 ? (
          <div
            className="view-detail-grid"
            style={{ '--detail-cols': String(column) }}
          >
            {descriptionItems}
          </div>
        ) : null}
        {otherContent}
      </div>
    </section>
  );
}

/**
 * Table for use inside view modals — same shadow/header design as the main data tables,
 * horizontal scroll enabled, max 5 rows with external pagination matching the screenshot style.
 */
export function ViewModalTable({
  columns,
  data = [],
  rowKey = 'id',
  emptyText = 'No records found.',
  pageSize: initialPageSize = 5,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const maxPage = Math.max(1, Math.ceil(data.length / pageSize));
  const safePage = Math.min(currentPage, maxPage);
  const pagedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, safePage, pageSize]);

  return (
    <div className="view-modal-table-wrap">
      <div className="data-table-panel">
        <Table
          rowKey={rowKey}
          columns={columns}
          dataSource={pagedData}
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <Empty description={emptyText} /> }}
        />
      </div>
      <div className="status-tabs-pagination">
        <Pagination
          current={safePage}
          pageSize={pageSize}
          total={data.length}
          showSizeChanger
          pageSizeOptions={['5', '10', '20']}
          onChange={(page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          }}
          showTotal={(total) => `Total ${total} ${total === 1 ? 'record' : 'records'}`}
        />
      </div>
    </div>
  );
}

function minuteCode(indexFromEnd) {
  return `M${indexFromEnd}`;
}

export function MinuteCard({ minute, code }) {
  const statusLabel = String(minute.status ?? '').toLowerCase();

  return (
    <div className="view-minute-card">
      <div className="view-minute-card-header">
        <div className="view-minute-card-header-left">
          <span className="view-minute-code">{code}</span>
          <span className="view-minute-status-text">{statusLabel}</span>
        </div>
        <span className="view-minute-date">{formatDate(minute.date)}</span>
      </div>
      <div className="view-minute-card-body">
        <p className="view-minute-actor">
          {minute.name}
          {minute.role ? (
            <span className="view-minute-role"> ({minute.role})</span>
          ) : null}
        </p>
        {minute.comment ? (
          <p className="view-minute-comment">{minute.comment}</p>
        ) : null}
        <div className="view-minute-card-footer">
          <StatusBadge status={minute.status} />
        </div>
      </div>
    </div>
  );
}

export function MinutesPanel({ minutes = [] }) {
  const timelineItems = useMemo(() => {
    const total = minutes.length;
    return minutes.map((minute, index) => ({
      key: minute.id ?? `${minute.date}-${index}`,
      color: index === 0 ? 'blue' : index === total - 1 ? 'green' : 'gray',
      children: (
        <MinuteCard
          minute={minute}
          code={minuteCode(total - index)}
        />
      ),
    }));
  }, [minutes]);

  return (
    <aside className="view-minutes-panel">
      <div className="view-minutes-header">
        <span className="view-minutes-title">
          <FileTextOutlined />
          Minutes
        </span>
        <span className="view-minutes-count">
          {minutes.length} {minutes.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      <div className="view-minutes-scroll">
        {minutes.length === 0 ? (
          <span className="text-sm text-ink-muted">No activity recorded yet.</span>
        ) : (
          <Timeline items={timelineItems} />
        )}
      </div>
    </aside>
  );
}

function DocumentsTab({ documents = [], onViewDocument }) {
  const [selectedKey, setSelectedKey] = useState(documents[0]?.id ?? documents[0]?.key ?? null);

  const normalized = useMemo(
    () =>
      documents.map((doc, index) => ({
        ...doc,
        id: doc.id ?? doc.key ?? `doc-${index}`,
        label: doc.label ?? doc.name ?? `Document ${index + 1}`,
        name: doc.name ?? doc.label ?? 'Document',
        fileType: doc.fileType ?? doc.name?.split('.').pop()?.toUpperCase() ?? 'FILE',
      })),
    [documents]
  );

  const selected =
    normalized.find((doc) => String(doc.id) === String(selectedKey)) ?? normalized[0] ?? null;

  if (normalized.length === 0) {
    return <span className="text-sm text-ink-muted">No documents uploaded.</span>;
  }

  return (
    <div className="view-documents-layout">
      <aside className="view-documents-sidebar">
        <p className="view-documents-section-label">Available ({normalized.length})</p>
        <div className="view-documents-list">
          {normalized.map((doc) => {
            const isSelected = String(doc.id) === String(selected?.id);
            return (
              <button
                key={doc.id}
                type="button"
                className={`view-documents-item${isSelected ? ' selected' : ''}`}
                onClick={() => setSelectedKey(doc.id)}
              >
                <FileOutlined />
                <span title={doc.label}>{doc.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="view-documents-preview">
        {selected ? (
          <>
            <div className="view-documents-preview-header">
              <span className="view-documents-preview-title">
                <FileOutlined />
                {selected.name}
              </span>
              {onViewDocument ? (
                <Button
                  type="primary"
                  size="small"
                  icon={<EyeOutlined />}
                  onClick={() => onViewDocument(selected)}
                >
                  View
                </Button>
              ) : null}
            </div>
            <div className="view-documents-preview-body">
              <p className="m-0 text-sm text-ink-muted">
                {selected.fileType} document
                {selected.uploadedDate ? ` · uploaded ${formatDate(selected.uploadedDate)}` : ''}
              </p>
              <p className="m-0 mt-2 text-sm text-ink">
                Select View to open this document in the viewer.
              </p>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function ViewRemarksField({
  value = '',
  onChange,
  error = '',
  required = true,
  label = 'Remarks',
  placeholder = 'Enter remarks (at least 3 words required for Approve, Review, Return, or Reject)',
  rows = 4,
  maxLength = 1000,
  readOnly = false,
  disabled = false,
}) {
  return (
    <div className="view-remarks-field">
      <label className="view-remarks-label">
        {label}{required ? <span className="view-remarks-required"> *</span> : null}
      </label>
      {readOnly ? (
        <p className="view-remarks-readonly">{value || '—'}</p>
      ) : (
        <Input.TextArea
          rows={rows}
          value={value}
          maxLength={maxLength}
          showCount
          disabled={disabled}
          placeholder={placeholder}
          onChange={(event) => onChange?.(event.target.value)}
        />
      )}
      {error ? (
        <Alert type="warning" showIcon message={error} className="view-remarks-error" />
      ) : null}
    </div>
  );
}

/**
 * Claim-style view layout:
 * [ Tabs (Details / Documents) | Minutes beside Details only ]
 * [ Remarks full width ]
 */
export function RegistrationViewLayout({
  details,
  minutes = [],
  documents = null,
  onViewDocument,
  remarks = null,
  showMinutes = true,
  onTabChange,
}) {
  const [activeTab, setActiveTab] = useState('details');
  const isDocumentsTab = activeTab === 'documents' && documents != null;
  const showMinutesPanel = showMinutes && !isDocumentsTab;

  const handleTabChange = (key) => {
    setActiveTab(key);
    onTabChange?.(key);
  };

  const tabItems = useMemo(() => {
    const items = [
      {
        key: 'details',
        label: <span className="status-tabs-label">Details</span>,
      },
    ];

    if (documents != null) {
      items.push({
        key: 'documents',
        label: (
          <span className="status-tabs-label inline-flex items-center gap-2">
            Documents
            <Badge
              count={documents.length}
              showZero
              overflowCount={999}
              style={{
                backgroundColor: '#2563eb',
                color: '#ffffff',
                boxShadow: 'none',
                fontWeight: 600,
                minWidth: 22,
                height: 22,
                lineHeight: '22px',
                borderRadius: 999,
              }}
            />
          </span>
        ),
      });
    }

    return items;
  }, [documents]);

  const tabContent = isDocumentsTab ? (
    <DocumentsTab documents={documents} onViewDocument={onViewDocument} />
  ) : (
    <div className="view-details-column">{details}</div>
  );

  return (
    <div className="view-modal-layout">
      <div className="view-modal-main-row">
        <div className="view-modal-tabs-column">
          <div className="view-modal-tabs-bar-wrap">
            <Tabs
              className="status-tabs-bar view-modal-status-tabs"
              activeKey={activeTab}
              onChange={handleTabChange}
              items={tabItems}
              tabBarGutter={4}
              size="small"
            />
          </div>
          <div className="view-modal-tab-panel">{tabContent}</div>
        </div>

        {showMinutesPanel ? <MinutesPanel minutes={minutes} /> : null}
      </div>

      {!isDocumentsTab ? remarks : null}
    </div>
  );
}

export default RegistrationViewLayout;
