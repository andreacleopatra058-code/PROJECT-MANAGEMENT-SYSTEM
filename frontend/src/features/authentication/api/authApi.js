import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { mapApiUser } from '../utils/authMappers';

/**
 * @param {import('../types/auth.types').LoginCredentials} credentials
 * @returns {Promise<import('../types/auth.types').AuthSession>}
 */
export async function login(credentials) {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, {
    email: credentials.email,
    password: credentials.password,
  });

  const data = unwrapApiData(response);

  return {
    user: mapApiUser(data.user),
    token: data.token,
    tokenType: data.token_type,
  };
}

/** @returns {Promise<import('../types/auth.types').AuthUser>} */
export async function fetchCurrentUser() {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.ME);
  return mapApiUser(unwrapApiData(response));
}

export async function logout() {
  await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
}
