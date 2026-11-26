import { useEffect, useState } from 'react';
import { Button, Tooltip } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { DateField } from '../../../components/ui/DateField';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ViewRemarksField } from '../../../components/ui/RegistrationViewParts';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import {
  clearSelectedRtmItem,
  loadRtmItemDetail,
  saveRtmProgress,
  selectRtmMutationStatus,
  selectSelectedRtmItem,
} from '../store/rtmSlice';
import { validateActualEnd, validateActualStart } from '../utils/rtmUtils';
import { notifySuccess } from '../../../lib/alerts';
import { RecordTestResultModal } from './RecordTestResultModal';

function ReadOnlyField({ label, value }) {
  return (
    <div>
      <p className="m-0 text-xs font-medium tracking-wide text-ink-muted">{label}</p>
      <p className="m-0 mt-1 text-sm text-ink">{value || '—'}</p>
    </div>
  );
}

export function UpdateRequirementModal({ open, itemId, onClose }) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const item = useAppSelector(selectSelectedRtmItem);
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [actualStart, setActualStart] = useState('');
  const [actualEnd, setActualEnd] = useState('');
  const [newRemark, setNewRemark] = useState('');
  const [startError, setStartError] = useState('');
  const [endError, setEndError] = useState('');
  const [remarkError, setRemarkError] = useState('');
  const [testModalOpen, setTestModalOpen] = useState(false);

  useEffect(() => {
    if (open && itemId) {
      dispatch(loadRtmItemDetail(itemId));
    }
    if (!open) {
      dispatch(clearSelectedRtmItem());
    }
  }, [open, itemId, dispatch]);

  useEffect(() => {
    if (item && open) {
      setActualStart(item.actualStart ?? '');
      setActualEnd(item.actualEnd ?? '');
      setNewRemark('');
      setStartError('');
      setEndError('');
      setRemarkError('');
    }
  }, [item, open]);

  const handleSave = async () => {
    const startValidation = validateActualStart(actualStart, item.plannedStart);
    const endValidation = validateActualEnd(actualEnd, actualStart);
    const nextRemarkError = newRemark.trim() ? '' : 'Remarks are required.';

    setStartError(startValidation);
    setEndError(endValidation);
    setRemarkError(nextRemarkError);

    if (startValidation || endValidation || nextRemarkError) return;

    try {
      await dispatch(
        saveRtmProgress({
          id: itemId,
          projectId: item?.projectId,
          authorName: user?.name,
          updates: {
            actualStart: actualStart || null,
            actualEnd: actualEnd || null,
            newRemark,
            projectId: item?.projectId,
          },
        })
      ).unwrap();
      notifySuccess('Requirement Updated.');
      onClose();
    } catch (error) {
      setRemarkError(error || 'Failed To Save Requirement.');
    }
  };

  if (!item) return null;

  const isValid =
    !validateActualStart(actualStart, item.plannedStart) &&
    !validateActualEnd(actualEnd, actualStart) &&
    Boolean(newRemark.trim());
  const hasUatTest = (item.tests ?? []).some((test) => test.type === 'UAT');

  return (
    <>
      <FormModal
        open={open && !testModalOpen}
        title="Update Requirement"
        width={640}
        onCancel={onClose}
        loading={mutationStatus === 'loading'}
        cancelLabel="Close"
        primaryAction={{
          label: 'Save',
          onClick: handleSave,
          disabled: !isValid,
        }}
      >
        <div className="space-y-4">
          <div className="grid gap-4 rounded-lg border border-line bg-paper p-4 md:grid-cols-2">
            <ReadOnlyField label="SRS Reference" value={item.srsReference} />
            <ReadOnlyField label="Planned Start Date" value={formatDate(item.plannedStart)} />
            <ReadOnlyField label="Planned End Date" value={formatDate(item.plannedEnd)} />
            <div className="md:col-span-2">
              <ReadOnlyField label="Requirement" value={item.requirement} />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="m-0 text-sm font-medium text-ink">UAT Test Results</p>
              <Tooltip title={hasUatTest ? 'A UAT result has already been recorded for this requirement.' : undefined}>
                <span>
                  <Button size="small" disabled={hasUatTest} onClick={() => setTestModalOpen(true)}>
                    Record UAT Result
                  </Button>
                </span>
              </Tooltip>
            </div>
            {(item.tests ?? []).length === 0 ? (
              <p className="m-0 text-sm text-ink-muted">No test results recorded yet.</p>
            ) : (
              <ul className="m-0 list-none space-y-2 p-0">
                {item.tests.map((test) => (
                  <li
                    key={test.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-ink">{test.type}</span>
                    {test.result && <StatusBadge status={test.result} />}
                    <span className="text-ink-muted">{formatDate(test.testedAt)}</span>
                    {test.type === 'UAT' && (
                      <span className="text-xs text-ink-muted">
                        {test.finalizedAt ? 'Finalized' : 'Awaiting PR finalization'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Actual Start Date</label>
            <DateField
              value={actualStart}
              onChange={(value) => {
                setActualStart(value);
                setStartError(validateActualStart(value, item.plannedStart));
                if (!value) setActualEnd('');
              }}
            />
            {startError && <p className="m-0 mt-1 text-xs text-red-600">{startError}</p>}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Actual End Date</label>
            <DateField
              value={actualEnd}
              disabled={!actualStart}
              onChange={(value) => {
                setActualEnd(value);
                setEndError(validateActualEnd(value, actualStart));
              }}
            />
            {endError && <p className="m-0 mt-1 text-xs text-red-600">{endError}</p>}
          </div>

          <ViewRemarksField
            value={newRemark}
            onChange={(value) => {
              setNewRemark(value);
              if (value.trim()) setRemarkError('');
            }}
            required
            error={remarkError}
            placeholder="Enter remarks about this progress update"
          />
        </div>
      </FormModal>

      <RecordTestResultModal
        open={testModalOpen}
        item={item}
        onClose={() => setTestModalOpen(false)}
      />
    </>
  );
}

export default UpdateRequirementModal;
