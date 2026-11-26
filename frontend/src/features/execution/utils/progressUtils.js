import { todayIso } from '../../../utils/dates';

export function deriveActivityStatus(actualStart, actualEnd) {
  if (!actualStart) return 'Not Started';
  if (!actualEnd) return 'Ongoing';
  return 'Completed';
}

export function computeOverallImplementationStatus(activities = []) {
  if (activities.length === 0) return 0;

  const total = activities.reduce((sum, activity) => {
    const status = deriveActivityStatus(activity.actualStart, activity.actualEnd);
    if (status === 'Completed') return sum + 100;
    if (status === 'Ongoing') return sum + 50;
    return sum;
  }, 0);

  return Math.round(total / activities.length);
}

export function deriveProjectStatus(activities = []) {
  if (activities.length === 0) return 'Not Started';

  const statuses = activities.map((activity) =>
    deriveActivityStatus(activity.actualStart, activity.actualEnd)
  );

  if (statuses.every((status) => status === 'Completed')) return 'Completed';
  if (statuses.every((status) => status === 'Not Started')) return 'Not Started';
  return 'Ongoing';
}

export function enrichProgressProject(project) {
  const activities = project.activities ?? [];
  return {
    ...project,
    overallProgress: computeOverallImplementationStatus(activities),
    projectStatus: deriveProjectStatus(activities),
  };
}

export function buildProjectProgressMinutes(project) {
  const minutes = [];

  for (const activity of project?.activities ?? []) {
    const status = deriveActivityStatus(activity.actualStart, activity.actualEnd);

    for (const entry of activity.remarksHistory ?? []) {
      if (!entry?.text?.trim()) continue;
      minutes.push({
        id: `${activity.id}-${entry.date}-${entry.text.slice(0, 12)}`,
        name: entry.author ?? project.assignedPlanner ?? 'Project Planner',
        role: 'Project Planner',
        date: entry.date ?? '',
        status: status === 'Completed' ? 'Progress Update' : 'Update Progress',
        comment: `${activity.name}\n\nRemark:\n"${entry.text.trim()}"`,
      });
    }
  }

  return minutes;
}

export function validateActualStart(value, plannedStart, isFirstUpdate) {
  if (isFirstUpdate && !value) {
    return 'Actual Start Date Is Required For The First Progress Update.';
  }

  if (!value) return '';

  if (plannedStart && value < plannedStart) {
    return 'Actual Start Date Cannot Be Earlier Than Planned Start Date.';
  }

  if (value > todayIso()) {
    return 'Actual Start Date Cannot Be Later Than Today.';
  }

  return '';
}

export function validateActualEnd(value, actualStart) {
  if (!value) return '';

  if (!actualStart) {
    return 'Actual End Date Requires An Actual Start Date.';
  }

  if (value < actualStart) {
    return 'Actual End Date Cannot Be Earlier Than Actual Start Date.';
  }

  if (value > todayIso()) {
    return 'Actual End Date Cannot Be Later Than Today.';
  }

  return '';
}

export function getLatestRemark(remarksHistory = []) {
  if (remarksHistory.length === 0) return null;
  return remarksHistory[remarksHistory.length - 1];
}

export function formatDateRange(start, end, ongoingLabel = 'Present') {
  if (!start) return '—';
  const startLabel = start;
  if (!end) return `${startLabel} – ${ongoingLabel}`;
  return `${startLabel} – ${end}`;
}
