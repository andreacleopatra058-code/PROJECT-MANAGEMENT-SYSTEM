import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { normalizeCategoryLabel, mapDocument } from '../../registration/utils/registrationMappers';
import {
  fetchProjectsWithFilters,
} from '../../shared/api/workflowProjectsApi';
import { fetchProjectDocuments, fetchProjectTeamMembers } from '../../shared/api/projectsApi';
import { WORKFLOW_PROJECT_FILTERS } from '../../../constants/workflow';
import { mapProjectSummary, pickProjectId } from '../../shared/utils/projectMappers';

async function mapClosureProject(project) {
  const summary = mapProjectSummary(project);
  const projectId = pickProjectId(project);

  let gate = {
    activitiesCompleted: false,
    rtmClear: false,
    uatFinalized: false,
    documentsReviewed: false,
    passed: false,
  };

  try {
    const response = await apiClient.get(API_ENDPOINTS.PROJECTS.CLOSURE_VALIDATION(projectId));
    gate = unwrapApiData(response);
  } catch {
    // Keep defaults when validation is unavailable.
  }

  const [teamMembers, documents] = await Promise.all([
    fetchProjectTeamMembers(projectId).catch(() => []),
    fetchProjectDocuments(projectId).catch(() => []),
  ]);

  const phase = summary.workflowStage;
  const statusRaw = String(summary.workflowStatus ?? '').toLowerCase();
  let status = 'Blocked';

  if (phase === 'archived' || statusRaw === 'closed') {
    status = 'Closed';
  } else if (gate.passed || statusRaw === 'ready_for_closure') {
    status = 'Ready to Close';
  }

  return {
    id: projectId,
    projectId,
    projectName: summary.projectName,
    category: normalizeCategoryLabel(summary.category),
    status,
    gateActivities: gate.activitiesCompleted ?? false,
    gateRtm: gate.rtmClear ?? false,
    gateUat: gate.uatFinalized ?? false,
    gateDocuments: gate.documentsReviewed ?? false,
    gateTransactions: gate.noPendingStructuralTransactions ?? false,
    overallProgress: summary.overallProgress,
    assignedPlanner: summary.assignedPlanner,
    registeredDate: project.submitted_at ?? project.created_at ?? null,
    dateCompleted: project.closed_at ? String(project.closed_at).slice(0, 10) : null,
    closureDocuments: documents
      .filter((doc) => String(doc.type ?? '').startsWith('closure_'))
      .map(mapDocument),
    team: Array.from(new Map(teamMembers.map((member) => [member.id, member.name])).values()).filter(
      Boolean
    ),
    raw: project,
  };
}

export async function fetchClosureProjects() {
  const projects = await fetchProjectsWithFilters(WORKFLOW_PROJECT_FILTERS.closure);

  return Promise.all(projects.map(mapClosureProject));
}

export async function fetchClosureProjectById(id) {
  const projects = await fetchClosureProjects();
  return projects.find((item) => String(item.id) === String(id)) ?? null;
}

export async function closeProject(id, { remarks }) {
  const response = await apiClient.post(API_ENDPOINTS.PROJECTS.CLOSURE_APPROVE(id), {
    remarks: remarks?.trim() ?? '',
  });
  unwrapApiData(response);
  return fetchClosureProjectById(id);
}

export async function getClosureStats() {
  const projects = await fetchClosureProjects();
  return {
    readyToClose: projects.filter((project) => project.status === 'Ready to Close').length,
  };
}

export async function fetchClosureValidation(projectId) {
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.CLOSURE_VALIDATION(projectId));
  return unwrapApiData(response);
}

export async function uploadClosureDocument(projectId, file, remarks) {
  const formData = new FormData();
  formData.append('type', 'closure_report');
  formData.append('file', file);
  formData.append('remarks', remarks?.trim() ?? '');

  await apiClient.post(API_ENDPOINTS.PROJECTS.CLOSURE_DOCUMENTS(projectId), formData);
  return fetchClosureProjectById(projectId);
}

export async function approveClosureDocument(projectId, documentId, remarks) {
  await apiClient.post(API_ENDPOINTS.PROJECTS.CLOSURE_DOCUMENT_REVIEW(projectId, documentId), {
    decision: 'approved',
    remarks,
  });
  return fetchClosureProjectById(projectId);
}

export async function returnClosureDocument(projectId, documentId, remarks) {
  await apiClient.post(API_ENDPOINTS.PROJECTS.CLOSURE_DOCUMENT_REVIEW(projectId, documentId), {
    decision: 'returned',
    remarks,
  });
  return fetchClosureProjectById(projectId);
}
