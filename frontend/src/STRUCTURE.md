# Frontend `src/` Folder Structure

This document explains how the React frontend is organized under `frontend/src/`. The layout follows a **feature-based architecture**: most code lives inside self-contained feature modules, while shared infrastructure sits at the top level.

---

## High-level overview

```
src/
├── main.jsx              # App entry point (Redux, axios auth handler, CSS)
├── App.jsx               # Root providers (UI context, router)
├── index.css             # Global styles (Tailwind)
│
├── routes/               # URL → page mapping
├── store/                # Redux root store (combines feature slices)
│
├── features/             # Business domains (registration, users, auth, …)
├── components/           # Shared UI & layout (not tied to one feature)
│
├── lib/                  # Low-level helpers (axios client, blob fetch)
├── services/             # Thin re-exports / service facades
├── config/               # Environment & runtime config
├── constants/            # App-wide fixed values (routes, API paths, roles)
├── context/              # Cross-cutting React context (UI shell state)
├── types/                # Shared JSDoc types & API envelope helpers
├── utils/                # Generic pure utilities (dates, titleCase)
├── hooks/                # Shared custom hooks (placeholder for now)
└── assets/               # Static images & media
```

**Why this split?**

| Layer | Responsibility |
|-------|----------------|
| `features/` | Everything that belongs to one business workflow (screens, API, state) |
| `components/` | Reusable building blocks used by *multiple* features |
| `lib/`, `utils/`, `constants/` | Infrastructure with no UI — safe to import from anywhere |
| `routes/`, `store/` | Application wiring — connects features into one app |

---

## Entry files

### `main.jsx`

Bootstraps the application:

1. Creates the React root
2. Wraps the tree in `<Provider store={store}>` (Redux)
3. Registers a global **401 handler** on the axios client so expired sessions reset auth state
4. Imports global CSS

**Why here?** Side effects that must run once at startup (Redux provider, axios wiring) belong in the entry file, not in `App.jsx`.

### `App.jsx`

Sets up **cross-cutting providers** that wrap routing:

- `UIProvider` — sidebar collapse, active role switcher
- `BrowserRouter` — client-side navigation

**Why separate from `main.jsx`?** Keeps provider composition testable and avoids mixing DOM mounting with app-level React context.

### `index.css`

Global Tailwind setup and theme tokens. Feature components should prefer Tailwind utility classes; only put styles here when they truly apply app-wide.

---

## `routes/` — Navigation map

```
routes/
└── AppRoutes.jsx
```

`AppRoutes.jsx` defines every URL and which page component renders it:

- Public route: `/login`
- Protected shell: `/` → `MainLayout` + nested child routes (`/dashboard`, `/initiate-registration`, …)
- `ProtectedRoute` guards authenticated pages
- `AuthInitializer` restores session on load

**Why a dedicated folder?** Routing is application-level wiring. Keeping it out of `App.jsx` makes the route table easy to find and extend without touching provider setup.

**Relationship to `constants/navigation.js`:**  
`navigation.js` drives the **sidebar menu** (labels, icons, role visibility). `AppRoutes.jsx` drives **what actually renders** when a URL is visited. Both must stay aligned when adding a new page.

---

## `store/` — Redux root

```
store/
└── index.js
```

Combines one reducer per feature (`auth`, `registration`, `users`, …) into a single store via `@reduxjs/toolkit`.

**Why central registration?** Each feature owns its slice (`features/*/store/*Slice.js`), but the store must know about all of them once. Importing slices here is the single integration point.

**When to add a slice:** When a feature needs shared async state (loading lists, form submission status) accessed from multiple components in that feature.

---

## `features/` — Domain modules

Each subdirectory is a **vertical slice** of the product — one workflow or area of the system.

```
features/
├── authentication/     # Login, session, auth state
├── dashboard/          # Role-specific home dashboards
├── registration/       # Project initiation (PR)
├── my-projects/        # PP project list
├── implementation-plan/    # PR review plan
├── pp-implementation-plan/ # PP prepare plan
├── execution/          # PP execution updates
├── documents/          # PP document management
├── rtm/                # PR RTM approval
├── closure/            # PR project closure
├── provide-recommendation/ # PC recommendations
├── users/              # SA user admin
├── roles/              # SA role admin
├── projects/           # General projects page
└── shared/             # Cross-feature shared data (minimal)
```

### Typical feature layout

Not every feature has every folder, but this is the intended pattern:

```
features/<feature-name>/
├── pages/          # Route-level screens (thin containers)
├── components/     # Feature-specific UI (tables, modals, forms)
├── api/            # HTTP calls to the backend
├── store/          # Redux slice + async thunks (optional)
├── data/           # Mock/fallback data for offline dev
├── utils/          # Mappers, view helpers scoped to this feature
├── hooks/          # Feature-only hooks (e.g. useAuth)
├── services/       # Session/auth orchestration (auth feature)
└── types/          # Feature-local type docs (auth feature)
```

### What goes where (within a feature)

| Folder | Purpose | Example (`registration`) |
|--------|---------|--------------------------|
| `pages/` | One component per route; loads data, composes layout | `RegistrationPage.jsx` |
| `components/` | Tables, modals, forms used only in this workflow | `RegistrationTable.jsx`, `CreateRegistrationModal.jsx` |
| `api/` | Raw API functions — no React, no Redux | `fetchRegistrations()`, `createRegistration()` |
| `store/` | UI state, loading/error flags, dispatches thunks | `registrationSlice.js` |
| `utils/` | Transform backend ↔ UI shapes | `registrationMappers.js` |
| `data/` | Static mock rows while backend is unavailable | `mockData.js` |

### Why feature folders?

1. **Colocation** — Everything for “Initiate Registration” lives under `features/registration/`. You rarely hunt across the repo.
2. **Parallel work** — Teams can work on `users/` and `registration/` with minimal merge conflicts.
3. **Clear boundaries** — Feature components should not import from sibling features’ `components/`; shared code moves up to `components/`, `lib/`, or `constants/`.

### Data flow (example: registration)

```
RegistrationPage (page)
    ↓ dispatch
registrationSlice (store) — async thunks
    ↓ calls
registrationApi.js (api)
    ↓ uses
lib/axios.js + constants/apiEndpoints.js
    ↓ maps response
registrationMappers.js (utils)
    ↓ renders
RegistrationTable, CreateRegistrationModal (components)
```

---

## `components/` — Shared UI

```
components/
├── layout/           # App shell (sidebar, header, auth guard)
│   ├── MainLayout.jsx
│   ├── Sidebar.jsx
│   ├── HeaderBar.jsx
│   └── ProtectedRoute.jsx
├── ui/               # Generic reusable widgets
│   ├── DataTable.jsx
│   ├── FormModal.jsx
│   ├── StatusBadge.jsx
│   └── …
└── document-viewer/  # Cross-feature PDF viewer modal
    └── DocumentViewerModal.jsx
```

### `layout/` vs `ui/`

| | `layout/` | `ui/` |
|---|-----------|-------|
| **Scope** | App chrome — frames every authenticated page | Leaf widgets — tables, badges, modals |
| **Knows about** | Routes, roles, navigation constants | Props only; no feature business rules |
| **Examples** | Sidebar filters menu by role | `DataTable` renders any column config |

### Why `document-viewer/` is here

The PDF viewer is used by registration (and potentially other features) but is not tied to registration business logic. Shared, reusable UI that is more than a single generic widget gets its own subfolder under `components/`.

**Rule of thumb:** If two or more features need it and it has no domain-specific rules → `components/`. If only one feature needs it → `features/<name>/components/`.

---

## `lib/` — Core infrastructure

```
lib/
├── axios.js                  # Configured API client + interceptors
├── fetchAuthenticatedBlob.js # Authenticated file download for PDFs
├── mockDelay.js              # Simulated latency for mocks
└── userUtils.js              # Small user-related helpers
```

**Why `lib/` and not `services/`?**  
`lib/` holds **low-level, configured instances** (axios with auth headers, 401 handling, FormData support). These are imported directly by feature `api/` modules.

**Why not put axios in `features/authentication/`?**  
Every authenticated feature needs the same client. Auth *configures* behavior (token, logout), but the client is app-wide infrastructure.

---

## `services/` — Service facades

```
services/
└── api/
    └── client.js    # Re-exports apiClient from lib/axios
```

Currently a thin alias. Exists as a stable import path if you prefer `services/api/client` over `lib/axios` — useful when swapping implementations or adding non-HTTP services later.

---

## `config/` — Environment

```
config/
└── env.js    # VITE_API_BASE_URL, isDev
```

Reads Vite env vars (`import.meta.env`) in one place so the rest of the app imports `env.apiBaseUrl` instead of scattering `import.meta.env` calls.

**Why separate?** Environment access is easy to get wrong (typos, missing defaults). Centralizing defaults (e.g. `http://127.0.0.1:8000/api`) keeps local dev predictable.

---

## `constants/` — Fixed application values

```
constants/
├── apiEndpoints.js   # Backend path builders (/projects, /users/…)
├── navigation.js     # Sidebar items, role-based route access
├── roleMapping.js    # Backend role IDs ↔ frontend role keys
└── storageKeys.js    # localStorage key names
```

**Why not inline strings?**  
API paths and storage keys are duplicated easily. One file per concern means renaming an endpoint or route happens in a single edit.

**`navigation.js` vs `AppRoutes.jsx`:**  
- `AppRoutes.jsx` — React Router `<Route>` definitions  
- `navigation.js` — menu metadata + `isPathAllowedForRole()` for guard logic in `MainLayout`

---

## `context/` — React context (app shell)

```
context/
└── UIContext.jsx    # Sidebar collapsed, active role switcher
```

Holds **UI chrome state** that many layout components need but that does not belong in Redux (transient, local to the shell).

Feature-specific context (if any) stays inside the feature — e.g. `features/authentication/context/` would hold auth-only providers.

---

## `types/` — Shared type helpers

```
types/
└── api.types.js    # ApiResponse envelope, unwrapApiData()
```

JSDoc typedefs and helpers for the Laravel-style API shape (`{ success, message, data }`). Feature mappers import `unwrapApiData` after axios returns.

**Why at root?** Every feature API module talks to the same backend envelope format.

---

## `utils/` — Pure utilities

```
utils/
├── dates.js
└── titleCase.js
```

Small, **stateless** functions with no React and no HTTP. Safe to import anywhere.

**`utils/` vs `features/*/utils/`:**  
- Root `utils/` — generic (format a date, title-case a string)  
- Feature `utils/` — domain-specific (map API project → registration row)

---

## `hooks/` — Shared hooks

```
hooks/
└── .gitkeep
```

Reserved for app-wide hooks (e.g. `useMediaQuery`, `useDebounce`). Feature-specific hooks live in `features/<name>/hooks/` — e.g. `features/authentication/hooks/useAuth.js`.

---

## `assets/` — Static files

```
assets/
└── images/
    └── logo_nssf.png
```

Images imported by components (`import logo from '../assets/images/logo_nssf.png'`). Vite bundles and hashes them at build time.

---

## Tech stack (how folders map to libraries)

| Concern | Library / location |
|---------|-------------------|
| Build | Vite (`vite.config.js` at project root) |
| UI | React 19 + Tailwind CSS 4 |
| Components | Ant Design + Lucide icons (mixed with custom) |
| Routing | `react-router-dom` → `routes/` |
| Global state | Redux Toolkit → `store/` + `features/*/store/` |
| HTTP | Axios → `lib/axios.js` |
| Alerts | SweetAlert2 (used in feature pages) |

---

## Where to put new code

Use this decision tree when adding something:

1. **New screen / workflow** → new or existing folder under `features/<name>/`
2. **HTTP call for that workflow** → `features/<name>/api/`
3. **Transform API JSON to table rows** → `features/<name>/utils/`
4. **Loading & list state shared in that workflow** → `features/<name>/store/` + register in `store/index.js`
5. **New URL** → page in `features/<name>/pages/`, route in `routes/AppRoutes.jsx`, menu entry in `constants/navigation.js`
6. **Reusable table/modal/badge** → `components/ui/`
7. **Shell / navigation change** → `components/layout/`
8. **New backend path** → `constants/apiEndpoints.js`
9. **Generic string/date helper** → `utils/`
10. **Env variable** → `.env` + read in `config/env.js`

---

## Feature ↔ route reference

| Route | Feature folder | Primary role |
|-------|----------------|--------------|
| `/login` | `authentication` | All |
| `/dashboard` | `dashboard` | All |
| `/initiate-registration` | `registration` | PR |
| `/view-my-projects` | `my-projects` | PP |
| `/review-implementation-plan` | `implementation-plan` | PR |
| `/prepare-implementation-plan` | `pp-implementation-plan` | PP |
| `/update-execution` | `execution` | PP |
| `/manage-documents` | `documents` | PP |
| `/approve-rtm-items` | `rtm` | PR |
| `/close-project` | `closure` | PR |
| `/provide-recommendation` | `provide-recommendation` | PC |
| `/users` | `users` | SA |
| `/roles` | `roles` | SA |
| `/projects` | `projects` | Admin |

Role keys (`pr`, `pp`, `pc`, `admin`, …) are defined in `constants/roleMapping.js` and used by `navigation.js` + `UIContext` for menu filtering.

---

## Conventions to follow

1. **Pages stay thin** — fetch/dispatch in the page or via hooks; heavy JSX in `components/`.
2. **API modules stay pure** — async functions only; no `useDispatch` inside `api/`.
3. **Mappers separate concerns** — backend field names (`snake_case`, IDs) ↔ UI field names stay in `utils/*Mappers.js`.
4. **Mock data** — `data/mockData.js` per feature for development when API is offline; not imported in production API paths once wired.
5. **Imports** — features import from `@/` paths only if configured; currently use relative paths (`../../../lib/axios`).
6. **Shared vs feature** — when unsure, start in the feature folder; promote to `components/` or `lib/` when a second feature needs it.

---

## Related docs

- `frontend/backend_connection.md` — API base URL, roles, endpoint notes  
- `frontend/BACKEND_AND_LOGIN_GUIDE.md` — Auth flow and backend setup  
- `frontend/.env.example` — Required `VITE_*` variables  
