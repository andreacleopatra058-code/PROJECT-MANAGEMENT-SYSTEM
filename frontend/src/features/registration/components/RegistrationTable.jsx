import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { Plus } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { CreateRegistrationModal } from './CreateRegistrationModal';
import { ViewRegistrationModal } from './ViewRegistrationModal';
import {
  loadRegistrationById,
  patchRegistration,
  selectRegistrationMutationStatus,
  submitRegistration,
} from '../store/registrationSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export const REGISTRATION_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Draft', value: 'Draft' },
  { label: 'Not Started', value: 'Not Started' },
  { label: 'Blocked', value: 'Blocked' },
];

export const REGISTRATION_CATEGORY_OPTIONS = [
  { label: 'All Categories', value: 'all' },
  { label: 'System', value: 'System' },
  { label: 'Infrastructure', value: 'Infrastructure' },
  { label: 'Security', value: 'Security' },
];

function CategoryBadge({ category }) {
  return <span className="status-badge status-blue">{category}</span>;
}

export function RegistrationTable({
  items,
  defaultStatus = 'all',
  preFilter = null,
  showNewButton = true,
}) {
  const dispatch = useAppDispatch();
  const mutationStatus = useAppSelector(selectRegistrationMutationStatus);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [draftRecord, setDraftRecord] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);

  const tableData = useMemo(() => {
    if (!preFilter) return items;
    return items.filter(preFilter);
  }, [items, preFilter]);

  const handleSubmit = async (payload) => {
    try {
      if (payload.id) {
        await dispatch(patchRegistration({ id: payload.id, updates: payload })).unwrap();
      } else {
        await dispatch(submitRegistration(payload)).unwrap();
      }

      notifySuccess(
        payload.status === 'Draft'
          ? 'Registration Saved As Draft.'
          : 'Project Registered. Status: Not Started.'
      );
      setCreateModalOpen(false);
      setDraftRecord(null);
    } catch (err) {
      notifyError(err || 'Failed To Save Registration.');
    }
  };

  const openViewModal = async (record) => {
    setViewRecord(record);
    setViewModalOpen(true);

    try {
      const freshRecord = await dispatch(loadRegistrationById(record.id)).unwrap();
      setViewRecord(freshRecord);
    } catch {
      // Keep the table row data if the detail request fails.
    }
  };

  const columns = [
    {
      title: 'Project Name',
      dataIndex: 'projectName',
      key: 'projectName',
      render: (name, record) => (
        <button
          type="button"
          className="block max-w-xs truncate text-left font-medium text-maroon hover:underline"
          onClick={() => openViewModal(record)}
        >
          {name}
        </button>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <CategoryBadge category={category} />,
    },
    {
      title: 'Project Type',
      dataIndex: 'projectType',
      key: 'projectType',
      render: (value) => value || '—',
    },
    {
      title: 'Activity',
      dataIndex: 'activity',
      key: 'activity',
      render: (value, record) => value || record.manualActivity || '—',
    },
    {
      title: 'Assigned Planner',
      dataIndex: 'assignedPlanner',
      key: 'assignedPlanner',
      render: (planner) => planner || 'Unassigned',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Date Registered',
      dataIndex: 'dateRegistered',
      key: 'dateRegistered',
      render: (value) => formatDate(value),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) =>
        record.status === 'Draft' ? (
          <Button
            size="small"
            onClick={() => {
              setDraftRecord(record);
              setCreateModalOpen(true);
            }}
          >
            Continue
          </Button>
        ) : (
          <Button
            size="small"
            onClick={() => openViewModal(record)}
          >
            View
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
        searchKeys={['projectName', 'assignedPlanner', 'category']}
        searchPlaceholder="Search Projects..."
        filters={[
          { key: 'status', options: REGISTRATION_STATUS_OPTIONS, defaultValue: defaultStatus },
          { key: 'category', options: REGISTRATION_CATEGORY_OPTIONS },
        ]}
        action={
          showNewButton ? (
            <Button
              type="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setDraftRecord(null);
                setCreateModalOpen(true);
              }}
            >
              New Registration
            </Button>
          ) : null
        }
      />

      <CreateRegistrationModal
        open={createModalOpen}
        onCancel={() => {
          setCreateModalOpen(false);
          setDraftRecord(null);
        }}
        onSubmit={handleSubmit}
        loading={mutationStatus === 'loading'}
        initialRecord={draftRecord}
      />

      <ViewRegistrationModal
        open={viewModalOpen}
        record={viewRecord}
        onClose={() => {
          setViewModalOpen(false);
          setViewRecord(null);
        }}
      />
    </>
  );
}

export default RegistrationTable;
