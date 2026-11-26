import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { fetchUserNameLookup } from '../../registration/api/registrationApi';
import {
  fetchImplementationPlan,
  fetchImplementationPlanMinutes,
  fetchProjectDocuments,
} from '../../shared/api/projectsApi';
import {
  fetchProjectById,
  fetchProjectsWithFilters,
} from '../../shared/api/workflowProjectsApi';
import { WORKFLOW_PROJECT_FILTERS } from '../../../constants/workflow';
import { mapReviewPlanRow } from '../../shared/utils/projectMappers';
import {
  appendPlanHistory,
  filterImplementationPlanDocuments,
  mapPlanDocumentForView,
} from '../utils/planReviewUtils';

const REVIEWABLE_PLAN_STATUSES = ['Pending Review', 'Submitted', 'Returned', 'Approved'];

async function loadReviewPlan(project, userLookup) {
  const projectId = project.project_id ?? project.id ?? project.projectId;
  const [planPayload, documents, apiMinutes] = await Promise.all([
    fetchImplementationPlan(projectId).catch(() => null),
    fetchProjectDocuments(projectId).catch(() => []),
    fetchImplementationPlanMinutes(projectId).catch(() => []),
  ]);
  const row = mapReviewPlanRow(project, planPayload, userLookup);
  const planDocuments = filterImplementationPlanDocuments(documents).map((doc, index) =>
    mapPlanDocumentForView(doc, index, row)
  );

  return {
    ...row,
    documents: planDocuments,
    apiMinutes,
    plannerRemarks: row.reviewComments ?? '',
    planHistory: [],
    remarksHistory: [],
    previouslyReturned: row.status === 'Returned',
  };
}

export async function fetchImplementationPlans() {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.reviewPlan);

  const userLookup = await fetchUserNameLookup().catch(() => new Map());
  const rows = await Promise.all(projects.map((project) => loadReviewPlan(project, userLookup)));
  return rows.filter((plan) => REVIEWABLE_PLAN_STATUSES.includes(plan.status));
}

/** @param {string | number} id — plan id or project id */
export async function fetchImplementationPlanById(id) {
  const project = await fetchProjectById(id);
  const userLookup = await fetchUserNameLookup().catch(() => new Map());
  return loadReviewPlan(project, userLookup);
}

/** @param {string | number} id @param {{ decision: string; comments?: string }} payload */
export async function reviewImplementationPlan(id, { decision, comments }) {
  if (!comments?.trim()) {
    throw new Error('Remarks Are Required When Reviewing A Plan.');
  }

  const endpoint =
    decision === 'approve'
      ? API_ENDPOINTS.PROJECTS.PLAN_APPROVE(id)
      : API_ENDPOINTS.PROJECTS.PLAN_RETURN(id);

  const response = await apiClient.post(endpoint, {
    remarks: comments?.trim() ?? '',
  });
  unwrapApiData(response);

  const plan = await fetchImplementationPlanById(id);
  const reviewerName = plan.projectReviewer ?? plan.reviewerName ?? null;

  if (decision === 'approve') {
    return {
      ...plan,
      status: 'Approved',
      approvalComments: comments?.trim() || null,
      planHistory: appendPlanHistory(plan, {
        date: new Date().toISOString().slice(0, 10),
        name: reviewerName ?? '—',
        role: 'Project Reviewer',
        status: 'Plan Approved',
        comment: comments?.trim() || 'Plan approved.',
      }),
    };
  }

  return {
    ...plan,
    status: 'Returned',
    reviewComments: comments?.trim() || null,
    planHistory: appendPlanHistory(plan, {
      date: new Date().toISOString().slice(0, 10),
      name: reviewerName ?? '—',
      role: 'Project Reviewer',
      status: 'Plan Returned',
      comment: comments?.trim() || '',
    }),
  };
}

export async function getImplementationPlanStats() {
  const plans = await fetchImplementationPlans();
  return {
    plansToReview: plans.filter((plan) => ['Submitted', 'Pending Review'].includes(plan.status))
      .length,
  };
}

export function getPlanExportPaths(projectId) {
  if (!projectId) return { excel: null, pdf: null };
  return {
    excel: API_ENDPOINTS.REPORTS.PLAN_EXCEL(projectId),
    pdf: API_ENDPOINTS.REPORTS.PLAN_PDF(projectId),
  };
}
