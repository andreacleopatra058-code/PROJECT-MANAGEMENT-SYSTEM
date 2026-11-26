import { useEffect, useState } from 'react';
import { Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { peekRtmItemById } from '../api/rtmApi';
import {
  clearSelectedRtmItem,
  loadRtmItemDetail,
  selectRtmMutationStatus,
  selectSelectedRtmItem,
  submitRtmReview,
} from '../store/rtmSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function RejectRequirementModal({ open, itemId, onClose }) {
  const dispatch = useAppDispatch();
  const selectedItem = useAppSelector(selectSelectedRtmItem);
  const item =
    selectedItem && String(selectedItem.id) === String(itemId)
      ? selectedItem
      : peekRtmItemById(itemId);
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [comments, setComments] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && itemId) {
      dispatch(loadRtmItemDetail(itemId));
      setComments('');
      setError('');
    }
    if (!open) {
      dispatch(clearSelectedRtmItem());
    }
  }, [open, itemId, dispatch]);

  const handleReject = async () => {
    if (!comments.trim()) {
      setError('Comment Is Required When Rejecting A Requirement.');
      return;
    }

    try {
      await dispatch(
        submitRtmReview({ id: itemId, decision: 'reject', comments })
      ).unwrap();
      notifySuccess('Requirement Returned To Project Planner.');
      onClose();
    } catch (rejectError) {
      notifyError(rejectError || 'Failed To Reject Requirement.');
    }
  };

  return (
    <FormModal
      open={open}
      title="Reject Requirement"
      width={560}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      primaryAction={{
        label: 'Reject',
        onClick: handleReject,
        danger: true,
        disabled: !comments.trim(),
      }}
    >
      {item && (
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-paper p-4 space-y-2">
            <p className="m-0 text-xs font-medium text-ink-muted">SRS Reference</p>
            <p className="m-0 text-sm text-ink">{item.srsReference}</p>
            <p className="m-0 mt-3 text-xs font-medium text-ink-muted">Requirement</p>
            <p className="m-0 text-sm text-ink">{item.requirement}</p>
            <p className="m-0 mt-3 text-xs font-medium text-ink-muted">Implementation Status</p>
            <StatusBadge status={item.implementationStatus} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Comment <span className="text-maroon">*</span>
            </label>
            <Input.TextArea
              rows={4}
              placeholder="Provide feedback for the Project Planner"
              value={comments}
              onChange={(event) => {
                setComments(event.target.value);
                if (event.target.value.trim()) setError('');
              }}
            />
            {error && <p className="m-0 mt-1 text-xs text-red-600">{error}</p>}
          </div>
        </div>
      )}
    </FormModal>
  );
}

export default RejectRequirementModal;
