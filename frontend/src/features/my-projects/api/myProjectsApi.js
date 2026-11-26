import { fetchProjects } from '../../shared/api/projectsApi';
import { fetchProjectById } from '../../shared/api/workflowProjectsApi';
import { mapProjectSummary, mapProjectTeamMemberOptions, pickProjectId } from '../../shared/utils/projectMappers';
import {
  fetchExecutionProjectBundle,
  fetchProjectDocuments,
  fetchProjectMinutes,
} from '../../shared/api/projectsApi';
import { mapApiProjectToRegistration, mapDocument } from '../../registration/utils/registrationMappers';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';

function mapDashboardProject(project) {
  const summary = mapProjectSummary(project);
  return {
    id: summary.id,
    projectName: summary.projectName,
    category: summary.category,
    registeredBy: project.reviewer?.name ?? project.creator?.name ?? '—',
    status: summary.projectStatus ?? summary.workflowStatus ?? 'Ongoing',
    overallProgress: summary.overallProgress ?? 0,
    assignedPlanner: summary.assignedPlanner,
    assignedPlannerId: summary.assignedPlannerId,
  };
}

export async function fetchViewProjects({ role, userId }) {
  const projects = await fetchProjects();
  const resolvedUserId = userId ?? null;

  if (role === 'pp') {
    return projects
      .filter((project) => {
        const plannerId = project.planner_id ?? project.plannerId ?? project.planner?.user_id;
        return !resolvedUserId || String(plannerId) === String(resolvedUserId);
      })
      .map(mapDashboardProject);
  }

  if (role === 'pr') {
    return projects
      .filter((project) => {
        const reviewerId = project.reviewer_id ?? project.reviewerId ?? project.reviewer?.user_id;
        return !resolvedUserId || String(reviewerId) === String(resolvedUserId);
      })
      .map(mapDashboardProject);
  }

  if (role === 'pc') {
    return projects
      .filter((project) => {
        const pcaId = project.pca_id ?? project.pcaId ?? project.pca?.user_id;
        return !resolvedUserId || String(pcaId) === String(resolvedUserId);
      })
      .map(mapDashboardProject);
  }

  return projects.map(mapDashboardProject);
}

/** @deprecated Use fetchViewProjects — kept for existing dashboard imports. */
export async function fetchMyProjects(plannerId) {
  const projects = await fetchViewProjects({ role: 'pp', userId: plannerId });
  return projects;
}

export async function fetchMyProjectsForUser(email, userId) {
  return fetchViewProjects({ email, role: 'pp', userId });
}

export function getMyProjectsStats(plannerId) {
  return fetchMyProjects(plannerId).then((projects) => ({
    activeProjects: projects.filter((project) => project.status !== 'Blocked').length,
  }));
}

export async function fetchProjectViewDetail(projectId) {
  const [project, progressProject, rawDocuments, minutes] = await Promise.all([
    fetchProjectById(projectId),
    fetchExecutionProjectBundle(projectId).catch(() => null),
    fetchProjectDocuments(projectId).catch(() => []),
    fetchProjectMinutes(projectId).catch(() => []),
  ]);

  const dashboard = mapDashboardProject(project);
  const registration = mapApiProjectToRegistration(project);
  const teamMembers = mapProjectTeamMemberOptions(project);
  const documents = rawDocuments.map((document) => {
    const mapped = mapDocument(document);
    const documentId = mapped.documentId ?? document.project_document_id ?? document.id;
    const fileName = mapped.name ?? document.file_name ?? 'Document';

    return {
      id: documentId,
      documentId,
      name: fileName,
      fileName,
      label: document.type ?? document.document_type ?? fileName,
      downloadPath:
        mapped.downloadPath ??
        (documentId ? API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(projectId, documentId) : null),
    };
  });

  return {
    ...dashboard,
    projectType: registration.projectType ?? '—',
    activity: registration.activity ?? '—',
    description: registration.description ?? '',
    dictAnnualPlan: registration.annualPlanReference ?? '—',
    budget: registration.budget ?? 0,
    implementationTeam:
      project.implementation_team ??
      project.implementationTeam ?? formatTeamNames(teamMembers),
    teamMembers,
    dateRegistered: registration.dateRegistered ?? null,
    documents,
    minutes,
    progressProject,
    raw: project,
  };
}

function formatTeamNames(members) {
  return members.length ? members.map((member) => member.name).join(', ') : '—';
}

export function resolveProjectId(project) {
  return pickProjectId(project);
}
