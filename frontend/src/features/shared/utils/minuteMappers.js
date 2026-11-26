import { normalizeApiDate } from '../../../utils/dates';

/** @param {Record<string, unknown>} minute */
function inferMinuteRole(minute) {
  const action = String(minute.action ?? '').toLowerCase();
  const module = String(minute.module ?? '').toLowerCase();

  if (
    action.includes('plan_submitted') ||
    action.includes('plan_activity') ||
    action.includes('planner_assigned')
  ) {
    return 'Project Planner';
  }

  if (
    action.includes('plan_approved') ||
    action.includes('plan_returned') ||
    action.includes('project_registered') ||
    action.includes('project_details') ||
    action.includes('registration_submitted')
  ) {
    return 'Project Reviewer';
  }

  if (action.includes('recommendation')) {
    return 'Project Approver';
  }

  if (action.includes('rtm_') || action.includes('requirement')) {
    return module === 'rtm' ? 'Project Planner' : 'Project Reviewer';
  }

  if (module === 'implementation_plan') return 'Project Planner';
  if (module === 'registration') return 'Project Reviewer';
  if (module === 'recommendation') return 'Project Approver';
  if (module === 'execution') return 'Project Planner';
  if (module === 'closure') return 'Project Reviewer';

  return 'Project Team';
}

/** @param {Record<string, unknown>} minute */
export function mapProjectMinute(minute) {
  const performer = minute.performer ?? minute.user ?? {};
  const performerName =
    (typeof performer === 'object' && performer !== null ? performer.name : null) ??
    minute.performer_name ??
    minute.performerName ??
    null;

  const date =
    normalizeApiDate(minute.created_at ?? minute.createdAt ?? minute.date ?? minute.performed_at) ??
    '';

  return {
    id: minute.project_minute_id ?? minute.id,
    name: performerName ?? '—',
    role: inferMinuteRole(minute),
    date,
    status: minute.action_title ?? minute.action ?? '—',
    comment: minute.remarks ?? minute.comment ?? '',
  };
}

/** @param {Array<Record<string, unknown>>} minutes @param {string} module */
export function filterMinutesByModule(minutes, module) {
  return minutes.filter((minute) => String(minute.module ?? '').toLowerCase() === module);
}
