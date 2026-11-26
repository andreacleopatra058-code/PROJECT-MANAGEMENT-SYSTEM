import { useMemo, useState } from 'react';
import { Button, Tooltip } from 'antd';
import { Check, X } from 'lucide-react';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ClosureReviewModal } from './ClosureReviewModal';
import { formatDate } from '../../../utils/dates';

export const CLOSURE_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Ready To Close', value: 'Ready to Close' },
  { label: 'Blocked', value: 'Blocked' },
  { label: 'Closed', value: 'Closed' },
];

function GateStatusCell({ record }) {
  const gates = [
    { label: 'Activities', passed: record.gateActivities },
    { label: 'RTM', passed: record.gateRtm },
    { label: 'UAT', passed: record.gateUat },
    { label: 'Documents', passed: record.gateDocuments },
    { label: 'Transactions', passed: record.gateTransactions },
  ];

  return (
    <div className="flex items-center gap-2">
      {gates.map((gate) => (
        <Tooltip key={gate.label} title={gate.label}>
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full ${
              gate.passed ? 'bg-brand-green/10' : 'bg-red-50'
            }`}
          >
            {gate.passed ? (
              <Check className="h-3.5 w-3.5 text-brand-green" />
            ) : (
              <X className="h-3.5 w-3.5 text-red-600" />
            )}
          </span>
        </Tooltip>
      ))}
    </div>
  );
}

export function ClosureTable({ items, defaultStatus = 'all', preFilter = null }) {
  const [reviewId, setReviewId] = useState(null);

  const tableData = useMemo(() => {
    if (!preFilter) return items;
    return items.filter(preFilter);
  }, [items, preFilter]);

  const columns = [
    { title: 'Project Name', dataIndex: 'projectName', key: 'projectName' },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <span className="status-badge status-blue">{category}</span>,
    },
    {
      title: 'Gate Status',
      key: 'gateStatus',
      render: (_, record) => <GateStatusCell record={record} />,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Date Completed',
      dataIndex: 'dateCompleted',
      key: 'dateCompleted',
      render: (value) => formatDate(value),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) =>
        record.status === 'Closed' ? (
          <Button size="small" onClick={() => setReviewId(record.id)}>
            View
          </Button>
        ) : (
          <Button size="small" type="primary" onClick={() => setReviewId(record.id)}>
            Review
          </Button>
        ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={tableData}
        rowKey="id"
        searchKeys={['projectName', 'category', 'assignedPlanner']}
        searchPlaceholder="Search Projects..."
        filters={[{ key: 'status', options: CLOSURE_STATUS_OPTIONS, defaultValue: defaultStatus }]}
      />

      <ClosureReviewModal
        open={Boolean(reviewId)}
        projectId={reviewId}
        onClose={() => setReviewId(null)}
      />
    </>
  );
}

export default ClosureTable;
