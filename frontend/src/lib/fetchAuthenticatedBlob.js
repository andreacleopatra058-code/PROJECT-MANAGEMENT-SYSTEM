import { apiClient } from './axios';
import { env } from '../config/env';

/**
 * Backend resources may be returned with an `/api` prefix even though the
 * configured Axios base URL already ends in `/api`. Avoid requesting
 * `/api/api/...` while preserving absolute URLs and proxy-based base URLs.
 */
export function normalizeAuthenticatedResourcePath(url) {
  if (typeof url !== 'string') return url;
  if (/^https?:\/\//i.test(url)) return url;

  const basePath = (() => {
    try {
      return new URL(env.apiBaseUrl, window.location.origin).pathname.replace(/\/$/, '');
    } catch {
      return '';
    }
  })();

  return basePath.endsWith('/api') && url.startsWith('/api/') ? url.slice(4) : url;
}

/**
 * Fetch a protected file URL and return an object URL for preview/download.
 * Caller must revoke the URL when done.
 * @param {string} url Absolute or relative API path
 * @returns {Promise<string>}
 */
export async function fetchAuthenticatedBlobUrl(url) {
  const response = await apiClient.get(normalizeAuthenticatedResourcePath(url), {
    responseType: 'blob',
  });
  return URL.createObjectURL(response.data);
}

export default fetchAuthenticatedBlobUrl;
