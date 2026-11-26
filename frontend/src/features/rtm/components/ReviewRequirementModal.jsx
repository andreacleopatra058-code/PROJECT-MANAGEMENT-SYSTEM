import { useEffect, useState } from 'react';
import { Button, Input } from 'antd';
import { EyeOutlined } from '@ant-design/icons';
import { FormModal } from '../../../components/ui/FormModal';
import { ViewModalTable } from '../../../components/ui/RegistrationViewParts';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolveReviewerId } from '../../shared/data/projects';
import {
  clearSelectedRtmItem,
  loadRtmItemDetail,
  selectRtmMutationStatus,
  selectSelectedRtmItem,
  submitRtmReview,
} from '../store/rtmSlice';
import { canReviewRequirement } from '../utils/rtmUtils';
import { openRtmDocument } from '../utils/rtmViewUtils';
import { notifyError, notifySuccess } from '../../../lib/alerts';

function DetailRow({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-b border-line py-2 last:border-0">
      <span className="text-sm font-medium text-ink-muted">{label}</span>
      <div className="col-span-2 text-sm text-ink">{value || '—'}</div>
    </div>
  );
}

function getDocumentColumns(onView) {
  return [
    { title: 'Document Name', dataIndex: 'name', key: 'name' },
    {
      title: 'File Type',
      dataIndex: 'fileType',
      key: 'fileType',
      width: 100,
      render: (_, record) =>
        record.fileType ?? record.name?.split('.').pop()?.toUpperCase() ?? 'PDF',
    },
    {
      title: 'Action',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Button type="primary" size="small" icon={<EyeOutlined />} onClick={() => onView(record)}>
          View
        </Button>
      ),
    },
  ];
}

export function ReviewRequirementModal({
  open,
  itemId,
  projectId = null,
  rtmReviewStatus = null,
  onClose,
  onReviewed,
}) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const selectedItem = useAppSelector(selectSelectedRtmItem);
  const cachedItem = useAppSelector((state) =>
    state.rtm.items.find((row) => {
      if (String(row.id) !== String(itemId)) return false;
      if (projectId != null && String(row.projectId) !== String(projectId)) return false;
      return true;
    })
  );
  const item =
    selectedItem && String(selectedItem.id) === String(itemId)
      ? selectedItem
      : cachedItem;
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [remarks, setRemarks] = useState('');
  const [remarkError, setRemarkError] = useState('');

  const isReviewable = item ? canReviewRequirement(item, rtmReviewStatus) : false;
  const resolvedProjectId = projectId ?? item?.projectId ?? null;

  useEffect(() => {
    if (open && itemId) {
      dispatch(loadRtmItemDetail({ id: itemId, projectId: resolvedProjectId }));
      setRemarks('');
      setRemarkError('');
    }
    if (!open) {
      dispatch(clearSelectedRtmItem());
    }
  }, [open, itemId, resolvedProjectId, dispatch]);

  const handleViewDocument = (document) => {
    openRtmDocument(document, resolvedProjectId);
  };

  const validateReviewRemarks = () => {
    const error = validateMinuteRemarks(remarks);
    setRemarkError(error);
    return !error;
  };

  const submitReview = async (decision) => {
    if (!validateReviewRemarks()) return;

    try {
      await dispatch(
        submitRtmReview({
          id: itemId,
          projectId: resolvedProjectId,
          decision,
          comments: remarks.trim(),
          reviewerId: resolveReviewerId(user),
          reviewerName: user?.name ?? 'Project Reviewer',
        })
      ).unwrap();
      notifySuccess(decision === 'approve' ? 'Requirement approved.' : 'Requirement rejected.');
      onReviewed?.();
      onClose();
    } catch (error) {
      notifyError(error || 'Failed to submit requirement review.');
    }
  };

  const documents = (item?.documents ?? []).map((doc, index) => ({
    ...doc,
    id: doc.id ?? `${doc.name}-${index}`,
  }));

  return (
    <FormModal
      open={open}
      title={isReviewable ? 'Review Requirement' : 'View Requirement'}
      width={720}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      cancelLabel="Close"
      primaryAction={
        isReviewable
          ? {
              label: 'Approve',
              onClick: () => submitReview('approve'),
              disabled: Boolean(validateMinuteRemarks(remarks)),
            }
          : undefined
      }
      secondaryActions={
        isReviewable
          ? [
              {
                label: 'Reject',
                onClick: () => submitReview('reject'),
                danger: true,
                disabled: Boolean(validateMinuteRemarks(remarks)),
              },
            ]
          : []
      }
      showCancelAction
    >
      {item && (
        <div className="space-y-6">
          <section>
            <DetailRow label="SRS Reference" value={item.srsReference} />
            <DetailRow label="Requirement" value={item.requirement} />
            <DetailRow label="Planned Start" value={formatDate(item.plannedStart)} />
            <DetailRow label="Planned End" value={formatDate(item.plannedEnd)} />
            <DetailRow
              label="Review Status"
              value={<StatusBadge status={item.reviewStatus} />}
            />
            {item.remarks && <DetailRow label="Planner Remarks" value={item.remarks} />}
            {item.reviewComments && (
              <DetailRow label="Reviewer Comment" value={item.reviewComments} />
            )}
          </section>

          <section className="space-y-3">
            <h3 className="m-0 text-sm font-bold tracking-wider text-ink-muted">Documents</h3>
            <ViewModalTable
              columns={getDocumentColumns(handleViewDocument)}
              data={documents}
              emptyText="No documents uploaded."
            />
          </section>

          {isReviewable && (
            <section>
              <h3 className="mb-2 text-sm font-bold tracking-wider text-ink-muted">
                Review Remarks <span className="text-maroon">*</span>
              </h3>
              <Input.TextArea
                className="max-w-2xl"
                rows={4}
                placeholder="Enter remarks (at least 4 words)"
                value={remarks}
                onChange={(event) => {
                  setRemarks(event.target.value);
                  if (event.target.value.trim()) setRemarkError('');
                }}
              />
              {remarkError && <p className="m-0 mt-1 text-xs text-red-600">{remarkError}</p>}
            </section>
          )}
        </div>
      )}
    </FormModal>
  );
}

export default ReviewRequirementModal;
