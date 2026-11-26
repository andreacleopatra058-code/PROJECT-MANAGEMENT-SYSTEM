# NSSF Project Management System API

Base URL: `http://127.0.0.1:8000/api`

All routes except `POST /auth/login` require `Authorization: Bearer {token}` and `Accept: application/json`.

The only supported system roles are Project Reviewer (PR), Project Planner (PP), Project Approver (PCA), Project Admin (SA), and System Auditor (AUD). There is no generic administrator or standard-user role, and there is no public user-registration endpoint.

Their stable API and database identifiers are:

| Role ID | Code | Role name        |
| ------: | ---- | ---------------- |
|       1 | PR   | Project Reviewer |
|       2 | PP   | Project Planner  |
|       3 | PCA  | Project Approver |
|       4 | SA   | Project Admin    |
|       5 | AUD  | System Auditor   |

## Authentication

| Method | Endpoint       | Purpose                                   |
| ------ | -------------- | ----------------------------------------- |
| POST   | `/auth/login`  | Authenticate and issue a Sanctum token    |
| GET    | `/auth/me`     | Return the authenticated user and roles   |
| POST   | `/auth/logout` | Revoke the current token and audit logout |

## Project administration (SA)

| Method         | Endpoint                       | Purpose                                                 |
| -------------- | ------------------------------ | ------------------------------------------------------- |
| GET/POST       | `/users`                       | List or create users                                    |
| GET/PUT/DELETE | `/users/{user}`                | View, update, or safely deactivate a user               |
| POST           | `/users/{user}/deactivate`     | Deactivate account and terminate sessions               |
| POST           | `/users/{user}/reactivate`     | Reactivate account                                      |
| POST           | `/users/{user}/roles/assign`   | Assign a role with audit history                        |
| POST           | `/users/{user}/roles/revoke`   | Revoke a role with audit history                        |
| GET/POST       | `/admin/roles`                 | List or create roles                                    |
| PUT/DELETE     | `/admin/roles/{role}`          | Update permissions or delete a noncanonical unused role |
| GET            | `/admin/permissions`           | List permissions                                        |
| GET            | `/admin/sessions`              | List active API sessions                                |
| DELETE         | `/admin/sessions/{token}`      | Terminate one session                                   |
| DELETE         | `/admin/users/{user}/sessions` | Terminate every session for a user                      |
| GET            | `/admin/audit-logs`            | View system-wide audit records                          |
| GET/POST       | `/admin/settings`              | List or save typed system settings                      |
| POST           | `/admin/annual-plan`           | Add a DICT Annual Plan project                          |
| POST           | `/admin/activity-catalogue`    | Add a category activity                                 |

## Projects and Annual Plan

| Method | Endpoint                                      | Purpose                                       |
| ------ | --------------------------------------------- | --------------------------------------------- |
| GET    | `/projects/annual-plan`                       | List active DICT Annual Plan entries          |
| GET    | `/projects/categories/{category}/activities`  | List configured activities for a category     |
| GET    | `/projects`                                   | List only projects authorized for the user    |
| POST   | `/projects/register`                          | PR starts project registration                |
| GET    | `/projects/{project}`                         | View complete authorized project data         |
| PUT    | `/projects/{project}/details`                 | Update registration data during Registration  |
| POST   | `/projects/{project}/submit`                  | Validate initial documents and enter Planning |
| GET    | `/projects/{project}/validation/initial-docs` | Read-only initial-document gate               |

## Team, documents, and versions

| Method      | Endpoint                                            | Purpose                                                   |
| ----------- | --------------------------------------------------- | --------------------------------------------------------- |
| PUT         | `/projects/{project}/assign-planner`                | Assign or reassign PP                                     |
| POST/DELETE | `/projects/{project}/team-members[/{member}]`       | Add or remove project membership                          |
| GET/POST    | `/projects/{project}/documents`                     | List or upload PDF documents                              |
| POST        | `/projects/{project}/documents/initial`             | Upload PDF Concept Note, eGA Letter, or Feasibility Study |
| GET         | `/projects/{project}/documents/{document}/versions` | Retrieve retained version history                         |
| GET         | `/projects/{project}/documents/{document}/download` | Download stored file                                      |
| DELETE      | `/projects/{project}/documents/{document}`          | Soft-delete while retaining file/history                  |

Uploads use `multipart/form-data` with `type`, `file`, and optional `plan_activity_id`.

## Planning, PCA, and transition

| Method          | Endpoint                                                          | Purpose                                            |
| --------------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| GET             | `/projects/{project}/implementation-plan`                         | View activities and documents                      |
| POST/PUT/DELETE | `/projects/{project}/implementation-plan/activities[/{activity}]` | PP manages activities; changes invalidate approval |
| POST            | `/projects/{project}/implementation-plan/approve`                 | PR approves plan                                   |
| POST            | `/projects/{project}/implementation-plan/return`                  | PR returns plan with comments                      |
| POST            | `/projects/{project}/recommendation`                              | PCA submits SDMM/IDMM/DICT recommendation          |
| POST            | `/projects/{project}/recommendation/approve`                      | Same PCA approves recommendation                   |
| POST            | `/projects/{project}/recommendation/reject`                       | Same PCA rejects recommendation                    |
| GET             | `/projects/{project}/gates/execution`                             | Validate all Execution gates                       |
| POST            | `/projects/{project}/transition/execution`                        | Enter Execution when every gate passes             |

## Execution, RTM, evidence, and progress

| Method   | Endpoint                                                                       | Purpose                                   |
| -------- | ------------------------------------------------------------------------------ | ----------------------------------------- |
| POST     | `/projects/{project}/rtm/requirements`                                         | PP creates Pending requirement            |
| POST     | `/projects/{project}/rtm/requirements/{requirement}/review`                    | PR reviews requirement                    |
| PUT      | `/projects/{project}/execution/activities/{activity}/progress`                 | Record validated actual dates and remarks |
| GET      | `/projects/{project}/execution/activities/{activity}/remarks`                  | Retrieve immutable remarks history        |
| GET      | `/projects/{project}/execution/status`                                         | Return calculated progress                |
| GET/POST | `/projects/{project}/rtm/requirements/{requirement}/tests`                     | List or record FAT/SAT/UAT                |
| GET      | `/projects/{project}/rtm/requirements/{requirement}/tests/{test}/evidence`     | Download evidence                         |
| POST     | `/projects/{project}/rtm/requirements/{requirement}/tests/uat/{test}/finalize` | PR finalizes UAT                          |

Test creation accepts multipart fields `type`, `result`, `comments`, `tested_at`, and optional evidence `file` named `evidence`.

## Closure

| Method | Endpoint                                                  | Purpose                                  |
| ------ | --------------------------------------------------------- | ---------------------------------------- |
| POST   | `/projects/{project}/closure/documents`                   | PP uploads versioned closure document    |
| POST   | `/projects/{project}/closure/documents/{document}/review` | PR approves or returns document          |
| GET    | `/projects/{project}/closure/validation`                  | Validate every closure gate              |
| GET    | `/projects/{project}/closure/validation/activities`       | Validate completed activities            |
| GET    | `/projects/{project}/closure/validation/rtm`              | Validate RTM is clear                    |
| GET    | `/projects/{project}/closure/validation/uat`              | Validate passing finalized UAT           |
| GET    | `/projects/{project}/closure/validation/documents`        | Validate closure documents               |
| POST   | `/projects/{project}/closure/approve`                     | PR closes and archives immutable project |

## Reports and governance

| Method | Endpoint                                                | Purpose                              |
| ------ | ------------------------------------------------------- | ------------------------------------ |
| GET    | `/reports/projects/{project}/progress`                  | Full progress data                   |
| GET    | `/reports/projects/{project}/implementation-plan/excel` | Download Excel-compatible plan       |
| GET    | `/reports/projects/{project}/implementation-plan/pdf`   | Download plan PDF                    |
| GET    | `/reports/projects/{project}/rtm/pdf`                   | Download RTM PDF                     |
| GET    | `/reports/projects/{project}/closure/pdf`               | Download closure PDF                 |
| GET    | `/reports/aggregate`                                    | Authorized aggregate counts/progress |
| GET    | `/reports/audit/export`                                 | SA/AUD audit CSV export              |
| GET    | `/projects/{project}/approvals/history`                 | Approval and invalidation history    |
| GET    | `/projects/{project}/audit-trail`                       | Project audit records                |

## Notifications

| Method | Endpoint                | Purpose                                             |
| ------ | ----------------------- | --------------------------------------------------- |
| GET    | `/notifications`        | Compute the current user's pending actionable items |
| GET    | `/notifications/unread` | Alias for current pending actionable items          |

Notifications are derived from current workflow and deadline data, are not stored, and include deterministic IDs plus an `action_url`. Read/dismiss state is therefore not maintained by the backend.

## Dedicated auditor API

AUD has GET-only access to `/audit/projects`, `/audit/projects/{project}`, its `/implementation-plan`, `/rtm`, `/execution`, `/closure`, and `/audit/logs`. Global middleware rejects every AUD POST, PUT, PATCH, and DELETE request with HTTP 403.

## Error envelope

All API validation, authentication, authorization, missing-resource, and HTTP errors use:

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": {}
}
```

## Fixed workflow

`registration/draft` → `planning/not_started` → `execution/ongoing` → `archived/closed`. Server-side gates, permissions, project scope, PostgreSQL checks, audit history, and archive immutability prevent normal bypass.
