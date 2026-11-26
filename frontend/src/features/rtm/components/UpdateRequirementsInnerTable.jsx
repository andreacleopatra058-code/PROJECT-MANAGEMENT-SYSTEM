import { useMemo, useState } from 'react';
import { DataTable } from '../../../components/ui/DataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { IMPLEMENTATION_STATUS_OPTIONS, TEST_RESULT_OPTIONS } from '../constants/filters';
import { getRequirementsForProject } from '../utils/rtmUtils';
import { RtmActionMenu } from './RtmActionMenu';
import { UpdateRequirementModal } from './UpdateRequirementModal';
import { ViewRequirementModal } from './ViewRequirementModal';
import { ViewTestResultModal } from './ViewTestResultModal';
import { RtmViewRemarksModal } from './RtmViewRemarksModal';

export function UpdateRequirementsInnerTable({ project, items }) {
  const [activeItemId, setActiveItemId] = useState(null);
  const [modal, setModal] = useState(null);

  const projectRequirements = useMemo(() => {
    const approved = getRequirementsForProject(items, project?.projectId).filter(
      (item) => item.reviewStatus === 'Approved'
    );
    return approved.map((item) => ({
      ...item,
      implementationStatusFilter: item.implementationStatus,
      testResultFilter: item.testResult ?? 'none',
    }));
  }, [items, project?.projectId]);

  const selectedItem = projectRequirements.find((item) => item.id === activeItemId);

  const closeModal = () => {
    setModal(null);
    setActiveItemId(null);
  };

  const openForItem = (itemId, modalType) => {
    setActiveItemId(itemId);
    setModal(modalType);
  };

  const testResultFilterOptions = [
    ...TEST_RESULT_OPTIONS,
    { label: 'Not Tested', value: 'none' },
  ];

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
      title: 'Status',
      dataIndex: 'implementationStatus',
      key: 'implementationStatus',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Test Result',
      dataIndex: 'testResult',
      key: 'testResult',
      render: (value) => (value ? <StatusBadge status={value} /> : '—'),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => {
        const menuItems = [
          {
            key: 'update',
            label: 'Update Requirement',
            onClick: () => openForItem(record.id, 'update'),
          },
          {
            key: 'view',
            label: 'View Requirement',
            onClick: () => openForItem(record.id, 'view'),
          },
          {
            key: 'remarks',
            label: 'View Remarks',
            onClick: () => openForItem(record.id, 'remarks'),
          },
        ];

        if (record.testResult) {
          menuItems.push({
            key: 'view-test',
            label: 'View Test Result',
            onClick: () => openForItem(record.id, 'view-test'),
          });
        }

        return <RtmActionMenu items={menuItems} />;
      },
    },
  ];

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
          filters={[
            {
              key: 'implementationStatusFilter',
              options: IMPLEMENTATION_STATUS_OPTIONS,
              columnKey: 'implementationStatus',
            },
            {
              key: 'testResultFilter',
              options: testResultFilterOptions,
              columnKey: 'testResult',
            },
          ]}
          emptyText="No approved requirements for this project."
        />
      </div>

      <UpdateRequirementModal
        open={modal === 'update'}
        itemId={activeItemId}
        onClose={closeModal}
      />

      <ViewRequirementModal
        open={modal === 'view'}
        itemId={activeItemId}
        onClose={closeModal}
      />

      <RtmViewRemarksModal
        open={modal === 'remarks'}
        requirement={selectedItem}
        onClose={closeModal}
      />

      <ViewTestResultModal
        open={modal === 'view-test'}
        item={selectedItem}
        onClose={closeModal}
      />
    </>
  );
}

export default UpdateRequirementsInnerTable;
