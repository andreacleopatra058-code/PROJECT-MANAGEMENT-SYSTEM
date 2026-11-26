import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { pickField, unwrapList } from '../../../lib/apiHelpers';

function unwrapPaginatedProjects(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return unwrapList(data);
}

function dedupeProjects(projects) {
  const seen = new Set();
  return projects.filter((project) => {
    const id = pickField(project, 'project_id', 'id', 'projectId');
    if (id == null || seen.has(String(id))) return false;
    seen.add(String(id));
    return true;
  });
}

/** @param {Record<string, unknown>} [params] */
export async function fetchProjectsPage(params = {}) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.LIST, {
    params: { per_page: 100, ...params },
  });
  return unwrapPaginatedProjects(unwrapApiData(response));
}

/** @param {Array<Record<string, unknown>>} filtersList */
export async function fetchProjectsWithFilters(filtersList = []) {
  if (!filtersList.length) {
    return fetchProjectsPage();
  }

  const batches = await Promise.all(filtersList.map((filters) => fetchProjectsPage(filters)));
  return dedupeProjects(batches.flat());
}

/** @param {string | number} projectId */
export async function fetchProjectById(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.DETAIL(projectId));
  return unwrapApiData(response);
}

/** @param {Record<string, unknown>} project @param {string | number | null} userId */
export function isAssignedToUser(project, userId, roleKey) {
  if (!userId) return true;

  const normalizedRole = String(roleKey ?? '').toLowerCase();
  if (normalizedRole === 'pp' || normalizedRole === 'planner') {
    const plannerId = pickField(project, 'planner_id', 'plannerId', 'assigned_planner_id', 'assignedPlannerId');
    const planner = project.planner ?? project.assigned_planner ?? project.assignedPlanner;
    const nestedId =
      planner && typeof planner === 'object'
        ? pickField(planner, 'user_id', 'id', 'userId')
        : null;
    return [plannerId, nestedId].some((value) => value != null && String(value) === String(userId));
  }

  if (normalizedRole === 'pr' || normalizedRole === 'reviewer') {
    const reviewerId = pickField(project, 'reviewer_id', 'reviewerId');
    const reviewer = project.reviewer;
    const nestedId =
      reviewer && typeof reviewer === 'object'
        ? pickField(reviewer, 'user_id', 'id', 'userId')
        : null;
    return [reviewerId, nestedId].some((value) => value != null && String(value) === String(userId));
  }

  if (normalizedRole === 'pc' || normalizedRole === 'pca') {
    const pcaId = pickField(project, 'pca_id', 'pcaId');
    const pca = project.pca;
    const nestedId =
      pca && typeof pca === 'object' ? pickField(pca, 'user_id', 'id', 'userId') : null;
    return [pcaId, nestedId].some((value) => value != null && String(value) === String(userId));
  }

  return true;
}

export function filterProjectsForUser(projects, userId, roleKey) {
  if (!userId) return projects;
  return projects.filter((project) => isAssignedToUser(project, userId, roleKey));
}
