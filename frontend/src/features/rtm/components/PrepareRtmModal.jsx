import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Select } from 'antd';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
  ViewRemarksField,
} from '../../../components/ui/RegistrationViewParts';
import { formatDate } from '../../../utils/dates';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import { buildRtmActivityMinutes, openRtmDocument } from '../utils/rtmViewUtils';
import { fetchRtmProjectMinutes } from '../../shared/api/projectsApi';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolvePlannerId } from '../../shared/data/projects';
import {
  fetchPlanActivitiesForProject,
  getActivityRtmsForProject,
  getRtmActivityRemarks,
  getUnpreparedProjectActivities,
  peekRtmActivityRemarks,
} from '../api/rtmApi';
import {
  loadRtmProjectRequirements,
  loadRtmProjects,
  selectRtmItems,
  setSelectedRtmProject,
  submitRtmReviewBatch,
} from '../store/rtmSlice';
import {
  getRequirementsForActivity,
  getRequirementsForProject,
  hasSubmittableRequirements,
  isActivityOpenForRtmPrep,
  isPlanActivityPrepared,
  resolveActivityRtmStatus,
} from '../utils/rtmUtils';
import { PrepareRtmRequirementsTable } from './PrepareRtmRequirementsTable';
import { ViewRtmActivityView } from './ViewRtmActivityView';
import { notifyError, notifySuccess } from '../../../lib/alerts';

const VIEW_RTM_STATUSES = ['Pending Review', 'Approved', 'Rejected'];

export function PrepareRtmModal({
  open,
  projects = [],
  eligibleProjects = [],
  initialRow = null,
  onClose,
  onRefresh,
}) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const items = useAppSelector(selectRtmItems);
  const [projectIdState, setProjectIdState] = useState(null);
  const [activityIdState, setActivityIdState] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [remarksHistory, setRemarksHistory] = useState([]);
  const [rtmHistory, setRtmHistory] = useState([]);
  const [projectMinutes, setProjectMinutes] = useState([]);

  const [planActivities, setPlanActivities] = useState([]);
  const [activityContextLoading, setActivityContextLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const lockProjectActivity = Boolean(initialRow);
  const selectedProjectId =
    open && initialRow?.projectId != null ? initialRow.projectId : projectIdState;
  const selectedActivityId =
    open && initialRow?.activityId != null ? initialRow.activityId : activityIdState;

  const selectedProject = useMemo(() => {
    const fromEligible = eligibleProjects.find(
      (project) => String(project.projectId) === String(selectedProjectId)
    );
    if (fromEligible) return fromEligible;

    const fromRow = projects.find((row) => String(row.projectId) === String(selectedProjectId));
    return fromRow ?? null;
  }, [eligibleProjects, projects, selectedProjectId]);

  const projectRequirements = useMemo(() => {
    if (!selectedProjectId) return [];
    return getRequirementsForProject(items, selectedProjectId);
  }, [items, selectedProjectId]);

  const unpreparedActivities = useMemo(() => {
    if (!selectedProjectId || lockProjectActivity || activityContextLoading) {
      return [];
    }

    return getUnpreparedProjectActivities(selectedProjectId, {
      requirements: projectRequirements,
      activities: planActivities,
    });
  }, [
    selectedProjectId,
    lockProjectActivity,
    planActivities,
    projectRequirements,
    activityContextLoading,
  ]);

  const selectedActivity = useMemo(() => {
    if (!selectedActivityId) return null;

    const matched = planActivities.find(
      (activity) => String(activity.id) === String(selectedActivityId)
    );
    if (matched) return matched;

    return {
      id: selectedActivityId,
      name: initialRow?.activityName ?? 'Activity',
    };
  }, [planActivities, selectedActivityId, initialRow?.activityName]);

  const currentActivityIsPrepared = Boolean(
    selectedActivityId && isPlanActivityPrepared(projectRequirements, selectedActivityId)
  );

  const activityRequirements = useMemo(() => {
    if (!selectedProjectId || !selectedActivityId) return [];
    return getRequirementsForActivity(items, selectedProjectId, selectedActivityId);
  }, [items, selectedProjectId, selectedActivityId]);

  const activityRow = useMemo(
    () =>
      projects.find(
        (row) =>
          String(row.projectId) === String(selectedProjectId) &&
          String(row.activityId) === String(selectedActivityId)
      ) ?? null,
    [projects, selectedProjectId, selectedActivityId]
  );

  const activityRtms = useMemo(
    () => (selectedProjectId ? getActivityRtmsForProject(selectedProjectId) : {}),
    [selectedProjectId, items, projectRequirements]
  );

  const derivedRtmStatus = useMemo(() => {
    if (!selectedActivityId) return 'Not Started';
    const meta = activityRtms[String(selectedActivityId)];
    return resolveActivityRtmStatus(activityRequirements, {
      activityRtmStatus: meta?.status,
    });
  }, [activityRequirements, activityRtms, selectedActivityId]);

  const rtmStatus =
    activityRow?.rtmStatus ?? initialRow?.rtmStatus ?? derivedRtmStatus ?? 'Not Started';
  const isReturnedEditView =
    open &&
    (initialRow?.rtmStatus === 'Returned' || rtmStatus === 'Returned') &&
    !VIEW_RTM_STATUSES.includes(rtmStatus);
  const isViewShell = Boolean(
    initialRow && VIEW_RTM_STATUSES.includes(initialRow.rtmStatus)
  );
  const activityAllowsEdit = useMemo(() => {
    if (!selectedActivityId) return false;
    return isActivityOpenForRtmPrep(selectedActivityId, {
      activityRtms,
      requirements: projectRequirements,
    });
  }, [selectedActivityId, activityRtms, projectRequirements]);

  const isReadOnly =
    isViewShell || VIEW_RTM_STATUSES.includes(rtmStatus) || !activityAllowsEdit;
  const canEdit = Boolean(selectedProjectId && selectedActivityId) && !isReadOnly;
  const projectInfo = selectedProject ?? initialRow;
  const activityName = selectedActivity?.name ?? initialRow?.activityName ?? '—';

  const projectSelectOptions = useMemo(
    () =>
      eligibleProjects.map((project) => ({
        label: project.projectName,
        value: project.projectId,
      })),
    [eligibleProjects]
  );

  const activitySelectOptions = useMemo(
    () =>
      unpreparedActivities.map((activity) => ({
        label: activity.name,
        value: activity.id,
      })),
    [unpreparedActivities]
  );

  const requirementsProject = useMemo(() => {
    if (!selectedProjectId) return null;

    return {
      projectId: selectedProjectId,
      projectName: selectedProject?.projectName ?? initialRow?.projectName ?? 'Project',
      category: selectedProject?.category ?? initialRow?.category,
      assignedPlanner: selectedProject?.assignedPlanner ?? initialRow?.assignedPlanner,
      plannerId: selectedProject?.plannerId ?? initialRow?.plannerId ?? resolvePlannerId(user),
    };
  }, [selectedProjectId, selectedProject, initialRow, user]);

  const peekedMeta =
    open && selectedProjectId && selectedActivityId
      ? peekRtmActivityRemarks(selectedProjectId, selectedActivityId)
      : { remarks: '', remarksHistory: [], rtmHistory: [] };
  const resolvedRemarksHistory = peekedMeta.remarksHistory?.length
    ? peekedMeta.remarksHistory
    : remarksHistory;
  const resolvedRtmHistory = peekedMeta.rtmHistory?.length
    ? peekedMeta.rtmHistory
    : rtmHistory;

  useLayoutEffect(() => {
    if (!open) {
      dispatch(setSelectedRtmProject(null));
      setProjectIdState(null);
      setActivityIdState(null);
      setRemarks('');
      setRemarksHistory([]);
      setRtmHistory([]);
      return;
    }

    const projectId = initialRow?.projectId ?? null;
    const activityId = initialRow?.activityId ?? null;
    setProjectIdState(projectId);
    setActivityIdState(activityId);

    if (projectId && activityId) {
      const meta = peekRtmActivityRemarks(projectId, activityId);
      setRemarks(meta.remarks ?? '');
      setRemarksHistory(meta.remarksHistory ?? []);
      setRtmHistory(meta.rtmHistory ?? []);
      return;
    }

    setRemarks('');
    setRemarksHistory([]);
    setRtmHistory([]);
  }, [open, initialRow, dispatch]);

  useEffect(() => {
    if (!open || !selectedProjectId) {
      setPlanActivities([]);
      setActivityContextLoading(false);
      return;
    }

    let cancelled = false;
    setActivityContextLoading(true);
    setPlanActivities([]);
    dispatch(setSelectedRtmProject(selectedProjectId));

    Promise.all([
      fetchPlanActivitiesForProject(selectedProjectId),
      dispatch(loadRtmProjectRequirements(selectedProjectId)).unwrap(),
    ])
      .then(([loadedActivities]) => {
        if (!cancelled) {
          setPlanActivities(loadedActivities);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPlanActivities([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setActivityContextLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, selectedProjectId, dispatch]);

  useEffect(() => {
    if (!open || !selectedProjectId) {
      setProjectMinutes([]);
      return;
    }

    fetchRtmProjectMinutes(selectedProjectId)
      .then(setProjectMinutes)
      .catch(() => setProjectMinutes([]));
  }, [open, selectedProjectId]);

  useEffect(() => {
    if (!open || !selectedProjectId || !selectedActivityId) {
      if (!initialRow) {
        setRemarks('');
        setRemarksHistory([]);
        setRtmHistory([]);
      }
      return;
    }

    let cancelled = false;
    getRtmActivityRemarks(selectedProjectId, selectedActivityId).then((meta) => {
      if (!cancelled) {
        setRemarks(meta.remarks ?? '');
        setRemarksHistory(meta.remarksHistory ?? []);
        setRtmHistory(meta.rtmHistory ?? []);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, selectedProjectId, selectedActivityId, initialRow]);

  const handleProjectChange = (projectId) => {
    setProjectIdState(projectId);
    setActivityIdState(null);
    setRemarks('');
    setRemarksHistory([]);
    setRtmHistory([]);
  };

  const handleRequirementsChanged = async ({ skipRequirementsReload = false } = {}) => {
    if (!selectedProjectId) return;

    if (!skipRequirementsReload) {
      await dispatch(loadRtmProjectRequirements(selectedProjectId)).unwrap();
    }

    const plannerId = resolvePlannerId(user);
    if (plannerId) {
      dispatch(loadRtmProjects({ plannerId, silent: true }));
    }
  };

  const [remarksError, setRemarksError] = useState('');

  const handleSubmit = async () => {
    if (!selectedProjectId || !selectedActivityId) return;

    const submittableIds = activityRequirements
      .filter(
        (item) =>
          ['Pending', 'Returned'].includes(item.reviewStatus) &&
          item.srsReference?.trim() &&
          item.requirement?.trim()
      )
      .map((item) => item.id);

    if (submittableIds.length === 0) {
      notifyError('No valid requirements to submit.');
      return;
    }

    const submitRemarks = remarks.trim();
    const remarkError = validateMinuteRemarks(submitRemarks);
    if (remarkError) {
      setRemarksError(remarkError);
      notifyError(remarkError);
      return;
    }

    setSubmitting(true);
    try {
      await dispatch(
        submitRtmReviewBatch({
          projectId: selectedProjectId,
          itemIds: submittableIds,
          activityId: selectedActivityId,
          remarks: submitRemarks,
        })
      ).unwrap();
      notifySuccess('RTM submitted.');
      await handleRequirementsChanged();
      onRefresh?.();
      onClose();
    } catch (error) {
      notifyError(error || 'Failed to submit RTM.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDocument = (document) => {
    openRtmDocument(document, selectedProjectId);
  };

  const modalTitle = isReadOnly ? 'View RTM' : isReturnedEditView ? 'Update RTM' : 'Prepare RTM';
  const canSubmit = canEdit && hasSubmittableRequirements(activityRequirements);
  const displayCategory = selectedProject?.category ?? projectInfo?.category ?? '—';
  const displayProjectType =
    selectedProject?.projectType ?? projectInfo?.projectType ?? '—';

  const returnedMinutes = useMemo(
    () =>
      buildRtmActivityMinutes({
        remarks,
        remarksHistory: resolvedRemarksHistory,
        rtmHistory: resolvedRtmHistory,
        projectMinutes,
        plannerName: selectedProject?.assignedPlanner ?? user?.name ?? 'Project Planner',
        requirements: activityRequirements,
        lastUpdated: activityRow?.lastUpdated,
        allowDerived: false,
      }),
    [
      remarks,
      resolvedRemarksHistory,
      resolvedRtmHistory,
      projectMinutes,
      selectedProject,
      user?.name,
      activityRequirements,
      activityRow?.lastUpdated,
    ]
  );

  if (open && isReturnedEditView && projectInfo) {
    return (
      <RegistrationModalShell
        open={open}
        title={modalTitle}
        width="95vw"
        bodyClassName="registration-modal-view-body"
        onCancel={onClose}
        loading={submitting}
        cancelLabel="Close"
        primaryAction={{
          label: 'Submit',
          onClick: handleSubmit,
          disabled: !canSubmit || submitting,
        }}
      >
        <RegistrationViewLayout
          minutes={returnedMinutes}
          details={
            <>
              <DetailGroup title="RTM Information" status="Returned">
                <DetailRow label="Project Name">
                  <span className="font-medium text-[var(--color-maroon)]">{projectInfo.projectName}</span>
                </DetailRow>
                <DetailRow label="Category">
                  <span>{projectInfo.category ?? '—'}</span>
                </DetailRow>
                <DetailRow label="Activity">
                  <span>{selectedActivity?.name ?? initialRow?.activityName ?? '—'}</span>
                </DetailRow>
                <DetailRow label="Last Updated">
                  <span>{formatDate(activityRow?.lastUpdated ?? initialRow?.lastUpdated)}</span>
                </DetailRow>
              </DetailGroup>

              <DetailGroup title="Requirements">
                <PrepareRtmRequirementsTable
                  project={{
                    projectId: projectInfo.projectId ?? selectedProjectId,
                    projectName: projectInfo.projectName,
                    category: projectInfo.category,
                    assignedPlanner: projectInfo.assignedPlanner,
                    plannerId: projectInfo.plannerId ?? resolvePlannerId(user),
                  }}
                  activity={selectedActivity}
                  activityId={selectedActivityId}
                  activityName={selectedActivity?.name ?? initialRow?.activityName}
                  items={items}
                  canEdit
                  onChanged={handleRequirementsChanged}
                />
              </DetailGroup>
            </>
          }
          remarks={
            <ViewRemarksField
              value={remarks}
              onChange={setRemarks}
              required
              placeholder="Describe the RTM corrections before resubmitting"
            />
          }
        />
      </RegistrationModalShell>
    );
  }

  if (open && isViewShell && projectInfo && selectedActivityId) {
    return (
      <RegistrationModalShell
        open={open}
        title={modalTitle}
        width="95vw"
        bodyClassName="registration-modal-view-body"
        onCancel={onClose}
        showCancelAction
        cancelLabel="Close"
      >
        <ViewRtmActivityView
          project={{
            ...projectInfo,
            rtmStatus,
          }}
          activityName={activityName}
          requirements={activityRequirements}
          remarks={remarks || peekedMeta.remarks || ''}
          remarksHistory={resolvedRemarksHistory}
          rtmHistory={resolvedRtmHistory}
          lastUpdated={activityRow?.lastUpdated ?? initialRow?.lastUpdated}
          onViewDocument={handleViewDocument}
          allowDerivedMinutes={false}
        />
      </RegistrationModalShell>
    );
  }

  if (!open) {
    return null;
  }

  return (
    <RegistrationModalShell
      open={open}
      title={modalTitle}
      width="95vw"
      bodyClassName="registration-modal-view-body"
      onCancel={onClose}
      loading={submitting}
      cancelLabel="Close"
      primaryAction={{
        label: 'Submit',
        onClick: handleSubmit,
        disabled: !canSubmit || submitting,
      }}
      showCancelAction
    >
      <RegistrationViewLayout
        showMinutes={false}
        details={
          <>
            <DetailGroup title="RTM Information" column={3}>
              {lockProjectActivity ? (
                <>
                  <DetailRow label="Project">
                    <span className="font-medium text-maroon">
                      {projectInfo?.projectName ?? '—'}
                    </span>
                  </DetailRow>
                  <DetailRow label="Category">
                    <span>{displayCategory}</span>
                  </DetailRow>
                  <DetailRow label="Project Type">
                    <span>{displayProjectType}</span>
                  </DetailRow>
                  <DetailRow label="Activity" span={3}>
                    <span>{activityName}</span>
                  </DetailRow>
                </>
              ) : (
                <>
                  <DetailRow label="Project">
                    <div className="max-w-md">
                      <Select
                        className="w-full"
                        placeholder="Select project"
                        value={selectedProjectId}
                        onChange={handleProjectChange}
                        options={projectSelectOptions}
                        notFoundContent="No projects with unprepared activities"
                      />
                    </div>
                  </DetailRow>
                  <DetailRow label="Category">
                    <span>{displayCategory}</span>
                  </DetailRow>
                  <DetailRow label="Project Type">
                    <span>{displayProjectType}</span>
                  </DetailRow>
                  <DetailRow label="Activity" span={3}>
                    <div className="max-w-md">
                      {currentActivityIsPrepared && selectedActivity ? (
                        <span className="font-medium text-ink">{selectedActivity.name}</span>
                      ) : (
                        <Select
                          key={selectedProjectId ?? 'no-project'}
                          className="w-full"
                          placeholder={
                            activityContextLoading
                              ? 'Loading activities...'
                              : selectedProjectId
                                ? 'Select activity'
                                : 'Select a project first'
                          }
                          value={activityContextLoading ? null : selectedActivityId}
                          onChange={setActivityIdState}
                          disabled={!selectedProjectId || activityContextLoading}
                          loading={activityContextLoading}
                          notFoundContent="No unprepared activities"
                          options={activitySelectOptions}
                        />
                      )}
                    </div>
                  </DetailRow>
                </>
              )}
            </DetailGroup>

            <DetailGroup title="Requirements">
              <PrepareRtmRequirementsTable
                project={requirementsProject}
                activity={selectedActivity}
                activityId={selectedActivityId}
                activityName={selectedActivity?.name ?? initialRow?.activityName}
                items={items}
                canEdit={canEdit}
                onChanged={handleRequirementsChanged}
              />
            </DetailGroup>
          </>
        }
        remarks={
          <ViewRemarksField
            value={remarks}
            onChange={(value) => {
              setRemarks(value);
              setRemarksError('');
            }}
            error={remarksError}
            required
            disabled={!canEdit}
            placeholder="Submission remarks (4–150 words)"
          />
        }
      />
    </RegistrationModalShell>
  );
}

export default PrepareRtmModal;
