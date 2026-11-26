import { useEffect, useState } from 'react';
import { Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { DateField } from '../../../components/ui/DateField';
import { DocumentUploadField } from '../../../components/ui/DocumentUploadField';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  clearSelectedRtmItem,
  editRtmRequirement,
  loadRtmItemDetail,
  selectRtmMutationStatus,
  selectSelectedRtmItem,
} from '../store/rtmSlice';
import { validatePlannedEnd, validateRequirementSchedule } from '../utils/rtmUtils';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function EditRequirementModal({ open, itemId, projectId = null, activity = null, onClose, onChanged }) {
  const dispatch = useAppDispatch();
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
  const [srsReference, setSrsReference] = useState('');
  const [requirement, setRequirement] = useState('');
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [remarks, setRemarks] = useState('');
  const [documents, setDocuments] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open && itemId) {
      dispatch(loadRtmItemDetail({ id: itemId, projectId }));
    }
    if (!open) {
      dispatch(clearSelectedRtmItem());
    }
  }, [open, itemId, projectId, dispatch]);

  useEffect(() => {
    if (item && open) {
      setSrsReference(item.srsReference ?? '');
      setRequirement(item.requirement ?? '');
      setPlannedStart(item.plannedStart ?? '');
      setPlannedEnd(item.plannedEnd ?? '');
      setRemarks(item.remarks ?? '');
      setDocuments(item.documents ?? []);
      setErrors({});
    }
  }, [item, open]);

  const handleSave = async () => {
    const nextErrors = {};
    if (!srsReference.trim()) nextErrors.srsReference = 'SRS Reference Is Required.';
    if (!requirement.trim()) nextErrors.requirement = 'Requirement Is Required.';
    if (!plannedStart) nextErrors.plannedStart = 'Planned Start Date Is Required.';
    const plannedEndError = validatePlannedEnd(plannedEnd, plannedStart);
    if (plannedEndError) nextErrors.plannedEnd = plannedEndError;
    Object.assign(nextErrors, validateRequirementSchedule(plannedStart, plannedEnd, activity));
    const remarksError = validateMinuteRemarks(remarks);
    if (remarksError) nextErrors.remarks = remarksError;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await dispatch(
        editRtmRequirement({
          id: itemId,
          projectId: item?.projectId,
          data: {
            srsReference,
            requirement,
            plannedStart,
            plannedEnd,
            remarks,
            documents,
            activityId: item?.activityId,
            projectId: item?.projectId,
          },
        })
      ).unwrap();
      notifySuccess('Requirement Updated.');
      await onChanged?.();
      onClose();
    } catch (error) {
      notifyError(error || 'Failed To Update Requirement.');
    }
  };

  const isValid =
    Boolean(srsReference.trim()) &&
    Boolean(requirement.trim()) &&
    Boolean(plannedStart) &&
    !validatePlannedEnd(plannedEnd, plannedStart) &&
    Object.keys(validateRequirementSchedule(plannedStart, plannedEnd, activity)).length === 0 &&
    !validateMinuteRemarks(remarks);

  return (
    <FormModal
      open={open}
      title="Edit Requirement"
      width={560}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      primaryAction={{
        label: 'Save Changes',
        onClick: handleSave,
        disabled: !isValid,
      }}
    >
      <div className="space-y-4">
        {item?.reviewStatus === 'Returned' && item.reviewComments && (
          <div className="rounded-lg border border-line bg-paper p-3">
            <p className="m-0 text-xs font-medium text-ink-muted">Reviewer Comment</p>
            <p className="m-0 mt-1 text-sm text-ink">{item.reviewComments}</p>
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            SRS Reference <span className="text-maroon">*</span>
          </label>
          <Input value={srsReference} onChange={(event) => setSrsReference(event.target.value)} />
          {errors.srsReference && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.srsReference}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Requirement <span className="text-maroon">*</span>
          </label>
          <Input.TextArea
            rows={4}
            value={requirement}
            onChange={(event) => setRequirement(event.target.value)}
          />
          {errors.requirement && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.requirement}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Planned Start Date <span className="text-maroon">*</span>
          </label>
          <DateField value={plannedStart} onChange={setPlannedStart} />
          {errors.plannedStart && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.plannedStart}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Planned End Date <span className="text-maroon">*</span>
          </label>
          <DateField value={plannedEnd} onChange={setPlannedEnd} />
          {errors.plannedEnd && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.plannedEnd}</p>
          )}
        </div>

        <DocumentUploadField
          value={documents}
          onChange={setDocuments}
          multiple
          acceptedExtensions={['.pdf']}
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Remarks <span className="text-maroon">*</span>
          </label>
          <Input.TextArea rows={3} value={remarks} onChange={(event) => setRemarks(event.target.value)} />
          {errors.remarks && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.remarks}</p>
          )}
        </div>
      </div>
    </FormModal>
  );
}

export default EditRequirementModal;
