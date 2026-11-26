import { formatRoleLabel } from '../../../lib/userUtils';
import { normalizeRoleKeys } from '../../../constants/roleMapping';

/**
 * @param {import('../types/auth.types').ApiRole} role
 * @returns {boolean}
 */
function isActiveRole(role) {
  const pivot = role.pivot;

  if (!pivot) {
    return true;
  }

  return pivot.status === 'active' && !pivot.revoked_at;
}

/**
 * Maps backend user payloads to the normalized UI session user.
 * @param {import('../types/auth.types').ApiUser} apiUser
 * @returns {import('../types/auth.types').AuthUser}
 */
export function mapApiUser(apiUser) {
  return {
    id: apiUser.user_id,
    name: apiUser.name,
    email: apiUser.email,
    roles: normalizeRoleKeys(
      (apiUser.roles ?? []).filter(isActiveRole).map((role) => role.name)
    ),
  };
}

/**
 * @param {import('../types/auth.types').ApiUser} apiUser
 * @returns {string}
 */
export function mapUserStatus(apiUser) {
  return apiUser.status === '1' ? 'Active' : 'Inactive';
}

/**
 * @param {import('../types/auth.types').ApiUser} apiUser
 * @returns {string}
 */
export function mapUserRolesLabel(apiUser) {
  return (apiUser.roles ?? [])
    .filter(isActiveRole)
    .map((role) => formatRoleLabel(role.name))
    .join(', ');
}
