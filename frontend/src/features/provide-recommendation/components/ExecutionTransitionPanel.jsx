import { useEffect, useState } from 'react';
import { Alert, Button, Input } from 'antd';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DetailGroup, DetailRow } from '../../../components/ui/RegistrationViewParts';
import {
  loadExecutionGate,
  selectExecutionGate,
  selectExecutionGateStatus,
  selectRecommendationMutationStatus,
  transitionToExecution,
} from '../store/recommendationSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import validateRemarks from '../../../utils/validateRemarks';

const GATE_LABELS = {
  planApproved: 'Implementation plan approved',
  rtmApproved: 'All activity RTMs approved',
  rtmStructured: 'RTM structure is complete',
  recommendation: 'Coordinator recommendation recorded',
  keyDeliverables: 'Key deliverables attached',
  returnedResolved: 'Returned documents resolved',
  noPendingStructuralTransactions: 'No pending structural changes',
};

/** @param {{ projectId: string | number; onTransitioned?: () => void }} props */
export function ExecutionTransitionPanel({ projectId, onTransitioned }) {
  const dispatch = useAppDispatch();
  const gate = useAppSelector(selectExecutionGate);
  const gateStatus = useAppSelector(selectExecutionGateStatus);
  const mutationStatus = useAppSelector(selectRecommendationMutationStatus);
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState('');

  useEffect(() => {
    if (projectId) {
      dispatch(loadExecutionGate(projectId));
    }
  }, [dispatch, projectId]);

  const handleTransition = async () => {
    const validationError = validateRemarks(remarks);
    setRemarksError(validationError);
    if (validationError) return;

    try {
      await dispatch(transitionToExecution({ projectId, remarks })).unwrap();
      notifySuccess('Project transitioned to execution.');
      onTransitioned?.();
    } catch (error) {
      notifyError(typeof error === 'string' ? error : 'Failed to transition project.');
    }
  };

  const loading = gateStatus === 'loading';
  const passed = gate?.passed === true;

  return (
    <DetailGroup title="Execution Transition Check" status={passed ? 'Ready' : 'Blocked'}>
      {loading ? (
        <p className="m-0 text-sm text-ink-muted">Checking execution gate...</p>
      ) : gate ? (
        <>
          <ul className="m-0 list-none space-y-2 p-0">
            {Object.entries(GATE_LABELS).map(([key, label]) => (
              <li key={key} className="text-sm text-ink">
                {gate[key] ? '✓' : '✗'} {label}
              </li>
            ))}
          </ul>
          {!passed && (
            <Alert
              type="warning"
              showIcon
              className="mt-3"
              message="Execution transition is blocked until all gate checks pass."
            />
          )}
          {passed && (
            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-ink">Transition remarks *</label>
              <Input.TextArea
                rows={3}
                value={remarks}
                status={remarksError ? 'error' : undefined}
                placeholder="Explain why the project is ready to enter execution..."
                onChange={(event) => {
                  setRemarks(event.target.value);
                  if (remarksError) setRemarksError('');
                }}
              />
              {remarksError && <p className="m-0 mt-1 text-xs text-red-600">{remarksError}</p>}
            </div>
          )}
          <div className="mt-4">
            <Button
              type="primary"
              disabled={!passed || Boolean(validateRemarks(remarks)) || mutationStatus === 'loading'}
              loading={mutationStatus === 'loading'}
              onClick={handleTransition}
            >
              Transition to Execution
            </Button>
          </div>
        </>
      ) : (
        <DetailRow label="Status">
          <span>Unable to load execution gate.</span>
        </DetailRow>
      )}
    </DetailGroup>
  );
}

export default ExecutionTransitionPanel;
