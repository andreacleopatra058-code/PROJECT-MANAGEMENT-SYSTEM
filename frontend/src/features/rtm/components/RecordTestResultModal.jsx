import { useEffect, useState } from 'react';
import { Select } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { DateField } from '../../../components/ui/DateField';
import { DocumentUploadField } from '../../../components/ui/DocumentUploadField';
import { ViewRemarksField } from '../../../components/ui/RegistrationViewParts';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { TEST_RESULT_INPUT_OPTIONS } from '../constants/filters';
import { recordRtmTest, selectRtmMutationStatus } from '../store/rtmSlice';
import { todayIso } from '../../../utils/dates';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function RecordTestResultModal({ open, item, onClose }) {
  const dispatch = useAppDispatch();
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const [result, setResult] = useState(null);
  const [testedAt, setTestedAt] = useState('');
  const [remarks, setRemarks] = useState('');
  const [evidence, setEvidence] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setResult(null);
      setTestedAt('');
      setRemarks('');
      setEvidence(null);
      setErrors({});
    }
  }, [open]);

  const handleSave = async () => {
    const nextErrors = {
      result: result ? '' : 'Select a test result.',
      testedAt: !testedAt
        ? 'Tested date is required.'
        : testedAt > todayIso()
          ? 'Tested Date Cannot Be Later Than Today.'
          : '',
      remarks: remarks.trim() ? '' : 'Remarks are required.',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    try {
      await dispatch(
        recordRtmTest({
          requirementId: item.id,
          projectId: item.projectId,
          type: 'UAT',
          result: result === 'Pass' ? 'pass' : 'fail',
          remarks,
          testedAt,
          evidence: evidence?.file ?? null,
        })
      ).unwrap();
      notifySuccess('UAT Result Recorded.');
      onClose();
    } catch (error) {
      notifyError(error || 'Failed To Record Test Result.');
    }
  };

  if (!item) return null;

  const isValid = Boolean(result) && Boolean(testedAt) && testedAt <= todayIso() && Boolean(remarks.trim());

  return (
    <FormModal
      open={open}
      title="Record UAT Result"
      width={560}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      cancelLabel="Cancel"
      primaryAction={{
        label: 'Save',
        onClick: handleSave,
        disabled: !isValid,
      }}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Result</label>
          <Select
            allowClear
            placeholder="Select result"
            className="w-full"
            options={TEST_RESULT_INPUT_OPTIONS}
            value={result}
            onChange={setResult}
          />
          {errors.result && <p className="m-0 mt-1 text-xs text-red-600">{errors.result}</p>}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Tested Date</label>
          <DateField value={testedAt} onChange={setTestedAt} />
          {errors.testedAt && <p className="m-0 mt-1 text-xs text-red-600">{errors.testedAt}</p>}
        </div>

        <ViewRemarksField
          value={remarks}
          onChange={setRemarks}
          required
          error={errors.remarks}
          placeholder="Enter remarks about this test result"
        />

        <DocumentUploadField
          value={evidence}
          onChange={setEvidence}
          label="Evidence (Optional)"
          acceptedExtensions={['.pdf']}
        />

        {result === 'Pass' && (
          <p className="m-0 text-xs text-ink-muted">
            A Project Reviewer must still finalize this UAT result before it satisfies the closure gate.
          </p>
        )}
      </div>
    </FormModal>
  );
}

export default RecordTestResultModal;
