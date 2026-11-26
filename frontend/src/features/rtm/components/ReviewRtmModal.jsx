import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import { ViewRemarksField } from '../../../components/ui/RegistrationViewParts';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import {
  getRtmActivityRemarks,
  peekRtmActivityRemarks,
} from '../api/rtmApi';
import {
  approveRtmActivityReview,
  loadRtmProjectRequirements,
  returnRtmActivityReview,
  selectRtmItems,
  selectRtmMutationStatus,
  setSelectedRtmProject,
} from '../store/rtmSlice';
import {
  getRequirementsForActivity,
  getRtmReviewFooterActions,
  getSubmittedRequirements,
  resolveReviewerRtmStatus,
} from '../utils/rtmUtils';
import { openRtmDocument } from '../utils/rtmViewUtils';
import { ReviewRtmRequirementsTable } from './ReviewRtmRequirementsTable';
import { ViewRtmActivityView } from './ViewRtmActivityView';
import { notifyError, notifySuccess } from '../../../lib/alerts';

function emptyActivityMeta() {
  return {
    remarks: '',
    remarksHistory: [],
    rtmHistory: [],
    lastUpdated: '',
    rtmReviewStatus: null,
  };
}

export function ReviewRtmModal({
  open,
  projects = [],
  initialRow = null,
  onClose,
}) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const mutationStatus = useAppSelector(selectRtmMutationStatus);
  const items = useAppSelector(selectRtmItems);
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [rtmReviewStatus, setRtmReviewStatus] = useState(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [activeTab, setActiveTab] = useState('details');

  const selectedProjectId = open ? (initialRow?.projectId ?? null) : null;
  const selectedActivityId = open ? (initialRow?.activityId ?? null) : null;

  const activityRow = useMemo(
    () =>
      projects.find(
        (row) =>
          String(row.projectId) === String(selectedProjectId) &&
          String(row.activityId) === String(selectedActivityId)
      ) ?? initialRow,
    [projects, selectedProjectId, selectedActivityId, initialRow]
  );

  const selectedProject = activityRow;
  const activityName = activityRow?.activityName ?? '—';

  const activityKey =
    selectedProjectId && selectedActivityId ? `${selectedProjectId}:${selectedActivityId}` : '';

  const peekedMeta =
    open && activityKey
      ? peekRtmActivityRemarks(selectedProjectId, selectedActivityId)
      : emptyActivityMeta();

  const displayItems = useMemo(() => {
    if (!selectedProjectId || !selectedActivityId) return [];
    return getRequirementsForActivity(items, selectedProjectId, selectedActivityId);
  }, [items, selectedProjectId, selectedActivityId, dataVersion]);

  const activityRequirements = useMemo(
    () => getSubmittedRequirements(displayItems),
    [displayItems]
  );

  const wholeRtmStatus = activityRow?.reviewerRtmStatus ?? activityRow?.rtmStatus ?? null;

  const derivedReviewStatus = useMemo(() => {
    if (['Approved', 'Returned'].includes(rtmReviewStatus)) {
      return rtmReviewStatus;
    }
    if (['Approved', 'Returned'].includes(wholeRtmStatus)) {
      return wholeRtmStatus;
    }
    return (
      resolveReviewerRtmStatus(activityRequirements) ??
      wholeRtmStatus ??
      rtmReviewStatus ??
      'Awaiting Review'
    );
  }, [activityRequirements, wholeRtmStatus, rtmReviewStatus]);

  const displayRtmStatus = derivedReviewStatus;

  const footerActions = useMemo(
    () => getRtmReviewFooterActions(activityRequirements, derivedReviewStatus),
    [activityRequirements, derivedReviewStatus]
  );

  const applyActivityMeta = (meta) => {
    setRemarks(meta.remarks ?? '');
    setLastUpdated(meta.lastUpdated ?? '');
    setRtmReviewStatus(meta.rtmReviewStatus ?? null);
  };

  const refreshActivityMeta = async () => {
    if (!selectedProjectId || !selectedActivityId) return;
    applyActivityMeta(await getRtmActivityRemarks(selectedProjectId, selectedActivityId));
  };

  useLayoutEffect(() => {
    if (!open) {
      dispatch(setSelectedRtmProject(null));
      applyActivityMeta(emptyActivityMeta());
      setRemarks('');
      setRemarksError('');
      setDataVersion(0);
      setActiveTab('details');
      return;
    }

    if (initialRow?.projectId && initialRow?.activityId) {
      applyActivityMeta(peekRtmActivityRemarks(initialRow.projectId, initialRow.activityId));
    }
  }, [open, initialRow, dispatch]);

  useEffect(() => {
    if (!open || !selectedProjectId) return;
    dispatch(setSelectedRtmProject(selectedProjectId));
    dispatch(loadRtmProjectRequirements(selectedProjectId));
  }, [open, selectedProjectId, dispatch]);

  const handleProjectUpdated = () => {
    if (!selectedProjectId) return;
    setDataVersion((version) => version + 1);
    dispatch(loadRtmProjectRequirements(selectedProjectId));
    refreshActivityMeta();
  };

  const validateReviewRemarks = () => {
    const error = validateMinuteRemarks(remarks);
    setRemarksError(error);
    return !error;
  };

  const handleApprove = async () => {
    if (!selectedProjectId || !selectedActivityId || !validateReviewRemarks()) return;

    try {
      await dispatch(
        approveRtmActivityReview({
          projectId: selectedProjectId,
          activityId: selectedActivityId,
          remarks: remarks.trim(),
          reviewerName: user?.name ?? 'Project Reviewer',
        })
      ).unwrap();
      notifySuccess('RTM approved.');
      handleProjectUpdated();
      onClose();
    } catch (error) {
      notifyError(error || 'Failed to approve RTM.');
    }
  };

  const handleReturn = async () => {
    if (!selectedProjectId || !selectedActivityId || !validateReviewRemarks()) return;

    try {
      await dispatch(
        returnRtmActivityReview({
          projectId: selectedProjectId,
          activityId: selectedActivityId,
          comments: remarks.trim(),
          reviewerName: user?.name ?? 'Project Reviewer',
        })
      ).unwrap();
      notifySuccess('RTM returned to project planner.');
      handleProjectUpdated();
      onClose();
    } catch (error) {
      notifyError(error || 'Failed to return RTM.');
    }
  };

  const handleViewDocument = (document) => {
    openRtmDocument(document, selectedProjectId);
  };

  const modalTitle = footerActions.readOnly
    ? displayRtmStatus === 'Returned'
      ? 'View Returned RTM'
      : 'View Approved RTM'
    : 'Review RTM';

  const hasSelection = Boolean(selectedProjectId && selectedActivityId);
  const isDetailsTab = activeTab === 'details';

  const reviewSecondaryActions =
    footerActions.readOnly || !isDetailsTab
      ? []
      : [
          {
            label: 'Return',
            onClick: handleReturn,
            disabled: !footerActions.canReturnRtm || !hasSelection,
            className:
              '!border-amber-500 !text-amber-700 hover:!bg-amber-50 hover:!border-amber-600',
          },
        ];

  return (
    <RegistrationModalShell
      open={open}
      title={modalTitle}
      width="95vw"
      bodyClassName="registration-modal-view-body"
      onCancel={onClose}
      loading={mutationStatus === 'loading' && !hasSelection}
      showCancelAction
      cancelLabel="Close"
      primaryAction={
        footerActions.readOnly || !isDetailsTab
          ? undefined
          : {
              label: 'Approve',
              onClick: handleApprove,
              disabled: !footerActions.canApproveRtm || !hasSelection,
            }
      }
      secondaryActions={reviewSecondaryActions}
    >
      {selectedProject && hasSelection ? (
        <ViewRtmActivityView
          key={activityKey}
          project={{
            ...selectedProject,
            rtmStatus: displayRtmStatus,
          }}
          activityName={activityName}
          activityId={selectedActivityId}
          refreshDocuments
          requirements={activityRequirements}
          remarks={peekedMeta.remarks || remarks || ''}
          remarksHistory={peekedMeta.remarksHistory ?? []}
          rtmHistory={peekedMeta.rtmHistory ?? []}
          lastUpdated={peekedMeta.lastUpdated || lastUpdated || activityRow?.lastUpdated}
          onViewDocument={handleViewDocument}
          onTabChange={setActiveTab}
          allowDerivedMinutes={false}
          remarksField={
            footerActions.readOnly ? null : (
              <ViewRemarksField
                value={remarks}
                error={remarksError}
                onChange={(value) => {
                  setRemarks(value);
                  if (value.trim()) setRemarksError('');
                }}
                placeholder="Review comments (required before approving or returning RTM)"
              />
            )
          }
          requirementsContent={
            <ReviewRtmRequirementsTable
              project={selectedProject}
              activityId={selectedActivityId}
              items={displayItems}
              rtmReviewStatus={derivedReviewStatus}
              readOnly={footerActions.readOnly}
              onProjectUpdated={handleProjectUpdated}
            />
          }
        />
      ) : null}
    </RegistrationModalShell>
  );
}

export default ReviewRtmModal;
