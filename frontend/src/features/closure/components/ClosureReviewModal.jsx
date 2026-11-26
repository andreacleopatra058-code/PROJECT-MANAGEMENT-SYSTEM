import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input } from 'antd';
import { FormModal } from '../../../components/ui/FormModal';
import { DocumentUploader } from '../../../components/ui/DocumentUploader';
import { GateChecklist } from '../../../components/ui/GateChecklist';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  approveClosureProjectDocument,
  clearSelectedClosureProject,
  loadClosureProjectDetail,
  returnClosureProjectDocument,
  selectClosureMutationStatus,
  selectSelectedClosureProject,
  submitProjectClosure,
} from '../store/closureSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';

function ClosureDocumentReview({ projectId, document }) {
  const dispatch = useAppDispatch();
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  if (document.reviewStatus !== 'pending') {
    return (
      <DocumentUploader label={document.name} mode="readOnly" value={document} />
    );
  }

  const handleDecision = async (decision) => {
    if (!remarks.trim()) {
      notifyError('Remarks Are Required.');
      return;
    }
    setBusy(true);
    try {
      const action = decision === 'approved' ? approveClosureProjectDocument : returnClosureProjectDocument;
      await dispatch(
        action({ projectId, documentId: document.documentId, remarks })
      ).unwrap();
      notifySuccess(decision === 'approved' ? 'Document Approved.' : 'Document Returned.');
    } catch (error) {
      notifyError(error || 'Failed To Review Document.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-line bg-paper p-4">
      <DocumentUploader label={document.name} mode="readOnly" value={document} />
      <Input.TextArea
        rows={2}
        placeholder="Remarks (required)"
        value={remarks}
        onChange={(event) => setRemarks(event.target.value)}
        disabled={busy}
      />
      <div className="flex gap-2">
        <Button size="small" type="primary" loading={busy} onClick={() => handleDecision('approved')}>
          Approve
        </Button>
        <Button size="small" danger loading={busy} onClick={() => handleDecision('returned')}>
          Return
        </Button>
      </div>
    </div>
  );
}

export function ClosureReviewModal({ open, projectId, onClose }) {
  const dispatch = useAppDispatch();
  const project = useAppSelector(selectSelectedClosureProject);
  const mutationStatus = useAppSelector(selectClosureMutationStatus);
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (open && projectId) {
      dispatch(loadClosureProjectDetail(projectId));
      setRemarks('');
    }
    if (!open) {
      dispatch(clearSelectedClosureProject());
    }
  }, [open, projectId, dispatch]);

  const gates = useMemo(() => {
    if (!project) return [];
    return [
      {
        label: 'All Planned Activities Completed',
        passed: project.gateActivities,
        linkTo: project.gateActivities ? undefined : '/review-implementation-plan',
      },
      {
        label: 'RTM Has No Pending/Ongoing Items',
        passed: project.gateRtm,
        linkTo: project.gateRtm
          ? undefined
          : `/approve-rtm-items?project=${project.projectId}`,
      },
      {
        label: 'All UAT Test Scores Provided',
        passed: project.gateUat,
        linkTo: project.gateUat ? undefined : `/approve-rtm-items?project=${project.projectId}`,
      },
      {
        label: 'Closure Documents Reviewed And Approved',
        passed: project.gateDocuments,
      },
      {
        label: 'No Pending Structural Transactions',
        passed: project.gateTransactions,
      },
    ];
  }, [project]);

  const allGatesPassed = gates.every((gate) => gate.passed);

  const handleClose = async () => {
    try {
      await dispatch(submitProjectClosure({ id: projectId, remarks })).unwrap();
      notifySuccess('Project Closed And Archived. View-Only Access Enabled.');
      onClose();
    } catch (error) {
      notifyError(error || 'Failed To Close Project.');
    }
  };

  return (
    <FormModal
      open={open}
      title="Project Closure Review"
      width={900}
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      primaryAction={{
        label: 'Close',
        onClick: handleClose,
        disabled: !allGatesPassed,
        tooltip: !allGatesPassed ? 'All Closure Gates Must Pass' : undefined,
      }}
      showCancelAction={false}
      onCancel={onClose}
    >
      {project && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h3 className="text-sm font-bold tracking-wider text-ink-muted">Closure Gates</h3>
            {!allGatesPassed && (
              <Alert
                type="error"
                showIcon
                message="Project Cannot Be Closed Until All Gates Pass."
              />
            )}
            <GateChecklist items={gates} />
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold tracking-wider text-ink-muted">
              Closure Documents
            </h3>
            {project.closureDocuments.length > 0 ? (
              project.closureDocuments.map((doc) => (
                <ClosureDocumentReview key={doc.documentId ?? doc.name} projectId={projectId} document={doc} />
              ))
            ) : (
              <p className="text-sm text-ink-muted">No Closure Documents Uploaded.</p>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold tracking-wider text-ink-muted">Project Summary</h3>
            <div className="rounded-lg border border-line bg-paper p-4 grid gap-2 md:grid-cols-2">
              <p className="m-0 text-sm"><span className="text-ink-muted">Overall Status:</span> {project.overallProgress}%</p>
              <p className="m-0 text-sm"><span className="text-ink-muted">Category:</span> {project.category}</p>
              <p className="m-0 text-sm"><span className="text-ink-muted">Assigned Planner:</span> {project.assignedPlanner || 'Unassigned'}</p>
              <p className="m-0 text-sm"><span className="text-ink-muted">Team:</span> {project.team.join(', ')}</p>
              <p className="m-0 text-sm"><span className="text-ink-muted">Registered:</span> {formatDate(project.registeredDate)}</p>
              <p className="m-0 text-sm"><span className="text-ink-muted">Completed:</span> {formatDate(project.dateCompleted)}</p>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold tracking-wider text-ink-muted">Closure Decision</h3>
            <Input.TextArea
              rows={3}
              placeholder="Closure Remarks (Optional)"
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
            />
          </section>
        </div>
      )}
    </FormModal>
  );
}

export default ClosureReviewModal;
