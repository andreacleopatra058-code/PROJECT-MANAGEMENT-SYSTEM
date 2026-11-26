import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { UpdateProgressModal } from './UpdateProgressModal';
import { ViewActivityModal } from './ViewActivityModal';
import { deriveActivityStatus } from '../utils/progressUtils';
import { ACTIVITY_STATUS_OPTIONS } from '../constants/filters';
import {
  saveActivityProgress,
  uploadDocument,
  selectProjectProgressMutationStatus,
} from '../store/executionSlice';

export function UpdateProgressActivitiesTable({ project, readOnly = false }) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const mutationStatus = useAppSelector(selectProjectProgressMutationStatus);
  const [activeActivityId, setActiveActivityId] = useState(null);
  const [modal, setModal] = useState(null);

  const activities = useMemo(
    () =>
      (project?.activities ?? []).map((activity) => ({
        ...activity,
        status: deriveActivityStatus(activity.actualStart, activity.actualEnd),
        statusFilter: deriveActivityStatus(activity.actualStart, activity.actualEnd),
      })),
    [project]
  );

  const selectedActivity = activities.find((item) => item.id === activeActivityId);

  const closeModal = () => {
    setModal(null);
    setActiveActivityId(null);
  };

  const openForActivity = (activityId, modalType) => {
    setActiveActivityId(activityId);
    setModal(modalType);
  };

  const handleSaveProgress = async (updates) => {
    if (!project || !selectedActivity) return;

    try {
      await dispatch(
        saveActivityProgress({
          projectId: project.projectId,
          activityId: selectedActivity.id,
          updates,
          authorName: user?.name || selectedActivity.responsible,
        })
      ).unwrap();
      notifySuccess('Activity progress updated successfully.');
      closeModal();
    } catch (error) {
      notifyError(error || 'Failed to save progress.');
    }
  };

  const handleUploadDocument = async (documentId, file, remarks) => {
    if (!project || !selectedActivity) return;

    await dispatch(
      uploadDocument({
        projectId: project.projectId,
        activityId: selectedActivity.id,
        documentId,
        file,
        remarks,
      })
    ).unwrap();
  };

  const columns = [
    {
      title: 'Activity',
      dataIndex: 'name',
      key: 'name',
      render: (text) => (
        <span className="block max-w-xs truncate" title={text}>
          {text}
        </span>
      ),
    },
    {
      title: 'Expected Deliverable',
      dataIndex: 'deliverable',
      key: 'deliverable',
      render: (text) => (
        <span className="block max-w-xs truncate" title={text}>
          {text}
        </span>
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
      title: 'Actual Start',
      dataIndex: 'actualStart',
      key: 'actualStart',
      render: (value) => formatDate(value),
    },
    {
      title: 'Actual End',
      dataIndex: 'actualEnd',
      key: 'actualEnd',
      render: (value) => formatDate(value),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Action',
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_, record) => {
        const completed = record.status === 'Completed' || readOnly;
        return (
          <Button
            size="small"
            type={completed ? 'default' : 'primary'}
            onClick={() => openForActivity(record.id, completed ? 'view' : 'update')}
          >
            {completed ? 'View' : 'Update'}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={activities}
        rowKey="id"
        searchKeys={['name', 'deliverable', 'responsible']}
        searchPlaceholder="Search activities..."
        filters={[{ key: 'statusFilter', options: ACTIVITY_STATUS_OPTIONS }]}
        showSerialNumber
        pageSize={10}
        emptyText="No implementation activities found."
      />

      <UpdateProgressModal
        open={modal === 'update'}
        activity={selectedActivity}
        onCancel={closeModal}
        onSave={handleSaveProgress}
        onUpload={handleUploadDocument}
        loading={mutationStatus === 'loading'}
      />

      <ViewActivityModal
        open={modal === 'view'}
        activity={selectedActivity}
        onCancel={closeModal}
      />
    </>
  );
}

export default UpdateProgressActivitiesTable;
