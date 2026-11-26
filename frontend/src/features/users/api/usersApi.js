import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { unwrapList } from '../../../lib/apiHelpers';

/** @typedef {import('../../authentication/types/auth.types').ApiUser} ApiUser */

/** @param {unknown} user */
function normalizeUser(user) {
  if (!user || typeof user !== 'object') return user;
  return {
    ...user,
    user_id: user.user_id ?? user.id,
  };
}

/** @returns {Promise<ApiUser[]>} */
export async function fetchUsers() {
  const response = await apiClient.get(API_ENDPOINTS.USERS);
  const data = unwrapApiData(response);
  return unwrapList(data).map(normalizeUser);
}

/**
 * @param {number | string} userId
 * @returns {Promise<ApiUser>}
 */
export async function fetchUserById(userId) {
  const response = await apiClient.get(API_ENDPOINTS.USER(userId));
  return normalizeUser(unwrapApiData(response));
}

/**
 * @param {{ name: string; email: string; password: string; status?: string; roles?: number[]; category?: string }} payload
 * @returns {Promise<ApiUser>}
 */
export async function createUser(payload) {
  const body = {
    name: payload.name,
    email: payload.email,
    password: payload.password,
    status: payload.status ?? '1',
  };

  if (payload.roles?.length) {
    body.roles = payload.roles;
  }
  if (payload.category) {
    body.category = payload.category;
  }

  const response = await apiClient.post(API_ENDPOINTS.USERS, body);
  return normalizeUser(unwrapApiData(response));
}

/**
 * @param {number | string} userId
 * @param {number} roleId
 * @param {string} [projectCategory]
 */
export async function assignUserRole(userId, roleId, projectCategory) {
  const body = {
    action: 'assign',
    role_id: roleId,
  };

  if (projectCategory) {
    body.category = projectCategory;
  }

  await apiClient.post(API_ENDPOINTS.USER_ROLE_ASSIGN(userId), body);
  return { userId, roleId, projectCategory };
}

/**
 * @param {number | string} userId
 * @param {number} roleId
 */
export async function revokeUserRole(userId, roleId) {
  await apiClient.post(API_ENDPOINTS.USER_ROLE_REVOKE(userId), {
    action: 'revoke',
    role_id: roleId,
  });
  return { userId, roleId };
}

/** @param {number | string} userId */
export async function deactivateUser(userId) {
  await apiClient.post(API_ENDPOINTS.USER_DEACTIVATE(userId));
  return { userId };
}

/** @param {number | string} userId */
export async function reactivateUser(userId) {
  await apiClient.post(API_ENDPOINTS.USER_REACTIVATE(userId));
  return { userId };
}

/** @param {number | string} userId */
export async function permanentlyDeleteUser(userId) {
  await apiClient.delete(API_ENDPOINTS.USER(userId));
  return { userId };
}
