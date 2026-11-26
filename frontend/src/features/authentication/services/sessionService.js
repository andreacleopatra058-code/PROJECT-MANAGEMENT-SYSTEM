import { STORAGE_KEYS } from '../../../constants/storageKeys';

/** @returns {import('../types/auth.types').AuthSession | null} */
export function getStoredSession() {
  try {
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    const rawUser = localStorage.getItem(STORAGE_KEYS.AUTH_USER);

    if (!token || !rawUser) {
      return null;
    }

    return {
      token,
      user: JSON.parse(rawUser),
    };
  } catch {
    return null;
  }
}

/** @param {import('../types/auth.types').AuthSession | null} session */
export function persistSession(session) {
  if (session?.token && session?.user) {
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, session.token);
    localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(session.user));
    return;
  }

  localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
}

export function clearSession() {
  persistSession(null);
}
