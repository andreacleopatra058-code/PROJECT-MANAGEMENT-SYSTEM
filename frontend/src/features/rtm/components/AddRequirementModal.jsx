import { useEffect, useState } from 'react';
import { Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { DateField } from '../../../components/ui/DateField';
import { DocumentUploadField } from '../../../components/ui/DocumentUploadField';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { addRtmRequirement, selectRtmMutationStatus } from '../store/rtmSlice';
import { validatePlannedEnd, validateRequirementSchedule } from '../utils/rtmUtils';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import { notifyError, notifyInfo, notifySuccess } from '../../../lib/alerts';

export function AddRequirementModal({ open, project, activity, activityId, activityName, onClose, onChanged }) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [srsReference, setSrsReference] = useState('');
  const [requirement, setRequirement] = useState('');
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [remarks, setRemarks] = useState('');
  const [documents, setDocuments] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setSrsReference('');
      setRequirement('');
      setPlannedStart('');
      setPlannedEnd('');
      setRemarks('');
      setDocuments([]);
      setErrors({});
    }
  }, [open]);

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
        addRtmRequirement({
          srsReference,
          requirement,
          plannedStart,
          plannedEnd,
          remarks,
          documents,
          activityId,
          activityName,
          projectId: project.projectId,
          projectName: project.projectName,
          plannerId: user?.id ?? project.plannerId,
          submittedBy: user?.name || project.assignedPlanner || 'Project Planner',
        })
      ).unwrap();
      notifySuccess('Requirement Added.');
      await onChanged?.();
      onClose();
    } catch (error) {
      const code = typeof error === 'object' && error !== null ? error.code : null;
      const message =
        typeof error === 'object' && error !== null
          ? error.message
          : error || 'Failed To Add Requirement.';

      if (code === 'RTM_REQUIREMENT_PENDING') {
        notifyInfo(
          message ||
            'Requirement creation is pending approval. It will appear after your backend team approves the change request.'
        );
        onClose();
        return;
      }

      notifyError(message || 'Failed To Add Requirement.');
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
      title="Add Requirement"
      width={560}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      primaryAction={{
        label: 'Add Requirement',
        onClick: handleSave,
        disabled: !isValid,
      }}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            SRS Reference <span className="text-maroon">*</span>
          </label>
          <Input
            placeholder="e.g. SRS-001"
            value={srsReference}
            onChange={(event) => setSrsReference(event.target.value)}
          />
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
            placeholder="Enter the requirement statement"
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
          <DateField
            value={plannedStart}
            onChange={(value) => {
              setPlannedStart(value);
              setErrors((current) => ({
                ...current,
                plannedStart: value ? '' : 'Planned Start Date Is Required.',
                plannedEnd: validatePlannedEnd(plannedEnd, value),
              }));
            }}
          />
          {errors.plannedStart && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.plannedStart}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Planned End Date <span className="text-maroon">*</span>
          </label>
          <DateField
            value={plannedEnd}
            onChange={(value) => {
              setPlannedEnd(value);
              setErrors((current) => ({
                ...current,
                plannedEnd: validatePlannedEnd(value, plannedStart),
              }));
            }}
          />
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
          <Input.TextArea
            rows={3}
            placeholder="Explain this requirement (4–150 words)"
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
          />
          {errors.remarks && (
            <p className="m-0 mt-1 text-xs text-red-600">{errors.remarks}</p>
          )}
        </div>
      </div>
    </FormModal>
  );
}

export default AddRequirementModal;
