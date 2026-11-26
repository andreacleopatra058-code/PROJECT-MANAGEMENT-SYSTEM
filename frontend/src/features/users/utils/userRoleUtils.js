/**
 * @param {import('../../authentication/types/auth.types').ApiRole} role
 * @returns {boolean}
 */
export function isActiveRole(role) {
  const pivot = role.pivot;

  if (!pivot) {
    return true;
  }

  return pivot.status === 'active' && !pivot.revoked_at;
}

/**
 * @param {{ roles?: import('../../authentication/types/auth.types').ApiRole[] } | null | undefined} user
 * @returns {import('../../authentication/types/auth.types').ApiRole[]}
 */
export function getActiveUserRoles(user) {
  return (user?.roles ?? []).filter(isActiveRole);
}

/**
 * @param {import('../../authentication/types/auth.types').ApiRole[]} roles
 * @returns {number}
 */
export function countActiveRoleAssignments(roles) {
  return roles.filter(isActiveRole).length;
}

export const PROJECT_CATEGORY_OPTIONS = [
  { label: 'System', value: 'System' },
  { label: 'Infrastructure', value: 'Infrastructure' },
  { label: 'Security', value: 'Security' },
];

/** @param {import('../../authentication/types/auth.types').ApiRole | null | undefined} role */
export function isProjectApproverRole(role) {
  return ['PCA', 'Project Approver', 'Project Coordinator / Approver', 'Project Coordinator']
    .includes(role?.name);
}
