import { useMemo, useState } from 'react';
import { Button, Input } from 'antd';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { FormModal } from '../../../components/ui/FormModal';
import { formatDate } from '../../../utils/dates';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  removeRtmRequirement,
  selectRtmMutationStatus,
} from '../store/rtmSlice';
import {
  canDeleteRequirement,
  canEditRequirement,
  getRequirementsForActivity,
} from '../utils/rtmUtils';
import { RtmActionMenu } from './RtmActionMenu';
import { AddRequirementModal } from './AddRequirementModal';
import { EditRequirementModal } from './EditRequirementModal';
import { ViewRequirementModal } from './ViewRequirementModal';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function PrepareRtmRequirementsTable({
  project,
  activity,
  activityId,
  activityName,
  items,
  canEdit = true,
  onChanged,
}) {
  const dispatch = useAppDispatch();
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [activeItemId, setActiveItemId] = useState(null);
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteRemarks, setDeleteRemarks] = useState('');
  const [deleteRemarksError, setDeleteRemarksError] = useState('');
  const projectId = project?.projectId;

  const projectRequirements = useMemo(() => {
    if (!projectId || !activityId) return [];
    return getRequirementsForActivity(items, projectId, activityId);
  }, [items, projectId, activityId]);

  const closeModal = () => {
    setModal(null);
    setActiveItemId(null);
  };

  const openForItem = (itemId, modalType) => {
    setActiveItemId(itemId);
    setModal(modalType);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const remarksError = validateMinuteRemarks(deleteRemarks);
    if (remarksError) {
      setDeleteRemarksError(remarksError);
      return;
    }

    try {
      await dispatch(
        removeRtmRequirement({
          id: deleteTarget.id,
          projectId: deleteTarget.projectId,
          remarks: deleteRemarks.trim(),
        })
      ).unwrap();
      notifySuccess('Requirement Deleted.');
      setDeleteTarget(null);
      setDeleteRemarks('');
      setDeleteRemarksError('');
      onChanged?.();
    } catch (error) {
      notifyError(error || 'Failed To Delete Requirement.');
    }
  };

  const columns = [
    {
      title: 'SRS Reference',
      dataIndex: 'srsReference',
      key: 'srsReference',
    },
    {
      title: 'Requirement',
      dataIndex: 'requirement',
      key: 'requirement',
      render: (text, record) => (
        <button
          type="button"
          className="block max-w-xs truncate text-left text-maroon hover:underline"
          title={text}
          onClick={() => openForItem(record.id, 'view')}
        >
          {text}
        </button>
      ),
    },
    {
      title: 'Planned Start',
      dataIndex: 'plannedStart',
      key: 'plannedStart',
      render: (value) => formatDate(value),
    },
    {
      title: 'Planned End',
      dataIndex: 'plannedEnd',
      key: 'plannedEnd',
      render: (value) => formatDate(value),
    },
    {
      title: 'Review Status',
      dataIndex: 'reviewStatus',
      key: 'reviewStatus',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => {
        const menuItems = [
          {
            key: 'view',
            label: 'View Requirement',
            onClick: () => openForItem(record.id, 'view'),
          },
        ];

        if (canEdit && canEditRequirement(record)) {
          menuItems.push({
            key: 'edit',
            label: 'Edit Requirement',
            onClick: () => openForItem(record.id, 'edit'),
          });
        }

        if (canEdit && canDeleteRequirement(record)) {
          menuItems.push({
            key: 'delete',
            label: 'Delete Requirement',
            danger: true,
            onClick: () => {
              setDeleteTarget(record);
              setDeleteRemarks('');
              setDeleteRemarksError('');
            },
          });
        }

        return <RtmActionMenu items={menuItems} />;
      },
    },
  ];

  const canAddRequirement = canEdit && Boolean(project?.projectId && activityId);
  const toolbar = (
    <Button type="primary" disabled={!canAddRequirement} onClick={() => setModal('add')}>
      + Add Requirement
    </Button>
  );

  return (
    <>
      <div className="space-y-3">
        <h3 className="m-0 text-sm font-bold tracking-wider text-ink-muted">
          Requirements Traceability Matrix
        </h3>

        <DataTable
          columns={columns}
          data={projectRequirements}
          rowKey="id"
          searchKeys={['srsReference', 'requirement']}
          searchPlaceholder="Search Requirements..."
          action={toolbar}
          emptyText={
            project?.projectId && activityId
              ? 'No requirements added.'
              : 'Select a project and activity to manage requirements.'
          }
        />
      </div>

      <AddRequirementModal
        open={modal === 'add'}
        project={project}
        activity={activity}
        activityId={activityId}
        activityName={activityName}
        onClose={closeModal}
        onChanged={onChanged}
      />

      <ViewRequirementModal
        open={modal === 'view'}
        itemId={activeItemId}
        projectId={project?.projectId}
        onClose={closeModal}
      />

      <EditRequirementModal
        open={modal === 'edit'}
        itemId={activeItemId}
        projectId={project?.projectId}
        activity={activity}
        onClose={closeModal}
        onChanged={onChanged}
      />

      <FormModal
        open={Boolean(deleteTarget)}
        title="Delete Requirement"
        primaryAction={{ label: 'Delete', onClick: handleDelete, danger: true }}
        loading={mutationStatus === 'loading'}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteRemarks('');
          setDeleteRemarksError('');
        }}
      >
        <div className="space-y-4">
          <p className="m-0 text-ink-muted">
            Delete requirement “{deleteTarget?.srsReference}”? This action cannot be undone.
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Remarks <span className="text-maroon">*</span>
            </label>
            <Input.TextArea
              rows={3}
              value={deleteRemarks}
              placeholder="Explain why this requirement is being deleted"
              onChange={(event) => {
                setDeleteRemarks(event.target.value);
                if (deleteRemarksError) setDeleteRemarksError('');
              }}
            />
            {deleteRemarksError && (
              <p className="m-0 mt-1 text-xs text-red-600">{deleteRemarksError}</p>
            )}
          </div>
        </div>
      </FormModal>
    </>
  );
}

export default PrepareRtmRequirementsTable;
