import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { unwrapList } from '../../../lib/apiHelpers';
import {
  fetchRtmRequirementDetail,
  fetchRtmRequirementRemarks,
  fetchRtmRequirementsForProject,
  fetchImplementationPlan,
} from '../../shared/api/projectsApi';
import {
  fetchProjectById,
  fetchProjectsWithFilters,
  filterProjectsForUser,
} from '../../shared/api/workflowProjectsApi';
import { WORKFLOW_PROJECT_FILTERS } from '../../../constants/workflow';
import {
  extractPlanPayload,
  mapPlanActivity,
  mapProjectSummary,
  mapRtmRequirement,
  mapRtmRequirementCreateBody,
  mapRtmWorkflowStatus,
  mapRequirementProgressBody,
  pickProjectId,
} from '../../shared/utils/projectMappers';
import {
  computeOverallImplementationStatus,
  enrichRtmItem,
  getRequirementsForActivity,
  getRequirementsForProject,
  hasUnpreparedPlanActivities,
  isPlanActivityPrepared,
  isRtmVisibleToReviewer,
  mapBackendRtmStatus,
  normalizeActivityRtms,
  resolveActivityRtmStatus,
  resolveReviewerRtmStatus,
} from '../utils/rtmUtils';
import { decodeActivityReference } from '../utils/rtmActivityRef';
import { appendRtmHistory } from '../utils/rtmViewUtils';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';

/** @type {Map<string, Array<{ id: string | number; name: string }>>} */
const planActivitiesCache = new Map();

/** @type {Map<string, Record<string, object>>} */
const activityRtmCache = new Map();

function indexActivityRtms(activities = []) {
  return normalizeActivityRtms(activities);
}

function cacheActivityRtms(projectId, activityRtms) {
  activityRtmCache.set(String(projectId), activityRtms);
}

export function getActivityRtmsForProject(projectId) {
  return activityRtmCache.get(String(projectId)) ?? {};
}

export function clearActivityRtmCache(projectId = null) {
  if (projectId == null) {
    activityRtmCache.clear();
    return;
  }
  activityRtmCache.delete(String(projectId));
}

function defaultActivityId(projectId) {
  return `${projectId}-rtm`;
}

function mapRequirementReviewStatus(requirement, project, activityRtms = {}, activityId = null) {
  const reviewStatus = String(
    requirement.review_status ?? requirement.reviewStatus ?? ''
  ).toLowerCase();
  const resolvedActivityId =
    activityId ??
    requirement?.plan_activity_id ??
    requirement?.planActivityId ??
    requirement?.activity?.plan_activity_id ??
    null;
  const activityMeta = resolvedActivityId ? activityRtms[String(resolvedActivityId)] : null;
  const activityRtm = String(activityMeta?.status ?? '').toLowerCase();
  const projectRtm = String(project?.rtm_status ?? project?.rtmStatus ?? 'draft').toLowerCase();
  const underReview = activityMeta?.status
    ? activityRtm === 'under_review'
    : projectRtm === 'under_review';

  if (reviewStatus === 'approved') return 'Approved';
  if (reviewStatus === 'rejected') return 'Returned';
  if (reviewStatus === 'pending' && underReview) return 'Pending Review';
  if (reviewStatus === 'pending') return 'Pending';

  const raw = String(requirement.status ?? 'pending').toLowerCase();
  if (raw === 'rejected') return 'Returned';
  if (raw === 'completed' || raw === 'ongoing') return 'Approved';
  if (raw === 'pending' && underReview) return 'Pending Review';
  if (raw === 'pending') return 'Pending';
  return 'Pending';
}

function resolveRequirementActivityId(requirement, fallbackActivityId = null, explicitActivityId = null) {
  const rawReference = requirement?.reference ?? requirement?.srs_reference;
  const decoded = decodeActivityReference(rawReference);

  return (
    explicitActivityId ??
    requirement?.plan_activity_id ??
    requirement?.planActivityId ??
    requirement?.activity?.plan_activity_id ??
    requirement?.activity?.planActivityId ??
    decoded.activityId ??
    fallbackActivityId ??
    null
  );
}

function mapMatrixRequirement(
  requirement,
  project,
  fallbackActivityId = null,
  explicitActivityId = null,
  activityRtms = {}
) {
  const projectId = pickProjectId(project);
  const rawReference = requirement.reference ?? requirement.srs_reference;
  const decoded = decodeActivityReference(rawReference);
  const resolvedActivityId =
    resolveRequirementActivityId(requirement, fallbackActivityId, explicitActivityId) ??
    defaultActivityId(projectId);
  const srsReference =
    requirement.plan_activity_id != null || requirement.planActivityId != null
      ? String(rawReference ?? '').trim()
      : decoded.srsReference;

  const mapped = mapRtmRequirement(
    {
      ...requirement,
      requirement_id: requirement.project_requirement_id ?? requirement.requirement_id ?? requirement.id,
      plan_activity_id: resolvedActivityId,
      activity: requirement.activity ?? null,
      srs_reference: srsReference,
      reference: srsReference,
      requirement: requirement.description ?? requirement.requirement,
      planned_start_date: requirement.planned_start_date,
      planned_end_date: requirement.planned_end_date,
      remark_history: requirement.remark_history ?? requirement.remarks_history,
      tests: requirement.tests ? Object.values(requirement.tests).filter(Boolean) : [],
    },
    project
  );

  return enrichRtmItem({
    ...mapped,
    srsReference,
    activityId: resolvedActivityId,
    activityName:
      mapped.activityName ??
      requirement.activity?.name ??
      requirement.activityName ??
      null,
    reviewStatus: mapRequirementReviewStatus(
      requirement,
      project,
      activityRtms,
      resolvedActivityId
    ),
  });
}

function filterRequirementsForActivity(requirements, activityId, planActivities = []) {
  const fallbackActivityId = planActivities[0]?.id ?? null;

  return requirements.filter((item) => {
    const itemActivityId = item.activityId ?? item.plan_activity_id ?? item.planActivityId;
    if (itemActivityId == null) {
      return fallbackActivityId != null && String(fallbackActivityId) === String(activityId);
    }
    return String(itemActivityId) === String(activityId);
  });
}

export class RtmRequirementPendingError extends Error {
  constructor(message = 'Requirement creation is awaiting approval.') {
    super(message);
    this.name = 'RtmRequirementPendingError';
    this.code = 'RTM_REQUIREMENT_PENDING';
  }
}

function extractProjectRequirementId(payload) {
  const raw = payload?.project_requirement_id ?? payload?.requirement_id ?? null;
  const numeric = Number(raw);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : null;
}

async function uploadRequirementDocuments(projectId, requirementId, documents = [], remarks = '') {
  const uploads = documents.filter((doc) => doc?.file instanceof File);
  if (!uploads.length) return;

  const resolvedRequirementId = extractProjectRequirementId({
    project_requirement_id: requirementId,
  });
  if (!resolvedRequirementId) {
    throw new Error(
      'Cannot upload SRS documents without a valid requirement ID. Save the requirement first, then upload the PDF.'
    );
  }

  const minuteRemarks =
    remarks.trim() ||
    `SRS document uploaded for RTM requirement ${resolvedRequirementId}.`;

  await Promise.all(
    uploads.map(async (doc) => {
      const formData = new FormData();
      formData.append('type', 'srs');
      formData.append('file', doc.file);
      formData.append('project_requirement_id', String(resolvedRequirementId));
      formData.append('remarks', minuteRemarks);
      await apiClient.post(API_ENDPOINTS.PROJECTS.DOCUMENTS(projectId), formData);
    })
  );
}

/** @param {string | number} projectId */
export async function fetchPlanActivitiesForProject(projectId) {
  const cacheKey = String(projectId);
  if (planActivitiesCache.has(cacheKey)) {
    return planActivitiesCache.get(cacheKey);
  }

  const planPayload = await fetchImplementationPlan(projectId).catch(() => null);
  const { activities } = extractPlanPayload(planPayload);
  const mapped = activities.map(mapPlanActivity).map((activity) => ({
    id: activity.id,
    name: activity.name,
    startDate: activity.startDate,
    endDate: activity.endDate,
  }));
  planActivitiesCache.set(cacheKey, mapped);
  return mapped;
}

export function clearPlanActivitiesCache(projectId = null) {
  if (projectId == null) {
    planActivitiesCache.clear();
    return;
  }
  planActivitiesCache.delete(String(projectId));
}

async function fetchRtmMatrix(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.RTM(projectId));
  return unwrapApiData(response);
}

async function loadProjectRtmContext(project, planActivities = []) {
  const projectId = pickProjectId(project);
  const matrix = await fetchRtmMatrix(projectId);
  const activityRtms = indexActivityRtms(matrix?.rtm?.activities ?? []);
  cacheActivityRtms(projectId, activityRtms);
  const requirements = (matrix?.requirements ?? []).map((requirement) =>
    mapMatrixRequirement(
      requirement,
      project,
      requirement.activity?.plan_activity_id ??
        requirement.activity?.planActivityId ??
        planActivities[0]?.id ??
        defaultActivityId(projectId),
      null,
      activityRtms
    )
  );

  return { requirements, activityRtms, matrix };
}

async function loadProjectRequirements(project, planActivities = []) {
  const { requirements } = await loadProjectRtmContext(project, planActivities);
  return requirements;
}

function finalizeCreatedRequirement(raw, project, data, planActivities) {
  const projectId = pickProjectId(project);
  const resolvedActivityId =
    data.activityId ??
    data.planActivityId ??
    planActivities[0]?.id ??
    defaultActivityId(projectId);
  const activityRtms = getActivityRtmsForProject(projectId);
  const mapped = mapMatrixRequirement(
    raw,
    project,
    resolvedActivityId,
    resolvedActivityId,
    activityRtms
  );

  return {
    ...mapped,
    id: mapped.id ?? extractProjectRequirementId(raw),
    projectId: pickProjectId(project),
    activityId: mapped.activityId ?? resolvedActivityId,
  };
}

function resolveActivityLastUpdated(activityRequirements, project) {
  const requirementDates = activityRequirements
    .map((item) => item.raw?.updated_at ?? item.updatedAt ?? null)
    .filter(Boolean)
    .map((value) => String(value).slice(0, 10));

  if (requirementDates.length > 0) {
    return requirementDates.sort().at(-1) ?? null;
  }

  if (activityRequirements.length > 0 && project.rtm_submitted_at) {
    return String(project.rtm_submitted_at).slice(0, 10);
  }

  return project.updated_at ? String(project.updated_at).slice(0, 10) : null;
}

function buildActivityRow(
  project,
  activity,
  allRequirements = [],
  planActivities = [],
  activityRtms = {}
) {
  const summary = mapProjectSummary(project);
  const projectId = summary.id;
  const activityRequirements = filterRequirementsForActivity(
    allRequirements,
    activity.id,
    planActivities
  );
  const approvedRequirements = activityRequirements.filter((item) => item.reviewStatus === 'Approved');
  const activityMeta = activityRtms[String(activity.id)] ?? null;
  const activityRtmStatus = resolveActivityRtmStatus(activityRequirements, {
    activityRtmStatus: activityMeta?.status,
  });
  const reviewerRtmStatus =
    resolveReviewerRtmStatus(activityRequirements, {
      rtmReviewStatus: activityMeta?.status
        ? mapBackendRtmStatus(activityMeta.status)
        : activityRtmStatus,
    }) ?? activityRtmStatus;

  return {
    projectId,
    projectCode: project.reference ?? project.project_code ?? String(projectId),
    projectName: summary.projectName,
    category: summary.category,
    projectType: summary.projectType ?? 'New Implementation',
    projectActivity: summary.activity ?? summary.projectName,
    assignedPlanner: summary.assignedPlanner,
    plannerId: summary.assignedPlannerId,
    projectStatus: summary.projectStatus ?? 'Ongoing',
    rtmStatus: activityRtmStatus,
    overallImplementation: computeOverallImplementationStatus(approvedRequirements),
    requirementCount: activityRequirements.length,
    rowId: `${projectId}-${activity.id}`,
    activityId: activity.id,
    activityName: activity.name,
    reviewerRtmStatus,
    lastUpdated: resolveActivityLastUpdated(activityRequirements, project),
  };
}

function buildProjectRow(project, requirements = [], planActivities = [], activityRtms = {}) {
  const fallbackActivity = planActivities[0] ?? {
    id: defaultActivityId(pickProjectId(project)),
    name: 'Requirements',
  };
  return buildActivityRow(project, fallbackActivity, requirements, planActivities, activityRtms);
}

export function buildRtmActivityRows(projects, items, plannerId = null) {
  const rows = projects.map((project) => {
    const projectId = pickProjectId(project);
    const requirements = getRequirementsForProject(items, projectId);
    return buildProjectRow(project, requirements);
  });

  if (plannerId) {
    return rows.filter((row) => String(row.plannerId) === String(plannerId));
  }

  return rows;
}

async function loadRtmRows(filtersList, userId = null, reviewerFilter = false, roleKey = 'pp') {
  const projects = await fetchProjectsWithFilters(filtersList);
  const scoped = userId ? filterProjectsForUser(projects, userId, roleKey) : projects;

  const rowGroups = await Promise.all(
    scoped.map(async (project) => {
      const projectId = pickProjectId(project);
      const planActivities = await fetchPlanActivitiesForProject(projectId);
      const context = await loadProjectRtmContext(project, planActivities).catch(() => ({
        requirements: [],
        activityRtms: {},
      }));
      const requirements = context.requirements ?? [];
      const activityRtms = context.activityRtms ?? {};

      const activities =
        planActivities.length > 0
          ? planActivities
          : [{ id: defaultActivityId(projectId), name: 'Requirements' }];

      const activityRows = activities.map((activity) =>
        buildActivityRow(project, activity, requirements, planActivities, activityRtms)
      );

      if (!reviewerFilter) {
        return activityRows;
      }

      return activityRows.filter((row) => {
        const activityRequirements = filterRequirementsForActivity(
          requirements,
          row.activityId,
          planActivities
        );
        return isRtmVisibleToReviewer(activityRequirements, {
          rtmReviewStatus: row.reviewerRtmStatus,
        });
      });
    })
  );

  return rowGroups.flat();
}

/** @param {string | number | null} plannerId */
export async function fetchRtmProjects(plannerId = null) {
  const rows = await loadRtmRows(WORKFLOW_PROJECT_FILTERS.prepareRtm, plannerId);
  // Planners initiate new RTM prep from the modal — only show activities already in progress.
  return rows.filter((row) => row.rtmStatus !== 'Not Started');
}

/** Projects that still have at least one plan activity without RTM preparation started. */
export async function fetchRtmEligibleProjects(plannerId = null) {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.prepareRtm);
  const scoped = filterProjectsForUser(projects, plannerId, 'pp');

  const eligible = await Promise.all(
    scoped.map(async (project) => {
      const projectId = pickProjectId(project);
      const planActivities = await fetchPlanActivitiesForProject(projectId);
      const requirements = await loadProjectRequirements(project, planActivities).catch(() => []);
      const activities =
        planActivities.length > 0
          ? planActivities
          : [{ id: defaultActivityId(projectId), name: 'Requirements' }];

      if (!hasUnpreparedPlanActivities(activities, requirements)) return null;

      const summary = mapProjectSummary(project);
      return {
        projectId: summary.id,
        projectName: summary.projectName,
        category: summary.category,
        projectType: summary.projectType ?? 'New Implementation',
        assignedPlanner: summary.assignedPlanner,
        plannerId: summary.assignedPlannerId,
      };
    })
  );

  return eligible.filter(Boolean);
}

export async function fetchRtmProjectsForReviewer(reviewerId = null) {
  const rows = await loadRtmRows(WORKFLOW_PROJECT_FILTERS.reviewRtm, reviewerId, true, 'pr');
  return rows.filter((row) =>
    ['Pending Review', 'Awaiting Review', 'Draft', 'Pending Approval', 'Returned', 'Approved'].includes(
      row.reviewerRtmStatus
    )
  );
}

export function peekRtmActivityRemarks(projectId, activityId) {
  const meta = getActivityRtmsForProject(projectId)[String(activityId)] ?? null;
  if (!meta) {
    return {
      remarks: '',
      remarksHistory: [],
      rtmHistory: [],
      lastUpdated: null,
      rtmReviewStatus: null,
    };
  }

  const cycles = Array.isArray(meta.cycles) ? meta.cycles : [];
  const remarksHistory = [];
  const rtmHistory = [];

  for (const cycle of cycles) {
    if (cycle.submission_remarks) {
      remarksHistory.push({
        id: `rtm-submit-${cycle.activity_rtm_cycle_id ?? cycle.cycle_number}`,
        date: cycle.submitted_at,
        author: cycle.submitted_by ? `User ${cycle.submitted_by}` : 'Project Planner',
        role: 'Project Planner',
        text: cycle.submission_remarks,
      });
      rtmHistory.push({
        date: cycle.submitted_at,
        role: 'Project Planner',
        status: 'RTM Submitted',
        comment: cycle.submission_remarks,
      });
    }
    if (cycle.review_remarks) {
      remarksHistory.push({
        id: `rtm-review-${cycle.activity_rtm_cycle_id ?? cycle.cycle_number}`,
        date: cycle.reviewed_at,
        author: cycle.reviewed_by ? `User ${cycle.reviewed_by}` : 'Project Reviewer',
        role: 'Project Reviewer',
        text: cycle.review_remarks,
      });
      rtmHistory.push({
        date: cycle.reviewed_at,
        role: 'Project Reviewer',
        status: cycle.decision === 'approved' ? 'RTM Approved' : 'RTM Returned',
        comment: cycle.review_remarks,
      });
    }
  }

  const latestSubmission = cycles.find((cycle) => cycle.submission_remarks);
  return {
    remarks: latestSubmission?.submission_remarks ?? '',
    remarksHistory,
    rtmHistory,
    lastUpdated: meta.reviewed_at ?? meta.submitted_at ?? null,
    rtmReviewStatus: mapBackendRtmStatus(meta.status),
  };
}

export function peekRtmItemsByActivity(projectId, activityId) {
  return [];
}

export function peekRtmItemById(id) {
  return null;
}

export async function getRtmActivityRemarks(projectId, activityId) {
  return peekRtmActivityRemarks(projectId, activityId);
}

/** Activity rows that have at least one approved requirement (SN2 — Update Requirements). */
export async function fetchRtmUpdateProjects(plannerId = null) {
  const rows = await loadRtmRows(WORKFLOW_PROJECT_FILTERS.updateRequirements, plannerId);
  return rows
    .map((row) => ({
      ...row,
      rtmStatus: 'Approved',
      overallImplementation: row.overallImplementation ?? 0,
    }))
    .filter((row) => row.requirementCount > 0);
}

export async function fetchRtmItems() {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.updateRequirements);
  const batches = await Promise.all(projects.map(loadProjectRequirements));
  return batches.flat();
}

/** @param {string | number} plannerId */
export async function fetchRtmItemsForPlanner(plannerId) {
  const items = await fetchRtmItems();
  return items.filter((item) => String(item.plannerId) === String(plannerId));
}

/** @deprecated Alias for fetchRtmItemsForPlanner — used by rtmSlice. */
export const fetchRtmItemsByPlanner = fetchRtmItemsForPlanner;

/** @param {string | number} projectId */
export async function fetchRtmItemsByProject(projectId) {
  const project = await fetchProjectById(projectId);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  return loadProjectRequirements(project, planActivities);
}

/** @param {string | number} projectId @param {string | number} activityId */
export async function fetchRtmItemsByActivity(projectId, activityId) {
  const items = await fetchRtmItemsByProject(projectId);
  return getRequirementsForActivity(items, projectId, activityId ?? defaultActivityId(projectId));
}

/** @param {string | number} projectId @param {string | number} requirementId */
export async function fetchRtmRequirementDetailForProject(projectId, requirementId) {
  const project = await fetchProjectById(projectId);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  const requirements = await loadProjectRequirements(project, planActivities);
  const item = requirements.find((row) => String(row.id) === String(requirementId));

  if (!item) {
    throw new Error('Requirement not found.');
  }

  if (item.remarksHistory?.length) {
    return item;
  }

  try {
    const remarksHistory = await fetchRtmRequirementRemarks(projectId, requirementId);
    return { ...item, remarksHistory };
  } catch {
    return item;
  }
}

/** @param {string | number} id @param {string | number} [projectId] */
export async function fetchRtmItemById(id, projectId = null) {
  if (projectId) {
    return fetchRtmRequirementDetailForProject(projectId, id);
  }

  const projects = await fetchProjectsWithFilters([
    ...WORKFLOW_PROJECT_FILTERS.prepareRtm,
    ...WORKFLOW_PROJECT_FILTERS.updateRequirements,
  ]);
  for (const project of projects) {
    const pid = pickProjectId(project);
    try {
      const item = await fetchRtmRequirementDetailForProject(pid, id);
      if (item) return item;
    } catch {
      // continue
    }
  }

  return null;
}

/** @param {Record<string, unknown>} data */
export async function createRtmRequirement(data) {
  const projectId = data.projectId;
  const response = await apiClient.post(
    API_ENDPOINTS.PROJECTS.RTM_REQUIREMENTS(projectId),
    mapRtmRequirementCreateBody(data)
  );
  const created = unwrapApiData(response);
  const responseMessage = response.data?.message ?? '';
  const project = await fetchProjectById(projectId);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  clearPlanActivitiesCache(projectId);
  clearActivityRtmCache(projectId);

  const hasUploads = data.documents?.some((doc) => doc?.file instanceof File);

  if (response.status === 202) {
    const pendingMessage =
      responseMessage ||
      (hasUploads
        ? 'Requirement creation is awaiting approval. Upload the SRS document after the change is approved.'
        : 'Requirement creation is awaiting approval.');
    throw new RtmRequirementPendingError(pendingMessage);
  }

  const requirementId = extractProjectRequirementId(created);

  if (hasUploads) {
    if (!requirementId) {
      throw new Error(
        'Requirement was saved but no requirement ID was returned. SRS upload was not attempted.'
      );
    }
    try {
      await uploadRequirementDocuments(projectId, requirementId, data.documents, data.remarks);
    } catch (uploadError) {
      const savedItems = await loadProjectRequirements(project, planActivities).catch(() => []);
      const savedItem = savedItems.find((row) => String(row.id) === String(requirementId));
      const uploadMessage = uploadError?.message || 'SRS document upload failed.';
      throw new Error(
        savedItem
          ? `${uploadMessage} The requirement was saved — you can retry the document upload later.`
          : uploadMessage
      );
    }
  }

  if (requirementId && hasUploads) {
    const items = await loadProjectRequirements(project, planActivities);
    const item = items.find((row) => String(row.id) === String(requirementId));
    if (item) {
      const resolvedActivityId =
        data.activityId ?? data.planActivityId ?? planActivities[0]?.id ?? defaultActivityId(projectId);
      return {
        ...item,
        activityId: item.activityId ?? resolvedActivityId,
      };
    }
  }

  return finalizeCreatedRequirement(created, project, data, planActivities);
}

/** @param {string | number} id @param {Record<string, unknown>} data */
export async function updateRtmRequirement(id, data) {
  const projectId = data.projectId;
  const body = {
    ...mapRtmRequirementCreateBody(data),
    remarks: data.remarks?.trim(),
  };
  const response = await apiClient.put(
    API_ENDPOINTS.PROJECTS.RTM_REQUIREMENT(projectId, id),
    body
  );
  const updated = unwrapApiData(response);
  const project = await fetchProjectById(projectId);
  await uploadRequirementDocuments(projectId, id, data.documents, body.remarks);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  const items = await loadProjectRequirements(project, planActivities);
  const item = items.find((row) => String(row.id) === String(id));
  if (item) return item;
  return mapMatrixRequirement(
    updated,
    project,
    data.activityId ?? planActivities[0]?.id ?? defaultActivityId(projectId),
    data.activityId ?? null,
    getActivityRtmsForProject(projectId)
  );
}

/** @param {string | number} id @param {string | number} [projectId] */
export async function deleteRtmRequirement(id, projectId = null, remarks = '') {
  if (!projectId) throw new Error('Project id is required.');
  const remarksError = validateMinuteRemarks(remarks);
  if (remarksError) throw new Error(remarksError);
  await apiClient.delete(API_ENDPOINTS.PROJECTS.RTM_REQUIREMENT(projectId, id), {
    data: {
      remarks: remarks.trim(),
    },
  });
  return true;
}

/** @param {{ projectId: string | number; itemIds?: Array<string | number>; activityId?: string | number; remarks?: string }} payload */
export async function submitRtmForReview({ projectId, activityId, remarks = '' }) {
  const remarksError = validateMinuteRemarks(remarks);
  if (remarksError) throw new Error(remarksError);
  const body = {
    remarks: remarks.trim(),
  };
  if (activityId != null) {
    body.plan_activity_id = activityId;
  }

  const endpoint =
    activityId != null
      ? API_ENDPOINTS.PROJECTS.RTM_ACTIVITY_SUBMIT(projectId, activityId)
      : API_ENDPOINTS.PROJECTS.RTM_SUBMIT(projectId);

  const response = await apiClient.post(endpoint, body);
  unwrapApiData(response);
  clearActivityRtmCache(projectId);
  return fetchRtmItemsByProject(projectId);
}

/** @param {{ projectId: string | number; activityId?: string | number; remarks?: string; reviewerName?: string }} payload */
export async function approveRtmActivity({ projectId, activityId, remarks = '' }) {
  const remarksError = validateMinuteRemarks(remarks);
  if (remarksError) throw new Error(remarksError);
  const body = {
    remarks: remarks.trim(),
  };
  if (activityId != null) {
    body.plan_activity_id = activityId;
  }

  const endpoint =
    activityId != null
      ? API_ENDPOINTS.PROJECTS.RTM_ACTIVITY_APPROVE(projectId, activityId)
      : API_ENDPOINTS.PROJECTS.RTM_APPROVE(projectId);

  const response = await apiClient.post(endpoint, body);
  unwrapApiData(response);
  clearActivityRtmCache(projectId);
  return fetchRtmItemsByProject(projectId);
}

/** @param {{ projectId: string | number; activityId?: string | number; comments?: string; reviewerName?: string }} payload */
export async function returnRtmActivity({ projectId, activityId, comments = '' }) {
  const remarksError = validateMinuteRemarks(comments);
  if (remarksError) throw new Error(remarksError);
  const body = {
    remarks: comments.trim(),
  };
  if (activityId != null) {
    body.plan_activity_id = activityId;
  }

  const endpoint =
    activityId != null
      ? API_ENDPOINTS.PROJECTS.RTM_ACTIVITY_RETURN(projectId, activityId)
      : API_ENDPOINTS.PROJECTS.RTM_RETURN(projectId);

  const response = await apiClient.post(endpoint, body);
  unwrapApiData(response);
  clearActivityRtmCache(projectId);
  return fetchRtmItemsByProject(projectId);
}

export async function saveRtmReviewDraft() {
  return null;
}

export async function approveRtmForProject(projectId) {
  return approveRtmActivity({ projectId });
}

export async function reviewRtmItem(id, { decision, comments }, projectId = null) {
  if (!projectId) throw new Error('Project id is required.');

  const decisionMap = {
    approve: 'approved',
    approved: 'approved',
    reject: 'rejected',
    rejected: 'rejected',
    return: 'rejected',
    returned: 'rejected',
  };

  const response = await apiClient.post(
    API_ENDPOINTS.PROJECTS.RTM_REQUIREMENT_REVIEW(projectId, id),
    {
      decision: decisionMap[String(decision ?? '').toLowerCase()] ?? 'approved',
      remarks: comments?.trim() || 'Requirement reviewed by project reviewer.',
    }
  );
  unwrapApiData(response);
  clearActivityRtmCache(projectId);
  const project = await fetchProjectById(projectId);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  const { requirements } = await loadProjectRtmContext(project, planActivities);
  const updated = requirements.find((item) => String(item.id) === String(id));

  if (!updated) throw new Error('Reviewed requirement was not returned by the RTM matrix.');
  return updated;
}

export async function returnRtmToPlanner(projectId, comments) {
  return returnRtmActivity({ projectId, comments });
}

/** @param {string | number} id @param {Record<string, unknown>} payload */
export async function updateRtmProgress(id, payload) {
  const projectId = payload.projectId;
  const response = await apiClient.put(
    API_ENDPOINTS.PROJECTS.RTM_REQUIREMENT_PROGRESS(projectId, id),
    mapRequirementProgressBody(payload)
  );
  const updated = unwrapApiData(response);

  let remarksHistory = [];
  try {
    remarksHistory = await fetchRtmRequirementRemarks(projectId, id);
  } catch {
    remarksHistory = [];
  }

  const project = await fetchProjectById(projectId);
  return {
    ...mapMatrixRequirement(updated, project, null, null, getActivityRtmsForProject(projectId)),
    remarksHistory,
  };
}

/**
 * Record a FAT/SAT/UAT test result for a requirement (PP, execution phase).
 * @param {string | number} requirementId
 * @param {{ projectId: string | number, type: 'FAT' | 'SAT' | 'UAT', result: 'pass' | 'fail', remarks: string, testedAt: string, evidence?: File | null }} payload
 */
export async function recordRequirementTest(requirementId, payload) {
  const { projectId, type, result, remarks, testedAt, evidence } = payload;

  const formData = new FormData();
  formData.append('type', type);
  formData.append('result', result);
  formData.append('remarks', remarks.trim());
  formData.append('tested_at', testedAt);
  if (evidence instanceof File) {
    formData.append('evidence', evidence);
  }

  const response = await apiClient.post(
    API_ENDPOINTS.PROJECTS.RTM_REQUIREMENT_TESTS(projectId, requirementId),
    formData
  );
  unwrapApiData(response);

  clearActivityRtmCache(projectId);
  const project = await fetchProjectById(projectId);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  const { requirements } = await loadProjectRtmContext(project, planActivities);
  const updated = requirements.find((item) => String(item.id) === String(requirementId));

  if (!updated) {
    throw new Error('Requirement was not returned by the RTM matrix after recording the test.');
  }
  return updated;
}

/**
 * Finalize a passing UAT result so it satisfies the closure gate (PR, execution phase).
 * @param {string | number} requirementId
 * @param {string | number} testId
 * @param {string | number} projectId
 * @param {string} remarks
 */
export async function finalizeUatTest(requirementId, testId, projectId, remarks) {
  const response = await apiClient.post(
    API_ENDPOINTS.PROJECTS.RTM_TEST_UAT_FINALIZE(projectId, requirementId, testId),
    { remarks }
  );
  unwrapApiData(response);

  clearActivityRtmCache(projectId);
  const project = await fetchProjectById(projectId);
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  const { requirements } = await loadProjectRtmContext(project, planActivities);
  const updated = requirements.find((item) => String(item.id) === String(requirementId));

  if (!updated) {
    throw new Error('Requirement was not returned by the RTM matrix after finalizing UAT.');
  }
  return updated;
}

/**
 * Requirements (across the reviewer's execution-phase projects) with a passing UAT
 * result, whether still awaiting PR finalization or already finalized.
 * @param {string | number | null} reviewerId
 */
export async function fetchUatFinalizationQueue(reviewerId = null) {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.updateRequirements);
  const scoped = reviewerId ? filterProjectsForUser(projects, reviewerId, 'pr') : projects;

  const rowGroups = await Promise.all(
    scoped.map(async (project) => {
      const projectId = pickProjectId(project);
      const planActivities = await fetchPlanActivitiesForProject(projectId);
      const summary = mapProjectSummary(project);
      const { requirements } = await loadProjectRtmContext(project, planActivities).catch(() => ({
        requirements: [],
      }));

      return requirements
        .map((item) => ({
          item,
          uatTest: (item.tests ?? []).find(
            (test) => test.type === 'UAT' && test.result === 'Pass'
          ),
        }))
        .filter(({ uatTest }) => Boolean(uatTest))
        .map(({ item, uatTest }) => ({
          rowId: `${projectId}-${item.id}`,
          projectId,
          projectName: summary.projectName,
          category: summary.category,
          activityName: item.activityName,
          requirementId: item.id,
          srsReference: item.srsReference,
          requirement: item.requirement,
          testId: uatTest.id,
          testedAt: uatTest.testedAt,
          remarks: uatTest.remarks,
          finalizedAt: uatTest.finalizedAt,
          finalizedBy: uatTest.finalizedBy,
          status: uatTest.finalizedAt ? 'Finalized' : 'Awaiting Finalization',
        }));
    })
  );

  return rowGroups.flat();
}

export async function getRtmStats() {
  const items = await fetchRtmItems();
  return {
    rtmApprovalsPending: items.filter((item) => item.reviewStatus === 'Pending Review').length,
  };
}

export function getProjectActivities(projectId) {
  return planActivitiesCache.get(String(projectId)) ?? [];
}

export function isRtmActivityPrepared(projectId, activityId, requirements = []) {
  return filterRequirementsForActivity(
    requirements,
    activityId,
    getProjectActivities(projectId)
  ).length > 0;
}

export function getUnpreparedProjectActivities(
  projectId,
  { includeActivityId = null, requirements = [], activities = null } = {}
) {
  const activityList = activities == null ? getProjectActivities(projectId) : activities;
  const isUnprepared = (activity) => !isPlanActivityPrepared(requirements, activity.id);

  if (includeActivityId) {
    return activityList.filter(
      (activity) =>
        String(activity.id) === String(includeActivityId) || isUnprepared(activity)
    );
  }

  return activityList.filter(isUnprepared);
}

export function buildRtmProjectsFromItems(registrations, items) {
  return buildRtmActivityRows(registrations, items);
}

export async function fetchRtmMatrixForProject(projectId) {
  return fetchRtmMatrix(projectId);
}

export function buildRtmHistoryEntry(entry) {
  return appendRtmHistory({ rtmHistory: [] }, entry)[0];
}

export {
  computeProjectRtmStatus,
  resolveReviewerRtmStatus,
  getRequirementsForActivity,
  getRequirementsForProject,
} from '../utils/rtmUtils';
