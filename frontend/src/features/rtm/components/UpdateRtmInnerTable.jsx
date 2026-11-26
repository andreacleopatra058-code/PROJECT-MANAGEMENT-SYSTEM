import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { IMPLEMENTATION_STATUS_OPTIONS } from '../constants/filters';
import { getRequirementsForActivity } from '../utils/rtmUtils';
import { UpdateRequirementModal } from './UpdateRequirementModal';
import { ViewRequirementModal } from './ViewRequirementModal';

function isImplementationCompleted(status) {
  return status === 'Completed';
}

export function UpdateRtmInnerTable({ project, activityId, items, onChanged }) {
  const [activeItemId, setActiveItemId] = useState(null);
  const [modal, setModal] = useState(null);

  const activityRequirements = useMemo(() => {
    const approved = getRequirementsForActivity(items, project?.projectId, activityId).filter(
      (item) => item.reviewStatus === 'Approved'
    );
    return approved.map((item) => ({
      ...item,
      implementationStatusFilter: item.implementationStatus,
    }));
  }, [items, project?.projectId, activityId]);

  const closeModal = () => {
    setModal(null);
    setActiveItemId(null);
  };

  const openForItem = (itemId, modalType) => {
    setActiveItemId(itemId);
    setModal(modalType);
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
      title: 'Implementation Status',
      dataIndex: 'implementationStatus',
      key: 'implementationStatus',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Action',
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_, record) => {
        const completed = isImplementationCompleted(record.implementationStatus);
        return (
          <Button
            size="small"
            type={completed ? 'default' : 'primary'}
            onClick={() => openForItem(record.id, completed ? 'view' : 'update')}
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
        data={activityRequirements}
        rowKey="id"
        searchKeys={['srsReference', 'requirement']}
        searchPlaceholder="Search Requirements..."
        filters={[
          {
            key: 'implementationStatusFilter',
            options: IMPLEMENTATION_STATUS_OPTIONS,
            columnKey: 'implementationStatus',
          },
        ]}
        emptyText="No approved requirements for this activity."
      />

      <UpdateRequirementModal
        open={modal === 'update'}
        itemId={activeItemId}
        onClose={() => {
          closeModal();
          onChanged?.();
        }}
      />

      <ViewRequirementModal
        open={modal === 'view'}
        itemId={activeItemId}
        variant="implementation"
        onClose={closeModal}
      />
    </>
  );
}

export default UpdateRtmInnerTable;
