import axios from 'axios';
import { env } from '../config/env';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { clearSession } from '../features/authentication/services/sessionService';

/** @param {unknown} data @param {string} [fallback] */
export function formatApiErrorMessage(data, fallback = 'An unexpected error occurred.') {
  if (!data || typeof data !== 'object') return fallback;

  const record = /** @type {Record<string, unknown>} */ (data);
  const fieldErrors = record.errors;

  if (fieldErrors && typeof fieldErrors === 'object') {
    const details = Object.entries(fieldErrors).flatMap(([field, messages]) => {
      if (!Array.isArray(messages)) return [];
      return messages.map((entry) => `${field}: ${entry}`);
    });

    if (details.length) {
      return details.join(' ');
    }
  }

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message;
  }

  return fallback;
}

/** @type {(() => void) | null} */
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isLoginRequest = error.config?.url?.includes('/auth/login');

      if (!isLoginRequest) {
        clearSession();
        unauthorizedHandler?.();
      }
    }

    if (!error.response) {
      return Promise.reject(
        new Error('Unable to connect to the server. Please try again.')
      );
    }

    const message = formatApiErrorMessage(error.response.data, error.message);

    return Promise.reject(new Error(message));
  }
);

export default apiClient;
