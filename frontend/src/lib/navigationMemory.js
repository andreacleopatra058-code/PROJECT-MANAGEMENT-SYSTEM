import { isPathAllowedForRole } from '../constants/navigation';
import { STORAGE_KEYS } from '../constants/storageKeys';

export function readStoredRole() {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_ROLE) ?? '';
  } catch {
    return '';
  }
}

export function persistActiveRole(role) {
  try {
    if (role) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, role);
      return;
    }
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_ROLE);
  } catch {
    // Ignore storage failures.
  }
}

export function persistLastLocation(pathname, search = '') {
  if (!pathname || pathname === '/login') return;

  try {
    localStorage.setItem(
      STORAGE_KEYS.LAST_LOCATION,
      JSON.stringify({ pathname, search: search ?? '' })
    );
  } catch {
    // Ignore storage failures.
  }
}

export function readLastLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LAST_LOCATION);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed?.pathname || parsed.pathname === '/login') return null;

    return {
      pathname: parsed.pathname,
      search: parsed.search ?? '',
    };
  } catch {
    return null;
  }
}

export function clearNavigationMemory() {
  persistActiveRole('');
  try {
    localStorage.removeItem(STORAGE_KEYS.LAST_LOCATION);
  } catch {
    // Ignore storage failures.
  }
}

export function resolveReturnPath(role, fallback = '/dashboard') {
  const last = readLastLocation();
  if (!last) return fallback;

  if (role && !isPathAllowedForRole(last.pathname, role)) {
    return fallback;
  }

  return `${last.pathname}${last.search ?? ''}`;
}
