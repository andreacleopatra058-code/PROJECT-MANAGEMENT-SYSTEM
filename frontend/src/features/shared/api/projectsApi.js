import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { unwrapList } from '../../../lib/apiHelpers';
import {
  filterMinutesByModule,
  mapProjectMinute,
} from '../utils/minuteMappers';
import {
  extractPlanPayload,
  extractRtmRequirements,
  mapExecutionProject,
  mapPlanActivity,
  mapProjectTeamMemberOptions,
  mapProjectSummary,
  mapRemarkHistoryEntry,
  mapRtmRequirement,
  pickProjectId,
} from '../utils/projectMappers';

export async function fetchProjects() {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.LIST);
  const data = unwrapApiData(response);
  return unwrapList(data).map(mapProjectSummary);
}

/** @param {string | number} projectId */
export async function fetchProjectDetail(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.DETAIL(projectId));
  return unwrapApiData(response);
}

/** @param {string | number} projectId */
export async function fetchImplementationPlan(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.IMPLEMENTATION_PLAN(projectId));
  return unwrapApiData(response);
}

/** @param {string | number} projectId */
export async function fetchProjectTeamMembers(projectId) {
  const project = await fetchProjectDetail(projectId);
  return mapProjectTeamMemberOptions(project);
}

/** @param {string | number} projectId */
export async function fetchExecutionStatus(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.EXECUTION_STATUS(projectId));
  return unwrapApiData(response);
}

/** @param {string | number} projectId */
export async function fetchProjectDocuments(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.DOCUMENTS(projectId));
  return unwrapList(unwrapApiData(response));
}

/** @param {string | number} projectId */
export async function fetchActivityRemarks(projectId, activityId) {
  const response = await apiClient.get(
    API_ENDPOINTS.PROJECTS.ACTIVITY_REMARKS(projectId, activityId)
  );
  return unwrapList(unwrapApiData(response)).map(mapRemarkHistoryEntry);
}

/** @param {string | number} projectId */
export async function fetchExecutionProjectBundle(projectId) {
  const [project, planPayload, executionPayload, documents] = await Promise.all([
    fetchProjectDetail(projectId),
    fetchImplementationPlan(projectId).catch(() => null),
    fetchExecutionStatus(projectId).catch(() => null),
    fetchProjectDocuments(projectId).catch(() => []),
  ]);

  const progressProject = mapExecutionProject(project, planPayload, executionPayload, documents);

  progressProject.activities = await Promise.all(
    progressProject.activities.map(async (activity) => {
      try {
        const remarksHistory = await fetchActivityRemarks(projectId, activity.id);
        return { ...activity, remarksHistory };
      } catch {
        return activity;
      }
    })
  );

  return progressProject;
}

/** @param {string | number} projectId */
export async function fetchRtmRequirementsForProject(projectId) {
  let project;
  let requirements = [];

  try {
    const rtmResponse = await apiClient.get(API_ENDPOINTS.PROJECTS.RTM(projectId));
    const rtmPayload = unwrapApiData(rtmResponse);
    project =
      (rtmPayload && typeof rtmPayload === 'object' && (rtmPayload.project ?? rtmPayload)) ||
      (await fetchProjectDetail(projectId));
    requirements = extractRtmRequirements(rtmPayload);
  } catch {
    // Fall back to project detail when the dedicated RTM endpoint is unavailable.
  }

  if (!requirements.length) {
    project = project ?? (await fetchProjectDetail(projectId));
    requirements = extractRtmRequirements(project);
  }

  if (!requirements.length) return [];

  return Promise.all(
    requirements.map(async (req) => {
      const mapped = mapRtmRequirement(req, project);
      const requirementId = mapped.id;

      try {
        const remarksHistory = await fetchRtmRequirementRemarks(projectId, requirementId);
        return { ...mapped, remarksHistory };
      } catch {
        return mapped;
      }
    })
  );
}

/** @param {string | number} projectId @param {string | number} requirementId */
export async function fetchRtmRequirementRemarks(projectId, requirementId) {
  const response = await apiClient.get(
    API_ENDPOINTS.PROJECTS.RTM_REQUIREMENT_REMARKS(projectId, requirementId)
  );
  return unwrapList(unwrapApiData(response)).map(mapRemarkHistoryEntry);
}

/** @param {string | number} projectId @param {string | number} requirementId */
export async function fetchRtmRequirementDetail(projectId, requirementId) {
  const project = await fetchProjectDetail(projectId);
  const requirements = extractRtmRequirements(project);
  const match = requirements.find(
    (req) =>
      String(pickProjectId(req) ?? req.requirement_id ?? req.id) === String(requirementId) ||
      String(req.requirement_id ?? req.id) === String(requirementId)
  );

  if (!match) {
    throw new Error('Requirement Not Found.');
  }

  const mapped = mapRtmRequirement(match, project);

  try {
    const remarksHistory = await fetchRtmRequirementRemarks(projectId, requirementId);
    return { ...mapped, remarksHistory };
  } catch {
    return mapped;
  }
}

/** @param {string | number} projectId @param {Record<string, unknown>} [params] */
async function fetchProjectMinutesRaw(projectId, params = {}) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.MINUTES(projectId), {
    params: { per_page: 100, ...params },
  });
  return unwrapList(unwrapApiData(response));
}

/** @param {string | number} projectId */
export async function fetchRtmProjectMinutes(projectId) {
  let rawMinutes = await fetchProjectMinutesRaw(projectId, { module: 'rtm' });

  if (!rawMinutes.length) {
    rawMinutes = filterMinutesByModule(await fetchProjectMinutesRaw(projectId), 'rtm');
  }

  return rawMinutes.map(mapProjectMinute);
}

/** @param {string | number} projectId @param {Record<string, unknown>} [params] */
export async function fetchProjectMinutes(projectId, params = {}) {
  const rawMinutes = await fetchProjectMinutesRaw(projectId, params);
  return rawMinutes.map(mapProjectMinute);
}

/** @param {string | number} projectId */
export async function fetchImplementationPlanMinutes(projectId) {
  let rawMinutes = await fetchProjectMinutesRaw(projectId, { module: 'implementation_plan' });

  if (!rawMinutes.length) {
    rawMinutes = filterMinutesByModule(await fetchProjectMinutesRaw(projectId), 'implementation_plan');
  }

  return rawMinutes.map(mapProjectMinute);
}

/** @param {string | number} projectId */
export async function fetchPlanActivities(projectId) {
  const payload = await fetchImplementationPlan(projectId);
  return extractPlanPayload(payload).activities.map(mapPlanActivity);
}

export { mapProjectSummary };
