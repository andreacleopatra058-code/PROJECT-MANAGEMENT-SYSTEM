/**
 * Standard Laravel API envelope from ApiResponse trait.
 * @template T
 * @typedef {{ success: true; message: string; data: T }} ApiSuccessResponse
 */

/**
 * @typedef {{ success: false; message: string; errors?: Record<string, string[]> | null }} ApiErrorResponse
 */

/**
 * @template T
 * @typedef {ApiSuccessResponse<T> | ApiErrorResponse} ApiResponse
 */

/**
 * @template T
 * @param {import('axios').AxiosResponse<ApiResponse<T>>} response
 * @returns {T}
 */
export function unwrapApiData(response) {
  const payload = response.data;

  if (!payload.success) {
    throw new Error(payload.message || 'Request Failed.');
  }

  return payload.data;
}

export {};
