import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { unwrapList } from '../../../lib/apiHelpers';

/** @typedef {import('../../authentication/types/auth.types').ApiRole} ApiRole */

/** @param {unknown} role */
function normalizeRole(role) {
  if (!role || typeof role !== 'object') return role;
  return {
    ...role,
    role_id: role.role_id ?? role.id,
  };
}

/** @param {string} endpoint @returns {Promise<ApiRole[]>} */
async function fetchRolesFrom(endpoint) {
  const response = await apiClient.get(endpoint);
  const data = unwrapApiData(response);
  return unwrapList(data).map(normalizeRole);
}

/** @returns {Promise<ApiRole[]>} */
export async function fetchRoles() {
  for (const endpoint of [API_ENDPOINTS.ADMIN.ROLES, API_ENDPOINTS.ROLES]) {
    try {
      return await fetchRolesFrom(endpoint);
    } catch {
      // Try the next endpoint (hosted vs local backend path).
    }
  }

  throw new Error('Failed to load roles.');
}
