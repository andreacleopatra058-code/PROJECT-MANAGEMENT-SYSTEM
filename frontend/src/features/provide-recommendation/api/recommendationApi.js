import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { fetchImplementationPlan, fetchProjectDocuments } from '../../shared/api/projectsApi';
import {
  fetchProjectById,
  fetchProjectsWithFilters,
  filterProjectsForUser,
} from '../../shared/api/workflowProjectsApi';
import { WORKFLOW_PROJECT_FILTERS } from '../../../constants/workflow';
import { mapReviewPlanRow, mapRtmWorkflowStatus } from '../../shared/utils/projectMappers';
import { fetchUserNameLookup } from '../../registration/api/registrationApi';
import {
  fetchPlanActivitiesForProject,
  fetchRtmItemsByProject,
  getActivityRtmsForProject,
} from '../../rtm/api/rtmApi';
import { allPlanActivitiesHaveApprovedRtm } from '../../rtm/utils/rtmUtils';
import {
  filterImplementationPlanDocuments,
  mapPlanDocumentForView,
} from '../../implementation-plan/utils/planReviewUtils';
import { getRecommendationTypeForCategory } from '../utils/recommendationUtils';

function defaultActivityId(projectId) {
  return `${projectId}-rtm`;
}

async function projectHasFullyApprovedRtm(project) {
  const projectId = project.project_id ?? project.id ?? project.projectId;
  const planActivities = await fetchPlanActivitiesForProject(projectId);
  const requirements = await fetchRtmItemsByProject(projectId).catch(() => []);
  const activityRtms = getActivityRtmsForProject(projectId);
  const activities =
    planActivities.length > 0
      ? planActivities
      : [{ id: defaultActivityId(projectId), name: 'Requirements' }];

  return allPlanActivitiesHaveApprovedRtm(activities, requirements, { activityRtms });
}

function mapRecommendationRow(project, planPayload, userLookup, documents = []) {
  const base = mapReviewPlanRow(project, planPayload, userLookup);
  const planDocuments = filterImplementationPlanDocuments(documents).map((doc, index) =>
    mapPlanDocumentForView(doc, index, base)
  );
  const recommendations = project.recommendations ?? [];
  const latest = recommendations[recommendations.length - 1] ?? null;
  const decision = latest?.decision ?? 'pending';

  return {
    id: base.projectId,
    projectId: base.projectId,
    projectName: base.projectName,
    category: base.category,
    projectType: base.projectType,
    assignedPlanner: base.submittedBy,
    projectReviewer: project.reviewer?.name ?? project.reviewer_name ?? '—',
    projectCoordinator: project.pca?.name ?? project.pca_name ?? '—',
    planStatus: base.status,
    rtmStatus: mapRtmWorkflowStatus(project.rtm_status ?? project.rtmStatus),
    phase: project.phase ?? 'planning',
    recommendationStatus:
      decision === 'approved' || decision === 'Approved'
        ? 'Recommended'
        : 'Awaiting Recommendation',
    recommendationType: latest?.category ?? getRecommendationTypeForCategory(base.category),
    recommendationNotes: latest?.remarks ?? '',
    recommendationDate: latest?.decided_at
      ? String(latest.decided_at).slice(0, 10)
      : latest?.created_at
        ? String(latest.created_at).slice(0, 10)
        : null,
    lastUpdated: base.lastUpdated,
    planSubmittedDate: base.dateSubmitted,
    planApprovedDate: base.status === 'Approved' ? base.lastUpdated : null,
    activities: base.activities ?? [],
    documents: planDocuments,
  };
}

async function loadRecommendationProject(project, userLookup) {
  const projectId = project.project_id ?? project.id ?? project.projectId;
  const [planPayload, documents] = await Promise.all([
    fetchImplementationPlan(projectId).catch(() => null),
    fetchProjectDocuments(projectId).catch(() => []),
  ]);
  return mapRecommendationRow(project, planPayload, userLookup, documents);
}

export async function fetchRecommendations() {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.recommendation);

  const userLookup = await fetchUserNameLookup().catch(() => new Map());
  const rows = await Promise.all(
    projects.map(async (project) => {
      if (!(await projectHasFullyApprovedRtm(project))) {
        return null;
      }

      const item = await loadRecommendationProject(project, userLookup);
      if (item.planStatus !== 'Approved' || item.rtmStatus !== 'Approved') {
        return null;
      }
      if (!['Awaiting Recommendation', 'Recommended'].includes(item.recommendationStatus)) {
        return null;
      }
      return item;
    })
  );

  return rows.filter(Boolean);
}

export async function fetchRecommendationByProjectId(projectId) {
  const project = await fetchProjectById(projectId);
  if (!(await projectHasFullyApprovedRtm(project))) {
    return null;
  }

  const userLookup = await fetchUserNameLookup().catch(() => new Map());
  const item = await loadRecommendationProject(project, userLookup);
  return item.planStatus === 'Approved' && item.rtmStatus === 'Approved' ? item : null;
}

export async function submitRecommendation(projectId, { recommendationType, recommendationNotes }) {
  const project = await fetchProjectById(projectId);
  const expectedType = getRecommendationTypeForCategory(project.category);
  if (!recommendationType || recommendationType !== expectedType) {
    throw new Error(
      expectedType
        ? `Recommendation must be ${expectedType} for ${project.category} projects.`
        : 'Recommendation is required.'
    );
  }

  const notes = recommendationNotes?.trim() ?? '';
  if (!notes) {
    throw new Error('Notes are required.');
  }

  await apiClient.post(API_ENDPOINTS.PROJECTS.RECOMMENDATION(projectId), {
    category: recommendationType,
    remarks: notes,
  });

  const approveResponse = await apiClient.post(
    API_ENDPOINTS.PROJECTS.RECOMMENDATION_APPROVE(projectId),
    { remarks: notes }
  );
  unwrapApiData(approveResponse);

  return fetchRecommendationByProjectId(projectId);
}

export async function fetchRecommendationsForCoordinator(pcaId) {
  const items = await fetchRecommendations();
  return filterProjectsForUser(items, pcaId, 'pca');
}

export async function validateExecutionGate(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.EXECUTION_GATE(projectId));
  return unwrapApiData(response);
}

export async function transitionProjectToExecution(projectId, remarks) {
  const response = await apiClient.post(API_ENDPOINTS.PROJECTS.TRANSITION_EXECUTION(projectId), {
    remarks: remarks.trim(),
  });
  return unwrapApiData(response);
}

export function mapProjectRecommendationStatus(project) {
  const recommendations = project.recommendations ?? [];
  const latest = recommendations[recommendations.length - 1];
  if (!latest) return 'Awaiting Recommendation';
  return latest.decision === 'approved' ? 'Recommended' : 'Awaiting Recommendation';
}

export function mapProjectRtmStatusFromProject(project) {
  return mapRtmWorkflowStatus(project.rtm_status ?? project.rtmStatus);
}
