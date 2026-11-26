const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api';

export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL,
  isDev: import.meta.env.DEV,
};

export default env;
