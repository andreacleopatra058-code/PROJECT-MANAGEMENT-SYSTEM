import {
  computeOverallProgress,
  DEFAULT_PR_NAME,
  getProjectById,
  mapRegistrationStatusToProjectStatus,
  MOCK_TEAM_MEMBERS,
} from '../../shared/data/projects';
import {
  formatBudget,
  getRegistrationDocuments,
  getTeamMembers,
} from '../../registration/utils/registrationViewUtils';
import { PROJECT_VIEW_ENRICHMENT } from '../data/projectViewData';

export { formatBudget };

function mapRegistrationDocToTableRow(doc, project) {
  return {
    id: doc.key,
    name: doc.label,
    documentType: 'PDF',
    uploadedBy: project.registeredBy ?? DEFAULT_PR_NAME,
    uploadedDate: project.dateRegistered,
    fileName: doc.name,
    previewUrl: doc.previewUrl ?? null,
    downloadPath: doc.downloadPath ?? null,
  };
}

export function buildProjectDocuments(project, enrichment = {}) {
  if (enrichment.documents?.length) {
    return enrichment.documents;
  }

  return getRegistrationDocuments(project).map((doc) =>
    mapRegistrationDocToTableRow(doc, project)
  );
}

export function buildProjectViewDetail(projectId) {
  const project = getProjectById(projectId);
  if (!project) return null;

  const enrichment = PROJECT_VIEW_ENRICHMENT[projectId] ?? {};
  const overallProgress = computeOverallProgress(projectId);

  return {
    id: project.id,
    projectName: project.projectName,
    category: project.category,
    projectType: enrichment.projectType ?? project.projectType ?? 'New Implementation',
    activity: enrichment.activity ?? project.activity ?? '—',
    dictAnnualPlan: enrichment.dictAnnualPlan ?? '—',
    description: project.description ?? '—',
    budget: project.budget,
    implementationTeam: enrichment.implementationTeam ?? 'ICT Directorate',
    teamMembers: getTeamMembers(project, MOCK_TEAM_MEMBERS),
    assignedPlanner: project.assignedPlanner ?? '—',
    assignedPlannerId: project.assignedPlannerId,
    registeredBy: project.registeredBy ?? DEFAULT_PR_NAME,
    dateRegistered: project.dateRegistered,
    status: mapRegistrationStatusToProjectStatus(project.status, overallProgress),
    overallProgress,
    documents: buildProjectDocuments(project, enrichment),
    minutes: enrichment.minutes ?? [],
  };
}
