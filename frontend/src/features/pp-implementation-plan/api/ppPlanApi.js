import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { fetchRegistrationUsers, fetchUserNameLookup } from '../../registration/api/registrationApi';
import {
  fetchImplementationPlan,
  fetchImplementationPlanMinutes,
  fetchProjectDocuments,
  fetchProjectTeamMembers,
} from '../../shared/api/projectsApi';
import {
  fetchProjectById,
  fetchProjectsWithFilters,
  filterProjectsForUser,
} from '../../shared/api/workflowProjectsApi';
import { WORKFLOW_PROJECT_FILTERS } from '../../../constants/workflow';
import {
  buildUserNameLookup,
  enrichPlanActivitiesWithUserNames,
  mapActivityPayloadToApi,
  mapPpPlanRow,
  mapPlanWorkflowStatus,
  mapProjectSummary,
} from '../../shared/utils/projectMappers';
import { appendPlanHistory, filterImplementationPlanDocuments, mapPlanDocumentForView } from '../../implementation-plan/utils/planReviewUtils';

async function loadPlanBundle(project, userLookup) {
  const projectId = project.project_id ?? project.id ?? project.projectId;
  const [planPayload, documents, apiMinutes] = await Promise.all([
    fetchImplementationPlan(projectId).catch(() => null),
    fetchProjectDocuments(projectId).catch(() => []),
    fetchImplementationPlanMinutes(projectId).catch(() => []),
  ]);

  const row = mapPpPlanRow(project, planPayload, userLookup);
  const planDocuments = filterImplementationPlanDocuments(documents).map((doc, index) =>
    mapPlanDocumentForView(doc, index, row)
  );

  return {
    ...row,
    documents: planDocuments,
    apiMinutes,
    remarks: row.reviewComments ?? '',
    remarksHistory: [],
    planHistory: [],
    previouslyReturned: row.status === 'Returned',
  };
}

/** Planning-phase projects assigned to the planner (for Prepare Plan dropdown). */
export async function fetchAssignedPlanningProjects(plannerId) {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.assignPlan);
  const scoped = plannerId ? filterProjectsForUser(projects, plannerId, 'pp') : projects;

  return scoped.map((project) => {
    const summary = mapProjectSummary(project);
    return {
      id: summary.id,
      projectId: summary.id,
      projectName: summary.projectName,
      category: summary.category,
      projectType: summary.projectType,
      assignedPlannerId: summary.assignedPlannerId,
    };
  });
}

/** @param {string | number | null} plannerId */
export async function fetchPpPlans(plannerId) {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.preparePlan);

  const scoped = filterProjectsForUser(projects, plannerId, 'pp');
  const userLookup = await fetchUserNameLookup().catch(() => new Map());

  return Promise.all(scoped.map((project) => loadPlanBundle(project, userLookup)));
}

/** @param {string | number} userId */
export async function fetchPpPlansForUser(userId) {
  return fetchPpPlans(userId);
}

/** @param {string | number} id — project id */
export async function fetchPpPlanById(id) {
  const project = await fetchProjectById(id);
  const userLookup = await fetchUserNameLookup().catch(() => new Map());
  return loadPlanBundle(project, userLookup);
}

/** @param {string | number} planId @param {Record<string, unknown>} activity */
export async function savePpActivity(planId, activity) {
  const body = mapActivityPayloadToApi(activity);
  const activityId = activity.id;
  const isTemporaryId =
    activityId == null || /^(temp-|pp-act-|new-)/.test(String(activityId));

  if (!isTemporaryId) {
    const response = await apiClient.put(
      API_ENDPOINTS.PROJECTS.PLAN_ACTIVITY(planId, activityId),
      body
    );
    unwrapApiData(response);
  } else {
    const response = await apiClient.post(API_ENDPOINTS.PROJECTS.PLAN_ACTIVITIES(planId), body);
    unwrapApiData(response);
  }

  return fetchPpPlanById(planId);
}

/**
 * Persist every activity currently shown in the plan editor before draft save or submission.
 * Existing database records are updated; temporary UI records are created.
 * @param {string | number} planId
 * @param {Array<Record<string, unknown>>} activities
 */
async function persistPlanActivities(planId, activities = [], remarks = '', deletedActivityIds = []) {
  for (const activityId of deletedActivityIds) {
    await deletePpActivity(planId, activityId, remarks);
  }

  for (const activity of activities) {
    const body = mapActivityPayloadToApi(activity);
    const activityId = activity.id;
    const isTemporaryId =
      activityId == null || /^(temp-|pp-act-|new-)/.test(String(activityId));

    const response = isTemporaryId
      ? await apiClient.post(API_ENDPOINTS.PROJECTS.PLAN_ACTIVITIES(planId), body)
      : await apiClient.put(API_ENDPOINTS.PROJECTS.PLAN_ACTIVITY(planId, activityId), body);

    const savedActivity = unwrapApiData(response);
    const savedActivityId =
      savedActivity?.plan_activity_id ?? savedActivity?.activity_id ?? savedActivity?.id ?? activityId;

    for (const document of activity.documents ?? []) {
      if (!document?.file) continue;
      await uploadPlanActivityDocument(
        planId,
        savedActivityId,
        document.file,
        'plan_deliverable',
        remarks
      );
    }
  }
}

/** @param {string | number} planId @param {{ activities?: Array<Record<string, unknown>>, remarks?: string }} payload */
export async function savePpPlanDraft(planId, payload) {
  await persistPlanActivities(
    planId,
    payload?.activities,
    payload?.remarks,
    payload?.deletedActivityIds
  );
  return fetchPpPlanById(planId);
}

/** @param {string | number} planId @param {{ activities?: Array<Record<string, unknown>>, remarks?: string }} payload */
export async function submitPpPlanForReview(planId, payload) {
  const remarks = payload?.remarks?.trim();
  if (!remarks) {
    throw new Error('Remarks are required when submitting the plan.');
  }

  await persistPlanActivities(planId, payload?.activities, remarks, payload?.deletedActivityIds);
  const response = await apiClient.post(API_ENDPOINTS.PROJECTS.PLAN_SUBMIT(planId), { remarks });
  unwrapApiData(response);
  return fetchPpPlanById(planId);
}

/** @param {string | number} plannerId */
export async function getPpPlanStats(plannerId) {
  const plans = await fetchPpPlans(plannerId);
  const activitiesDue = plans.reduce((count, plan) => {
    return (
      count +
      (plan.activities ?? []).filter(
        (activity) =>
          !activity.document &&
          activity.endDate &&
          activity.endDate <= new Date().toISOString().slice(0, 10)
      ).length
    );
  }, 0);

  return { activitiesDue };
}

/** @param {string | number} projectId */
export async function getApprovedActivitiesForProject(projectId) {
  const plan = await fetchPpPlanById(projectId);
  return (plan?.activities ?? []).filter(() => plan?.status === 'Approved');
}

/** @param {string | number} plannerId */
export async function getAllPlanActivitiesForPlanner(plannerId) {
  const plans = await fetchPpPlans(plannerId);
  return plans.flatMap((plan) =>
    (plan.activities ?? []).map((activity) => ({
      ...activity,
      projectId: plan.projectId,
      projectName: plan.projectName,
    }))
  );
}

export function getPlanExportPaths(projectId) {
  if (!projectId) return { excel: null, pdf: null };
  return {
    excel: API_ENDPOINTS.REPORTS.PLAN_EXCEL(projectId),
    pdf: API_ENDPOINTS.REPORTS.PLAN_PDF(projectId),
  };
}

export { fetchRegistrationUsers, fetchUserNameLookup, mapPlanWorkflowStatus };

export async function deletePpActivity(planId, activityId, remarks = '') {
  await apiClient.delete(API_ENDPOINTS.PROJECTS.PLAN_ACTIVITY(planId, activityId), {
    data: { remarks },
  });
  return fetchPpPlanById(planId);
}

export async function uploadPlanActivityDocument(
  planId,
  activityId,
  file,
  type = 'plan_deliverable',
  remarks = ''
) {
  if (!activityId) {
    throw new Error('Save the activity before uploading its deliverable document.');
  }
  const formData = new FormData();
  formData.append('type', type);
  formData.append('file', file);
  formData.append('plan_activity_id', activityId);
  if (remarks?.trim()) formData.append('remarks', remarks.trim());
  await apiClient.post(API_ENDPOINTS.PROJECTS.DOCUMENTS(planId), formData);
  return fetchPpPlanById(planId);
}

export async function fetchPlanTeamMembers(projectId) {
  return fetchProjectTeamMembers(projectId);
}

export async function enrichActivitiesWithNames(activities, userLookup) {
  return enrichPlanActivitiesWithUserNames(activities, userLookup ?? buildUserNameLookup([]));
}

export function appendLocalPlanHistory(plan, entry) {
  return appendPlanHistory(plan, entry);
}
