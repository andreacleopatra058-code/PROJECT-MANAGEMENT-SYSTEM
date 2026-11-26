import { clearNavigationMemory } from '../../../lib/navigationMemory';
import * as authApi from '../api/authApi';
import { clearSession, getStoredSession, persistSession } from './sessionService';

/**
 * @param {import('../types/auth.types').LoginCredentials} credentials
 * @returns {Promise<import('../types/auth.types').AuthSession>}
 */
export async function login(credentials) {
  const session = await authApi.login(credentials);
  persistSession(session);
  return session;
}

/** @returns {Promise<import('../types/auth.types').AuthUser>} */
export async function fetchCurrentUser() {
  return authApi.fetchCurrentUser();
}

export async function logout() {
  try {
    const session = getStoredSession();
    if (session?.token) {
      await authApi.logout();
    }
  } finally {
    clearSession();
    clearNavigationMemory();
  }
}

export { clearSession, getStoredSession, persistSession };
