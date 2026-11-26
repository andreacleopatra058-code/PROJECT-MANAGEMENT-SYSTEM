import { useEffect, useMemo, useState } from 'react';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
} from '../../../components/ui/RegistrationViewParts';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { formatDate } from '../../../utils/dates';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { getRtmActivityRemarks, peekRtmActivityRemarks } from '../api/rtmApi';
import {
  loadRtmProjectRequirements,
  selectRtmItems,
  setSelectedRtmProject,
} from '../store/rtmSlice';
import {
  computeOverallImplementationStatus,
  getRequirementsForActivity,
} from '../utils/rtmUtils';
import { openRtmDocument } from '../utils/rtmViewUtils';
import { UpdateRtmInnerTable } from './UpdateRtmInnerTable';
import { ViewRtmActivityView } from './ViewRtmActivityView';

export function UpdateRtmModal({
  open,
  project,
  mode = 'update',
  onClose,
  onRefresh,
}) {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectRtmItems);
  const [activityMeta, setActivityMeta] = useState({
    remarks: '',
    remarksHistory: [],
    rtmHistory: [],
  });

  const activityId = project?.activityId ?? null;
  const isViewMode = mode === 'view';

  const activityRequirements = useMemo(() => {
    if (!project?.projectId || !activityId) return [];
    return getRequirementsForActivity(items, project.projectId, activityId).filter(
      (item) => item.reviewStatus === 'Approved'
    );
  }, [items, project?.projectId, activityId]);

  const overallProgress = useMemo(
    () => computeOverallImplementationStatus(activityRequirements),
    [activityRequirements]
  );

  useEffect(() => {
    if (open && project?.projectId) {
      dispatch(setSelectedRtmProject(project.projectId));
      dispatch(loadRtmProjectRequirements(project.projectId));
    }
    if (!open) {
      dispatch(setSelectedRtmProject(null));
      setActivityMeta({ remarks: '', remarksHistory: [], rtmHistory: [] });
    }
  }, [open, project?.projectId, dispatch]);

  useEffect(() => {
    if (!open || !project?.projectId || !activityId) return;

    const peeked = peekRtmActivityRemarks(project.projectId, activityId);
    setActivityMeta({
      remarks: peeked.remarks ?? '',
      remarksHistory: peeked.remarksHistory ?? [],
      rtmHistory: peeked.rtmHistory ?? [],
    });

    let cancelled = false;
    getRtmActivityRemarks(project.projectId, activityId).then((meta) => {
      if (!cancelled) {
        setActivityMeta({
          remarks: meta.remarks ?? '',
          remarksHistory: meta.remarksHistory ?? [],
          rtmHistory: meta.rtmHistory ?? [],
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, project?.projectId, activityId]);

  const handleChanged = () => {
    if (project?.projectId) {
      dispatch(loadRtmProjectRequirements(project.projectId));
    }
    onRefresh?.();
  };

  const handleViewDocument = (document) => {
    openRtmDocument(document, project?.projectId);
  };

  if (!open) return null;

  if (isViewMode && project) {
    return (
      <RegistrationModalShell
        open={open}
        title="View RTM"
        width="95vw"
        bodyClassName="registration-modal-view-body"
        onCancel={onClose}
        showCancelAction
        cancelLabel="Close"
      >
        <ViewRtmActivityView
          project={project}
          activityName={project.activityName}
          requirements={activityRequirements}
          remarks={activityMeta.remarks}
          remarksHistory={activityMeta.remarksHistory}
          rtmHistory={activityMeta.rtmHistory}
          lastUpdated={project.lastUpdated}
          onViewDocument={handleViewDocument}
          allowDerivedMinutes={false}
          variant="implementation"
        />
      </RegistrationModalShell>
    );
  }

  return (
    <RegistrationModalShell
      open={open}
      title="Update RTM"
      width="95vw"
      bodyClassName="registration-modal-view-body"
      onCancel={onClose}
      showCancelAction
      cancelLabel="Close"
    >
      {project && (
        <RegistrationViewLayout
          showMinutes={false}
          details={
            <>
              <DetailGroup title="RTM Information" status={project.rtmStatus}>
                <DetailRow label="Project Name">
                  <span className="font-medium text-maroon">
                    {project.projectName}
                  </span>
                </DetailRow>
                <DetailRow label="Category">
                  <span>{project.category ?? '—'}</span>
                </DetailRow>
                <DetailRow label="Activity">
                  <span>{project.activityName ?? '—'}</span>
                </DetailRow>
                <DetailRow label="Last Updated">
                  <span>{formatDate(project.lastUpdated)}</span>
                </DetailRow>
                <DetailRow label="Progress" span={2}>
                  <ProgressBar value={overallProgress} className="max-w-md" />
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Requirements">
                <UpdateRtmInnerTable
                  project={project}
                  activityId={activityId}
                  items={items}
                  onChanged={handleChanged}
                />
              </DetailGroup>
            </>
          }
        />
      )}
    </RegistrationModalShell>
  );
}

export default UpdateRtmModal;
