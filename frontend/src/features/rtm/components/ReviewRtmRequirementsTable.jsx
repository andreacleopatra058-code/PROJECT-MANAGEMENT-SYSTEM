import { useMemo, useState } from 'react';
import { Button, Input } from 'antd';
import { Search } from 'lucide-react';
import { ViewModalTable } from '../../../components/ui/RegistrationViewParts';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { getRequirementsForActivity } from '../utils/rtmUtils';
import { ReviewRequirementModal } from './ReviewRequirementModal';
import { ViewRequirementModal } from './ViewRequirementModal';

function canShowRequirementReviewAction(item, readOnly) {
  return !readOnly && item.reviewStatus === 'Pending Review';
}

function canShowRequirementViewAction(item) {
  return ['Approved', 'Rejected', 'Returned'].includes(item.reviewStatus);
}

export function ReviewRtmRequirementsTable({
  project,
  activityId,
  items,
  rtmReviewStatus = null,
  readOnly = false,
  onProjectUpdated,
}) {
  const [activeItemId, setActiveItemId] = useState(null);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');

  const projectId = project?.projectId;

  const activityRequirements = useMemo(() => {
    if (!projectId || !activityId) return [];
    return getRequirementsForActivity(items, projectId, activityId).filter(
      (item) => !['Pending', 'Draft'].includes(item.reviewStatus)
    );
  }, [items, projectId, activityId]);

  const filteredRequirements = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activityRequirements;
    return activityRequirements.filter(
      (item) =>
        String(item.srsReference ?? '').toLowerCase().includes(q) ||
        String(item.requirement ?? '').toLowerCase().includes(q)
    );
  }, [activityRequirements, search]);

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
      render: (text, record) =>
        canShowRequirementViewAction(record) ? (
          <button
            type="button"
            className="block max-w-xs truncate text-left text-maroon hover:underline"
            title={text}
            onClick={() => openForItem(record.id, 'view')}
          >
            {text}
          </button>
        ) : (
          <span className="block max-w-xs truncate" title={text}>
            {text}
          </span>
        ),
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
        const showReview = canShowRequirementReviewAction(record, readOnly);
        const showView = canShowRequirementViewAction(record);

        return (
          <div className="flex flex-wrap gap-2">
            {showReview && (
              <Button
                type="primary"
                size="small"
                onClick={() => openForItem(record.id, 'review')}
              >
                Review
              </Button>
            )}
            {showView && (
              <Button size="small" onClick={() => openForItem(record.id, 'view')}>
                View
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const emptyText =
    project?.projectId && activityId
      ? 'No requirements submitted for this activity.'
      : 'Select a project and activity to review requirements.';

  return (
    <>
      <div className="space-y-3">
        <Input
          allowClear
          suffix={<Search className="h-4 w-4 text-ink-muted" />}
          placeholder="Search requirements..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <ViewModalTable
          columns={columns}
          data={filteredRequirements}
          rowKey="id"
          emptyText={emptyText}
        />
      </div>

      <ViewRequirementModal
        open={modal === 'view'}
        itemId={activeItemId}
        projectId={projectId}
        onClose={closeModal}
      />

      <ReviewRequirementModal
        open={modal === 'review'}
        itemId={activeItemId}
        projectId={projectId}
        rtmReviewStatus={rtmReviewStatus}
        onClose={closeModal}
        onReviewed={onProjectUpdated}
      />
    </>
  );
}

export default ReviewRtmRequirementsTable;
