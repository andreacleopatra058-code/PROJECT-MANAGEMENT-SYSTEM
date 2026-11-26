import { useEffect, useState } from 'react';
import { Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import validateRemarks from '../../../utils/validateRemarks';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { returnRtmActivityReview, returnRtmBatch, selectRtmMutationStatus } from '../store/rtmSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function ReturnRtmModal({
  open,
  project,
  activityId = null,
  activityName = '',
  onClose,
  onReturned,
}) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [comments, setComments] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setComments('');
      setError('');
    }
  }, [open]);

  const handleReturn = async () => {
    const remarkError = validateRemarks(comments);
    if (remarkError) {
      setError(remarkError);
      return;
    }

    try {
      if (activityId) {
        await dispatch(
          returnRtmActivityReview({
            projectId: project.projectId,
            activityId,
            comments,
            reviewerName: user?.name ?? 'Project Reviewer',
          })
        ).unwrap();
      } else {
        await dispatch(
          returnRtmBatch({ projectId: project.projectId, comments })
        ).unwrap();
      }
      notifySuccess('RTM returned to project planner.');
      onReturned?.();
      onClose();
    } catch (returnError) {
      notifyError(returnError || 'Failed to return RTM.');
    }
  };

  return (
    <FormModal
      open={open}
      title="Return RTM"
      width={560}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      primaryAction={{
        label: 'Return',
        onClick: handleReturn,
        danger: true,
        disabled: Boolean(validateRemarks(comments)),
      }}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-paper p-4">
          <p className="m-0 text-xs font-medium text-ink-muted">Project</p>
          <p className="m-0 mt-1 text-sm font-medium text-ink">{project?.projectName}</p>
          {activityName && (
            <>
              <p className="m-0 mt-3 text-xs font-medium text-ink-muted">Activity</p>
              <p className="m-0 mt-1 text-sm font-medium text-ink">{activityName}</p>
            </>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Remarks</label>
          <Input.TextArea
            rows={4}
            placeholder="Provide feedback for the project planner"
            value={comments}
            onChange={(event) => {
              setComments(event.target.value);
              if (event.target.value.trim()) setError('');
            }}
          />
          {error && <p className="m-0 mt-1 text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </FormModal>
  );
}

export default ReturnRtmModal;
