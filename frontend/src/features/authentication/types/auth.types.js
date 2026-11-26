/** @typedef {{ role_id: number; name: string; pivot?: { status?: string; revoked_at?: string | null } }} ApiRole */

/**
 * Backend user shape (Sanctum).
 * @typedef {{ user_id: number; name: string; email: string; status: string; roles?: ApiRole[] }} ApiUser
 */

/**
 * Normalized session user used across the UI.
 * @typedef {{ id: number | string; name: string; email: string; roles: string[] }} AuthUser
 */

/** @typedef {{ user: AuthUser; token: string; tokenType?: string }} AuthSession */

/** @typedef {{ email: string; password: string; remember?: boolean }} LoginCredentials */

export {};
