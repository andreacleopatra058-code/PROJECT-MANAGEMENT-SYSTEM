/**
 * Maps backend role names and codes to frontend navigation role keys.
 * Auth responses may use codes (PR, SA) or display names (Project Reviewer, Project Admin).
 */
export const BACKEND_ROLE_TO_NAV_KEY = {
  admin: 'admin',
  SA: 'admin',
  'Project Admin': 'admin',
  user: 'user',
  pr: 'pr',
  PR: 'pr',
  'Project Reviewer': 'pr',
  pp: 'pp',
  PP: 'pp',
  'Project Planner': 'pp',
  pc: 'pc',
  PCA: 'pc',
  'Project Approver': 'pc',
  aud: 'aud',
  AUD: 'aud',
  'System Auditor': 'aud',
};

/**
 * @param {string | undefined | null} roleName
 * @returns {string}
 */
export function normalizeRoleKey(roleName) {
  if (!roleName) {
    return '';
  }

  const mapped = BACKEND_ROLE_TO_NAV_KEY[roleName];
  if (mapped) {
    return mapped;
  }

  const lower = roleName.toLowerCase();
  return BACKEND_ROLE_TO_NAV_KEY[lower] ?? lower;
}

/**
 * @param {string[]} roleNames
 * @returns {string[]}
 */
export function normalizeRoleKeys(roleNames) {
  const keys = roleNames.map(normalizeRoleKey).filter(Boolean);
  return [...new Set(keys)];
}

export default BACKEND_ROLE_TO_NAV_KEY;
