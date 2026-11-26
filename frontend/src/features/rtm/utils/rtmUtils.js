import { todayIso } from '../../../utils/dates';

export function mapBackendRtmStatus(status) {
  const key = String(status ?? 'draft').toLowerCase();
  const map = {
    draft: 'Draft',
    under_review: 'Pending Review',
    returned: 'Returned',
    approved: 'Approved',
  };
  return map[key] ?? 'Draft';
}

export function normalizeActivityRtms(activityRtms = []) {
  if (Array.isArray(activityRtms)) {
    return activityRtms.reduce((acc, row) => {
      const id = row?.plan_activity_id ?? row?.planActivityId;
      if (id != null) {
        acc[String(id)] = row;
      }
      return acc;
    }, {});
  }

  return activityRtms ?? {};
}

export function getActivityRtmMeta(activityRtms, activityId) {
  if (!activityRtms || activityId == null) return null;
  const indexed = Array.isArray(activityRtms)
    ? normalizeActivityRtms(activityRtms)
    : activityRtms;
  return indexed[String(activityId)] ?? null;
}

/** True when the planner can still prepare or revise RTM for this activity. */
export function isActivityOpenForRtmPrep(activityId, { activityRtms = {}, requirements = [] } = {}) {
  const meta = getActivityRtmMeta(activityRtms, activityId);
  if (meta?.status) {
    const status = String(meta.status).toLowerCase();
    return status === 'draft' || status === 'returned';
  }

  const activityRequirements = filterRequirementsByActivityId(requirements, activityId);
  if (activityRequirements.length === 0) return true;
  return !activityRequirements.every((item) => item.reviewStatus === 'Approved');
}

export function deriveImplementationStatus(actualStart, actualEnd) {
  if (!actualStart) return 'Not Started';
  if (!actualEnd) return 'Ongoing';
  return 'Completed';
}

export function computeOverallImplementationStatus(requirements = []) {
  if (requirements.length === 0) return 0;

  const total = requirements.reduce((sum, item) => {
    const status = deriveImplementationStatus(item.actualStart, item.actualEnd);
    if (status === 'Completed') return sum + 100;
    if (status === 'Ongoing') return sum + 50;
    return sum;
  }, 0);

  return Math.round((total / requirements.length) * 10) / 10;
}

export function computeProjectRtmStatus(requirements = []) {
  if (requirements.length === 0) return 'Not Started';

  const reviewStatuses = requirements.map((item) => item.reviewStatus);

  if (reviewStatuses.some((status) => status === 'Pending Review')) {
    return 'Pending Review';
  }

  if (reviewStatuses.some((status) => ['Returned', 'Rejected'].includes(status))) {
    return 'Returned';
  }

  if (reviewStatuses.every((status) => status === 'Approved')) {
    return 'Approved';
  }

  if (reviewStatuses.every((status) => status === 'Pending' || status === 'Draft')) {
    return 'Draft';
  }

  return 'Draft';
}

/** Reviewer table status from activity meta + requirement decisions. */
export function resolveReviewerRtmStatus(requirements = [], activityMeta = {}) {
  if (activityMeta?.rtmReviewStatus) {
    return activityMeta.rtmReviewStatus;
  }

  const submitted = requirements.filter((item) => !['Pending', 'Draft'].includes(item.reviewStatus));
  if (submitted.length === 0) return null;

  if (submitted.some((item) => item.reviewStatus === 'Pending Review')) {
    const hasDecisions = submitted.some((item) =>
      ['Approved', 'Returned', 'Rejected'].includes(item.reviewStatus)
    );
    return hasDecisions ? 'Draft' : 'Awaiting Review';
  }

  if (submitted.every((item) => item.reviewStatus === 'Approved')) {
    return 'Pending Approval';
  }

  if (submitted.some((item) => ['Returned', 'Rejected'].includes(item.reviewStatus))) {
    return 'Pending Approval';
  }

  return null;
}

export function filterRequirementsByActivityId(requirements = [], activityId) {
  return requirements.filter(
    (item) =>
      String(item.activityId ?? item.plan_activity_id ?? item.planActivityId) ===
      String(activityId)
  );
}

/** True when the plan activity has at least one RTM requirement row. */
export function isPlanActivityPrepared(requirements = [], activityId) {
  return filterRequirementsByActivityId(requirements, activityId).length > 0;
}

/** True when any plan activity still has no RTM requirements prepared. */
export function hasUnpreparedPlanActivities(activities = [], requirements = []) {
  return activities.some((activity) => !isPlanActivityPrepared(requirements, activity.id));
}

/**
 * True only when every plan activity has RTM requirements and each requirement is approved.
 * Used to gate PCA recommendation — project-level rtm_status alone is not sufficient.
 */
export function allPlanActivitiesHaveApprovedRtm(
  activities = [],
  requirements = [],
  { activityRtms = {} } = {}
) {
  if (activities.length === 0) return false;

  return activities.every((activity) => {
    const meta = getActivityRtmMeta(activityRtms, activity.id);
    if (meta?.status) {
      return String(meta.status).toLowerCase() === 'approved';
    }

    const activityRequirements = filterRequirementsByActivityId(requirements, activity.id);
    if (activityRequirements.length === 0) return false;
    return activityRequirements.every((item) => item.reviewStatus === 'Approved');
  });
}

/** Per-activity RTM status for Prepare RTM table rows. */
export function resolveActivityRtmStatus(activityRequirements = [], options = {}) {
  const activityRtmStatus =
    typeof options === 'string' || options == null
      ? options
      : options.activityRtmStatus ?? null;

  if (activityRtmStatus) {
    const mapped = mapBackendRtmStatus(activityRtmStatus);
    if (activityRequirements.length === 0 && mapped === 'Draft') {
      return 'Not Started';
    }
    if (mapped !== 'Draft' || activityRequirements.length > 0) {
      return mapped;
    }
  }

  if (activityRequirements.length === 0) {
    return 'Not Started';
  }

  return computeProjectRtmStatus(activityRequirements);
}

export function isRtmAwaitingReviewerAction(requirements = [], activityMeta = {}) {
  const status = resolveReviewerRtmStatus(requirements, activityMeta);
  if (['Approved', 'Returned'].includes(status)) return false;
  return ['Pending Review', 'Awaiting Review', 'Draft', 'Pending Approval'].includes(status);
}

export function isRtmReviewReadOnly(rtmReviewStatus) {
  return ['Approved', 'Returned'].includes(rtmReviewStatus);
}

export function getSubmittedRequirements(requirements = []) {
  return requirements.filter((item) => !['Pending', 'Draft'].includes(item.reviewStatus));
}

export function getRtmReviewFooterActions(requirements = [], rtmReviewStatus = null) {
  const submitted = getSubmittedRequirements(requirements);
  const readOnly = isRtmReviewReadOnly(rtmReviewStatus);

  if (readOnly) {
    return {
      readOnly: true,
      canApproveRtm: false,
      canReturnRtm: false,
    };
  }

  const hasPending = submitted.some((item) => item.reviewStatus === 'Pending Review');
  const allApproved =
    submitted.length > 0 && submitted.every((item) => item.reviewStatus === 'Approved');
  const anyRejected = submitted.some((item) =>
    ['Returned', 'Rejected'].includes(item.reviewStatus)
  );
  const allDecided = submitted.length > 0 && !hasPending;

  return {
    readOnly: false,
    canApproveRtm: allDecided && allApproved,
    canReturnRtm: allDecided && anyRejected,
  };
}

export function isRtmVisibleToReviewer(requirements = [], activityMeta = {}) {
  const rtmReviewStatus = activityMeta?.rtmReviewStatus;
  if (['Returned', 'Approved', 'Pending Review'].includes(rtmReviewStatus)) {
    return true;
  }

  const submitted = getSubmittedRequirements(requirements);
  if (submitted.length === 0) return false;

  return (
    submitted.some((item) => item.reviewStatus === 'Pending Review') ||
    submitted.some((item) => ['Approved', 'Returned', 'Rejected'].includes(item.reviewStatus))
  );
}

export function getRequirementsForProject(items, projectId) {
  return items.filter((item) => String(item.projectId) === String(projectId));
}

export function getRequirementsForActivity(items, projectId, activityId) {
  return items.filter(
    (item) =>
      String(item.projectId) === String(projectId) &&
      String(item.activityId) === String(activityId)
  );
}

export function validateActualStart(value, plannedStart) {
  if (!value) return '';

  if (plannedStart && value < plannedStart) {
    return 'Actual Start Date Cannot Be Earlier Than Planned Start Date.';
  }

  if (value > todayIso()) {
    return 'Actual Start Date Cannot Be Later Than Today.';
  }

  return '';
}

export function validateActualEnd(value, actualStart) {
  if (!value) return '';

  if (!actualStart) {
    return 'Actual End Date Requires An Actual Start Date.';
  }

  if (value < actualStart) {
    return 'Actual End Date Cannot Be Earlier Than Actual Start Date.';
  }

  if (value > todayIso()) {
    return 'Actual End Date Cannot Be Later Than Today.';
  }

  return '';
}

export function validatePlannedEnd(value, plannedStart) {
  if (!value) return 'Planned End Date Is Required.';

  if (plannedStart && value < plannedStart) {
    return 'Planned End Date Cannot Be Earlier Than Planned Start Date.';
  }

  return '';
}

/** Validate that requirement planning dates stay within the selected activity schedule. */
export function validateRequirementSchedule(plannedStart, plannedEnd, activity = null) {
  if (!activity) return {};

  const activityStart = activity.startDate ?? activity.planned_start_date ?? null;
  const activityEnd = activity.endDate ?? activity.planned_end_date ?? null;
  const errors = {};

  if (plannedStart && activityStart && plannedStart < activityStart) {
    errors.plannedStart = `Requirement start must be on or after the activity start (${activityStart}).`;
  }
  if (plannedEnd && activityEnd && plannedEnd > activityEnd) {
    errors.plannedEnd = `Requirement end must be on or before the activity end (${activityEnd}).`;
  }

  return errors;
}

export function enrichRtmItem(item) {
  return {
    ...item,
    implementationStatus: deriveImplementationStatus(item.actualStart, item.actualEnd),
  };
}

export function canEditRequirement(item) {
  return ['Pending', 'Returned'].includes(item.reviewStatus);
}

export function canDeleteRequirement(item) {
  return item.reviewStatus === 'Pending';
}

export function canReviewRequirement(item, rtmReviewStatus = null) {
  if (isRtmReviewReadOnly(rtmReviewStatus)) return false;
  return item.reviewStatus === 'Pending Review';
}

export function canUpdateProgress(item) {
  return item.reviewStatus === 'Approved';
}

export function hasSubmittableRequirements(requirements = []) {
  return requirements.some(
    (item) =>
      ['Pending', 'Returned'].includes(item.reviewStatus) &&
      item.srsReference?.trim() &&
      item.requirement?.trim()
  );
}

export function hasReturnableRtm(requirements = []) {
  return requirements.some(
    (item) => item.reviewStatus === 'Pending Review' || item.reviewStatus === 'Returned'
  );
}

export function getProjectRtmFooterActions(requirements = []) {
  if (requirements.length === 0) {
    return { canApprove: false, canReturn: false };
  }

  const statuses = requirements.map((item) => item.reviewStatus);
  const hasPendingReview = statuses.some((status) => status === 'Pending Review');
  const allApproved = statuses.every((status) => status === 'Approved');
  const anyReturned = statuses.some((status) => status === 'Returned');

  if (hasPendingReview) {
    return { canApprove: false, canReturn: false };
  }

  if (allApproved) {
    return { canApprove: true, canReturn: false };
  }

  if (anyReturned) {
    return { canApprove: false, canReturn: true };
  }

  return { canApprove: false, canReturn: false };
}
