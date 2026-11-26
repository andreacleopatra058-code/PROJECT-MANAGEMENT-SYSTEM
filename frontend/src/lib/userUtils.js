/**
 * @param {string | undefined | null} name
 * @returns {string}
 */
export function getInitials(name) {
  if (!name?.trim()) {
    return '?';
  }

  const parts = name.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * @param {string} role
 * @returns {string}
 */
const ROLE_LABELS = {
  admin: 'Project Admin',
  SA: 'Project Admin',
  'Project Admin': 'Project Admin',
  user: 'User',
  pr: 'Project Reviewer',
  PR: 'Project Reviewer',
  'Project Reviewer': 'Project Reviewer',
  pp: 'Project Planner',
  PP: 'Project Planner',
  'Project Planner': 'Project Planner',
  pc: 'Project Approver',
  PCA: 'Project Approver',
  'Project Approver': 'Project Approver',
  aud: 'System Auditor',
  AUD: 'System Auditor',
  'System Auditor': 'System Auditor',
};

export function formatRoleLabel(role) {
  if (!role) {
    return '';
  }

  return ROLE_LABELS[role] ?? role;
}
