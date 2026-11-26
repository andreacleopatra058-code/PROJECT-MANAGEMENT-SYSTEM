import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { enrichProgressProject } from '../utils/progressUtils';
import {
  fetchExecutionProjectBundle,
  fetchProjects,
} from '../../shared/api/projectsApi';
import {
  fetchProjectsWithFilters,
  filterProjectsForUser,
} from '../../shared/api/workflowProjectsApi';
import { WORKFLOW_PROJECT_FILTERS } from '../../../constants/workflow';
import { mapActivityProgressBody } from '../../shared/utils/projectMappers';

async function listExecutionProjects(userId = null) {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.updateProjectStatus);

  const scoped = filterProjectsForUser(projects, userId, 'pp');
  const bundles = await Promise.all(
    scoped.map(async (project) => {
      const projectId = project.project_id ?? project.id ?? project.projectId;
      try {
        return await fetchExecutionProjectBundle(projectId);
      } catch {
        return null;
      }
    })
  );

  return bundles.filter(Boolean).map(enrichProgressProject);
}

export async function fetchProgressForPlanner(plannerId) {
  return listExecutionProjects(plannerId);
}

export async function fetchProgressForUser(userId) {
  return listExecutionProjects(userId);
}

export async function fetchAllProgressProjects() {
  return listExecutionProjects(null);
}

export async function fetchProgressProject(projectId) {
  const project = await fetchExecutionProjectBundle(projectId);
  return enrichProgressProject(project);
}

export async function updateActivityProgress(projectId, activityId, updates) {
  const response = await apiClient.put(
    API_ENDPOINTS.PROJECTS.ACTIVITY_PROGRESS(projectId, activityId),
    mapActivityProgressBody(updates)
  );
  unwrapApiData(response);
  return fetchProgressProject(projectId);
}

export async function uploadActivityDocument(projectId, activityId, documentId, file, remarks) {
  const formData = new FormData();
  formData.append('type', 'activity_evidence');
  formData.append('file', file);
  formData.append('plan_activity_id', activityId);
  formData.append('remarks', remarks);

  await apiClient.post(API_ENDPOINTS.PROJECTS.DOCUMENTS(projectId), formData);
  return fetchProgressProject(projectId);
}

export async function returnActivityDocument(projectId, activityId, documentId, remarks) {
  await apiClient.post(API_ENDPOINTS.PROJECTS.EXECUTION_DOCUMENT_REVIEW(projectId, documentId), {
    decision: 'returned',
    remarks,
  });
  return fetchProgressProject(projectId);
}

export async function approveActivityDocument(projectId, documentId, remarks) {
  await apiClient.post(API_ENDPOINTS.PROJECTS.EXECUTION_DOCUMENT_REVIEW(projectId, documentId), {
    decision: 'approved',
    remarks,
  });
  return fetchProgressProject(projectId);
}

export async function getProgressStats(plannerId) {
  const projects = await fetchProgressForPlanner(plannerId);
  return {
    progressUpdatesNeeded: projects.reduce((count, project) => {
      const pending = (project.activities ?? []).filter((activity) => {
        const status = activity.status ?? activity.projectStatus;
        return status !== 'Completed';
      }).length;
      return count + pending;
    }, 0),
  };
}

export function computeProjectOverallStatus(activities) {
  if (!activities?.length) return 'Not Started';
  if (activities.every((activity) => activity.status === 'Completed')) return 'Completed';
  if (activities.some((activity) => activity.status === 'Ongoing')) return 'Ongoing';
  return 'Not Started';
}

export function getProgressReportPath(projectId) {
  return projectId ? API_ENDPOINTS.REPORTS.PROJECT_PROGRESS(projectId) : null;
}

export function getDocumentDownloadPath(projectId, documentId) {
  return API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(projectId, documentId);
}

export async function fetchProgressReport(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.REPORTS.PROJECT_PROGRESS(projectId));
  return unwrapApiData(response);
}

export async function fetchProjectsForDashboard() {
  return fetchProjects();
}
