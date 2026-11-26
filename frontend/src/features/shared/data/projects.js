import { initialRegistrations, MOCK_PLANNERS, MOCK_TEAM_MEMBERS } from '../../registration/data/mockData';
import { initialProjectProgress } from '../../execution/data/mockData';
import { computeOverallImplementationStatus } from '../../execution/utils/progressUtils';

export { MOCK_PLANNERS, MOCK_TEAM_MEMBERS };

export const DEFAULT_PR_NAME = 'Asha Mbelwa';

/** @param {string} email */
export function getPlannerIdForUser(email) {
  const map = {
    'pp@example.com': 'pp-1',
    'pp2@example.com': 'pp-2',
    'joseph.kileo@example.com': 'pp-2',
    'fatuma.hassan@example.com': 'pp-3',
    'emmanuel.nyoni@example.com': 'pp-4',
  };
  return map[email] ?? 'pp-1';
}

/** Resolve the authenticated user's planner id for API filtering. */
export function resolvePlannerId(user) {
  if (!user) return null;
  if (user.id != null) return user.id;
  if (user.email) return getPlannerIdForUser(user.email);
  return null;
}

/** Resolve the authenticated user's reviewer id for API filtering. */
export function resolveReviewerId(user) {
  if (!user) return null;
  if (user.id != null) return user.id;
  const map = {
    'pr@example.com': 'pr-1',
    'reviewer@example.com': 'pr-1',
  };
  if (user.email && map[user.email]) {
    return map[user.email];
  }
  return null;
}

/** @param {string} plannerId */
export function getProjectsByPlanner(plannerId) {
  return initialRegistrations.filter((project) => project.assignedPlannerId === plannerId);
}

export function getAllAssignedProjects() {
  return initialRegistrations.filter((project) => project.assignedPlannerId);
}

export function getProjectById(projectId) {
  return initialRegistrations.find((project) => project.id === projectId) ?? null;
}

export function computeOverallProgress(projectId) {
  const progressProject = initialProjectProgress.find((item) => item.projectId === projectId);
  if (!progressProject || progressProject.activities.length === 0) {
    return 0;
  }

  return computeOverallImplementationStatus(progressProject.activities);
}

export function mapRegistrationStatusToProjectStatus(registrationStatus, overallProgress) {
  if (registrationStatus === 'Blocked') {
    return 'Blocked';
  }

  if (registrationStatus === 'Draft') {
    return 'Not Started';
  }

  if (overallProgress === 0) {
    return 'Not Started';
  }

  return 'In Progress';
}

function mapProjectToViewRow(project) {
  const overallProgress = computeOverallProgress(project.id);

  return {
    id: project.id,
    projectName: project.projectName,
    category: project.category,
    registeredBy: project.registeredBy ?? DEFAULT_PR_NAME,
    status: mapRegistrationStatusToProjectStatus(project.status, overallProgress),
    overallProgress,
    assignedPlannerId: project.assignedPlannerId,
    assignedPlanner: project.assignedPlanner ?? '—',
  };
}

/** @param {string} plannerId */
export function buildMyProjects(plannerId) {
  return getProjectsByPlanner(plannerId).map(mapProjectToViewRow);
}

/** Projects visible to the Project Reviewer for general inspection. */
export function buildReviewerProjects() {
  return initialRegistrations
    .filter((project) => project.status !== 'Draft')
    .map(mapProjectToViewRow);
}

/** Projects visible to the Project Coordinator / Approver for general inspection. */
export function buildCoordinatorProjects() {
  return getApprovedPlanProjects().map(mapProjectToViewRow);
}

/** Projects with PR-approved plans eligible for PC recommendation. */
export function getApprovedPlanProjects() {
  return initialRegistrations.filter((project) => project.planStatus === 'Approved');
}

export function getProjectsAwaitingRecommendation() {
  return getApprovedPlanProjects().filter(
    (project) => project.recommendationStatus === 'Awaiting Recommendation'
  );
}

export function getRecommendedProjects() {
  return getApprovedPlanProjects().filter((project) => project.recommendationStatus === 'Recommended');
}
