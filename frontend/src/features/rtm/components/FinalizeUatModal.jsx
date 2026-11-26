import { useEffect, useState } from 'react';
import { FormModal } from '../../../components/ui/FormModal';
import { ViewRemarksField } from '../../../components/ui/RegistrationViewParts';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { finalizeRtmUatTest, selectRtmMutationStatus } from '../store/rtmSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';

function DetailRow({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-b border-line py-2 last:border-0">
      <span className="text-sm font-medium text-ink-muted">{label}</span>
      <span className="col-span-2 text-sm text-ink">{value || '—'}</span>
    </div>
  );
}

export function FinalizeUatModal({ open, row, onClose }) {
  const dispatch = useAppDispatch();
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState('');

  useEffect(() => {
    if (open) {
      setRemarks('');
      setRemarksError('');
    }
  }, [open]);

  const handleFinalize = async () => {
    if (!remarks.trim()) {
      setRemarksError('Remarks are required.');
      return;
    }

    try {
      await dispatch(
        finalizeRtmUatTest({
          requirementId: row.requirementId,
          testId: row.testId,
          projectId: row.projectId,
          remarks,
        })
      ).unwrap();
      notifySuccess('UAT Result Finalized.');
      onClose();
    } catch (error) {
      notifyError(error || 'Failed To Finalize UAT.');
    }
  };

  if (!row) return null;

  return (
    <FormModal
      open={open}
      title="Finalize UAT Result"
      width={560}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      cancelLabel="Cancel"
      primaryAction={{
        label: 'Finalize',
        onClick: handleFinalize,
        disabled: !remarks.trim(),
      }}
    >
      <div className="space-y-2">
        <DetailRow label="Project" value={row.projectName} />
        <DetailRow label="Activity" value={row.activityName} />
        <DetailRow label="SRS Reference" value={row.srsReference} />
        <DetailRow label="Requirement" value={row.requirement} />
        <DetailRow label="Tested Date" value={formatDate(row.testedAt)} />
        <DetailRow label="PP Remarks" value={row.remarks} />
      </div>

      <div className="mt-4">
        <ViewRemarksField
          value={remarks}
          onChange={(value) => {
            setRemarks(value);
            if (remarksError) setRemarksError('');
          }}
          required
          error={remarksError}
          placeholder="Enter remarks for finalizing this UAT result"
        />
      </div>

      <p className="m-0 mt-4 text-xs text-ink-muted">
        Finalizing confirms this passing UAT result satisfies the closure gate. This cannot be undone.
      </p>
    </FormModal>
  );
}

export default FinalizeUatModal;
