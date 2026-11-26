import { apiClient } from './axios';
import { env } from '../config/env';

/**
 * Download a protected API file and trigger a browser save dialog.
 * @param {string} path Relative API path (e.g. /reports/projects/1/plan/pdf)
 * @param {string} [filename]
 */
export async function downloadAuthenticatedFile(path, filename = 'download') {
  const response = await apiClient.get(path, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(blobUrl);
}

/**
 * Resolve a relative API path against the configured API base URL.
 * @param {string} path
 */
export function resolveApiPath(path) {
  if (!path) return env.apiBaseUrl;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = env.apiBaseUrl.replace(/\/$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export default downloadAuthenticatedFile;
