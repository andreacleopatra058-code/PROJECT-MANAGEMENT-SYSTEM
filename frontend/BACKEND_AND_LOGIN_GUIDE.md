# Backend Connection & Login Guide

This document explains how the **React + Vite frontend** connects to the **Laravel backend** and how **login authentication** works in this project.

For the full API reference (all endpoints, roles, workflows), see [`backend_connection.md`](./backend_connection.md).

---

## 1. Big picture

```text
Browser (React app at localhost:5173)
        │
        │  HTTP requests (JSON)
        ▼
Backend API (Laravel + Sanctum)
        │
        │  JSON responses
        ▼
React updates UI + stores auth token
```

When you sign in, the frontend does **not** use HTTP cookies for authentication. It uses a **Bearer token** returned by the backend and stored in **localStorage**.

---

## 2. Backend URLs

| Environment | Base URL | How it is configured |
|---|---|---|
| **Hosted (current)** | `http://147.182.164.148:8000/api` | `frontend/.env` → `VITE_API_BASE_URL` |
| Local (direct) | `http://127.0.0.1:8000/api` | Set in `.env` |
| Local (Vite proxy) | `/api` → proxied to `127.0.0.1:8000` | Set `VITE_API_BASE_URL=/api` |

### Important rules

- The base URL must include **`/api`** because Laravel mounts API routes under that prefix.
- The hosted server responds on **port 8000**. Without `:8000`, requests may fail with 404.
- Do **not** hardcode the backend URL inside React components. Always use the environment variable.

---

## 3. Environment variable

File: `frontend/.env`

```env
VITE_API_BASE_URL=http://147.182.164.148:8000/api
```

### How Vite exposes it

Vite only exposes variables that start with `VITE_` to the browser. The app reads it here:

**File:** `src/config/env.js`

```js
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api',
};
```

### Why use an env variable?

- Switch between **local** and **hosted** backend without changing code
- Keep one central place for the API URL
- Avoid scattering URLs across dozens of files

### What NOT to put in `.env`

- Passwords
- API secrets
- Private keys

Login tokens are **returned at runtime** after a successful login — they are not stored in `.env`.

---

## 4. Local dev vs hosted backend

### Mode A — Hosted backend (what you use now)

```env
VITE_API_BASE_URL=http://147.182.164.148:8000/api
```

- Browser sends requests **directly** to the remote server
- Vite proxy is **not** used
- Backend must allow **CORS** from your frontend origin (e.g. `http://localhost:5173`)

### Mode B — Local backend via Vite proxy

```env
VITE_API_BASE_URL=/api
```

- Browser calls `http://localhost:5173/api/...`
- Vite forwards to `http://127.0.0.1:8000` (see `vite.config.js`)
- Avoids CORS issues because the browser thinks everything is same-origin

### Mode C — Local backend direct

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

- Browser calls Laravel directly
- Requires CORS to be enabled on the backend

---

## 5. The API client (Axios)

**File:** `src/lib/axios.js`

This is the single HTTP client used by the app.

```text
All API modules
      ↓
apiClient (axios)
      ↓
Backend
```

### What it configures

| Setting | Value |
|---|---|
| `baseURL` | From `VITE_API_BASE_URL` |
| `Accept` | `application/json` |
| `Content-Type` | `application/json` |
| Timeout | 30 seconds |

### Request interceptor (attach token)

Before every request, if a token exists in localStorage, Axios adds:

```http
Authorization: Bearer {token}
```

### Response interceptor (handle errors)

| Situation | Frontend behavior |
|---|---|
| Network failure (server unreachable) | Shows: *"Unable to connect to the server. Please try again."* |
| 401 on `/auth/login` | Shows backend message (e.g. wrong password). Does **not** clear session. |
| 401 on any other endpoint | Clears session + resets auth state (token expired or revoked) |
| Other API errors | Shows `response.data.message` from Laravel |

---

## 6. Authentication type: Bearer token (NOT cookies)

This project uses **Laravel Sanctum personal access tokens**.

| Topic | This project |
|---|---|
| Auth mechanism | Bearer token in `Authorization` header |
| HTTP cookies | **Not used** for login |
| `withCredentials` | **Not used** |
| Token storage | `localStorage` |
| Session storage keys | `nssf_auth_token`, `nssf_auth_user` |

### Where to see stored auth in the browser

1. Open DevTools (F12)
2. **Application** → **Local Storage** → `http://localhost:5173`
3. Look for:
   - `nssf_auth_token` — the Sanctum token
   - `nssf_auth_user` — cached user info (name, email, roles)

You will **not** find auth data under **Cookies** for this login flow.

---

## 7. Login flow (step by step)

### Visual flow

```text
User enters email + password
        ↓
LoginForm.jsx  (submit)
        ↓
useAuth().login()
        ↓
Redux: loginUser  (authSlice.js)
        ↓
authService.login()
        ↓
authApi.login()  →  POST /auth/login
        ↓
apiClient  →  http://147.182.164.148:8000/api/auth/login
        ↓
Laravel validates credentials
        ↓
Response: { user, token, token_type: "Bearer" }
        ↓
sessionService.persistSession()  →  save to localStorage
        ↓
Redux auth state updated
        ↓
Navigate to /dashboard
```

### Actual HTTP request

```http
POST /api/auth/login
Host: 147.182.164.148:8000
Accept: application/json
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "your-password"
}
```

### Success response (200)

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "user_id": 1,
      "name": "System Admin",
      "email": "user@example.com",
      "status": "1",
      "roles": [ ... ]
    },
    "token": "1|abc123...",
    "token_type": "Bearer"
  }
}
```

### Failed login (401)

```json
{
  "success": false,
  "message": "Invalid email or password.",
  "errors": null
}
```

The login form shows this message and keeps the user on `/login`.

---

## 8. File map (what each layer does)

```text
src/features/authentication/
├── components/
│   ├── LoginForm.jsx       ← UI form, submit handler, loading state
│   ├── LoginPage.jsx       ← Wraps form; redirects if already logged in
│   └── AuthInitializer.jsx ← Runs session check on app startup
├── hooks/
│   └── useAuth.js          ← Components call login(), logout(), read auth state
├── store/
│   └── authSlice.js        ← Redux state: user, token, loading, errors
├── api/
│   └── authApi.js          ← HTTP calls: login, me, logout
├── services/
│   ├── authService.js      ← Business logic + calls sessionService
│   └── sessionService.js   ← localStorage read/write/clear
└── utils/
    └── authMappers.js      ← Converts backend user shape → UI user shape

src/lib/axios.js              ← Shared Axios client + interceptors
src/config/env.js             ← Reads VITE_API_BASE_URL
src/constants/apiEndpoints.js ← Path constants (/auth/login, etc.)
src/constants/storageKeys.js  ← localStorage key names
src/types/api.types.js        ← unwrapApiData() for Laravel envelope
src/components/layout/
    ProtectedRoute.jsx        ← Blocks unauthenticated users
src/routes/AppRoutes.jsx      ← Route definitions + AuthInitializer wrapper
```

### Layer responsibilities

| Layer | Responsibility |
|---|---|
| **LoginForm** | Collect input, show errors, navigate on success |
| **useAuth** | Simple hook for components |
| **authSlice** | App-wide auth state (Redux) |
| **authService** | Orchestrates API + persistence |
| **authApi** | Raw HTTP calls only |
| **sessionService** | localStorage only |
| **apiClient** | Base URL, headers, token injection, error handling |

---

## 9. After login: protected routes

**File:** `src/components/layout/ProtectedRoute.jsx`

```text
User visits /dashboard
        ↓
Is auth initialized?  →  No: show loading spinner
        ↓
Is user authenticated?  →  No: redirect to /login
        ↓
Yes: render dashboard
```

**Authenticated** means both exist in Redux:

- `auth.token`
- `auth.user`

Public route: `/login`  
Protected routes: everything under `/` (dashboard, users, projects, etc.)

---

## 10. Page refresh & session bootstrap

When you refresh the browser, React reloads from scratch. The token survives in localStorage.

**File:** `src/features/authentication/components/AuthInitializer.jsx`

```text
App loads
        ↓
AuthInitializer runs bootstrapAuth()
        ↓
Token in localStorage?  →  No: mark initialized, user stays logged out
        ↓
Yes: GET /auth/me with Bearer token
        ↓
Success: refresh user in Redux + localStorage
        ↓
Failure (401): clear session, user must log in again
```

This is why you stay logged in after refresh — as long as the token is still valid on the server.

---

## 11. Logout flow

```text
User clicks Logout (HeaderBar)
        ↓
useAuth().logout()
        ↓
POST /auth/logout  (revokes token on server)
        ↓
clearSession()  (removes localStorage)
        ↓
Redux auth cleared
        ↓
Navigate to /login
```

---

## 12. Laravel API response envelope

All backend responses use a consistent shape from the `ApiResponse` trait:

**Success:**

```json
{
  "success": true,
  "message": "Some message",
  "data": { ... }
}
```

**Error:**

```json
{
  "success": false,
  "message": "Error description",
  "errors": null
}
```

**File:** `src/types/api.types.js` — `unwrapApiData()` extracts `data` and throws if `success` is false.

---

## 13. Auth endpoints (login module only)

| Method | Path | Auth required | Purpose |
|---|---|---|---|
| `POST` | `/auth/login` | No | Sign in, receive token |
| `GET` | `/auth/me` | Yes (Bearer) | Verify session, get current user |
| `POST` | `/auth/logout` | Yes (Bearer) | Revoke token |

Full URL example (hosted):

```text
POST http://147.182.164.148:8000/api/auth/login
GET  http://147.182.164.148:8000/api/auth/me
POST http://147.182.164.148:8000/api/auth/logout
```

---

## 14. How to run locally

**Terminal 1 — Frontend:**

```bash
cd frontend
npm run dev
```

Open: `http://localhost:5173/login`

**Terminal 2 — Backend (only if using local Laravel, not hosted):**

```bash
cd backend
php artisan serve
```

When using the **hosted** backend, you only need the frontend dev server.

---

## 15. How to test login

1. Confirm `frontend/.env` has the correct `VITE_API_BASE_URL`
2. Restart Vite if you changed `.env` (`Ctrl+C`, then `npm run dev`)
3. Open `/login`
4. Open DevTools → **Network** tab
5. Submit the form
6. Confirm you see a request to `147.182.164.148:8000/api/auth/login`
7. **Wrong password** → 401, error message on screen
8. **Correct credentials** (must exist on hosted database) → 200, redirect to `/dashboard`
9. Refresh page → should stay logged in
10. Clear localStorage or log out → `/dashboard` should redirect to `/login`

---

## 16. Common problems

### "Unable to connect to the server"

- Backend is down or URL/port is wrong
- Check `VITE_API_BASE_URL` includes `:8000` for the hosted server
- Check firewall / network access to `147.182.164.148`

### CORS error in browser console

- Happens when frontend and backend are different origins
- Hosted backend must allow your frontend origin
- Alternative for local dev: use `VITE_API_BASE_URL=/api` with Vite proxy

### Login works locally but not on hosted

- User account may not exist on the **hosted** database
- Hosted DB is separate from your local seeded data

### Token exists but user gets kicked out

- Token was revoked (logout elsewhere, admin action)
- `GET /auth/me` returned 401 → session auto-cleared

### Changed `.env` but nothing changed

- Restart the Vite dev server — env vars are read at startup

---

## 17. Connecting future modules (pattern to follow)

When you connect users, projects, reports, etc., follow the same pattern as login:

```text
Page/Component
      ↓
Redux slice (optional) or hook
      ↓
feature/api/*.js        ← apiClient.get/post + unwrapApiData
      ↓
apiClient (axios)       ← token attached automatically
      ↓
Backend endpoint
```

Example structure already in the repo:

- `src/features/users/api/usersApi.js`
- `src/features/roles/api/rolesApi.js`

Do **not** put backend URLs in components. Do **not** create a second Axios instance unless there is a strong reason.

---

## 18. Quick reference

| Question | Answer |
|---|---|
| Where is the backend URL? | `frontend/.env` → `VITE_API_BASE_URL` |
| Where is the HTTP client? | `src/lib/axios.js` |
| Where is the token stored? | `localStorage` key `nssf_auth_token` |
| Are cookies used? | No |
| Auth header format | `Authorization: Bearer {token}` |
| Login endpoint | `POST /auth/login` |
| After login go to | `/dashboard` |
| API docs | `frontend/backend_connection.md` |
