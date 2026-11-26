# NSSF Project Management System

## Step-by-Step Postman Testing Guide

This guide tests the API in the required business-workflow order. Do not skip workflow stages: project gates correctly reject requests made with the wrong role or in the wrong state.

The system uses only the five official NSSF roles: PR, PP, PCA, SA, and AUD. Users are created by SA and explicitly assigned an official role; public registration and generic administrator/standard-user roles do not exist.

## Step 1: Start the backend

From the `backend` directory, run:

```bash
php artisan migrate
php artisan db:seed
php artisan serve
```

The API base URL is:

```text
http://127.0.0.1:8000/api
```

## Step 2: Create the Postman collection

Create a collection named `NSSF Project Management API`.

Add these collection variables:

| Variable              | Initial value               |
| --------------------- | --------------------------- |
| `base_url`            | `http://127.0.0.1:8000/api` |
| `sa_token`            | Empty                       |
| `pr_token`            | Empty                       |
| `pp_token`            | Empty                       |
| `pca_token`           | Empty                       |
| `aud_token`           | Empty                       |
| `pr_user_id`          | Empty                       |
| `pp_user_id`          | Empty                       |
| `pca_user_id`         | Empty                       |
| `aud_user_id`         | Empty                       |
| `project_id`          | Empty                       |
| `activity_id`         | Empty                       |
| `requirement_id`      | Empty                       |
| `uat_test_id`         | Empty                       |
| `document_id`         | Empty                       |
| `closure_document_id` | Empty                       |
| `member_id`           | Empty                       |

Protected requests require:

```http
Accept: application/json
Authorization: Bearer {{token_variable}}
```

JSON requests also require `Content-Type: application/json`. File uploads use `Body > form-data`; allow Postman to generate the multipart Content-Type header.

## Step 3: Login as Project Admin

```http
POST {{base_url}}/auth/login
```

```json
{
  "email": "sa@example.com",
  "password": "password"
}
```

Save `data.token` as `sa_token`. The Tests tab can do this automatically:

```javascript
const response = pm.response.json();
pm.collectionVariables.set("sa_token", response.data.token);
```

Verify the token:

```http
GET {{base_url}}/auth/me
Authorization: Bearer {{sa_token}}
```

## Step 4: Retrieve roles and permissions

Using `sa_token`, send:

```http
GET {{base_url}}/roles
GET {{base_url}}/admin/roles
GET {{base_url}}/admin/permissions
```

The five role IDs are fixed: Project Reviewer (PR) = `1`, Project Planner (PP) = `2`, Project Approver (PCA) = `3`, Project Admin (SA) = `4`, and System Auditor (AUD) = `5`.

## Step 5: Create workflow users

Create each user through:

```http
POST {{base_url}}/users
Authorization: Bearer {{sa_token}}
```

Project Reviewer:

```json
{
  "name": "Test Project Reviewer",
  "email": "reviewer@nssf.test",
  "password": "Password123!",
  "status": "1",
  "roles": [PR_ROLE_ID]
}
```

Project Planner:

```json
{
  "name": "Test Project Planner",
  "email": "planner@nssf.test",
  "password": "Password123!",
  "status": "1",
  "roles": [PP_ROLE_ID]
}
```

PCA:

```json
{
  "name": "Test PCA",
  "email": "pca@nssf.test",
  "password": "Password123!",
  "status": "1",
  "roles": [PCA_ROLE_ID]
}
```

Auditor:

```json
{
  "name": "Test Auditor",
  "email": "auditor@nssf.test",
  "password": "Password123!",
  "status": "1",
  "roles": [AUD_ROLE_ID]
}
```

Save each returned `user_id` in its collection variable.

## Step 6: Test user and role administration

Using `sa_token`, test:

```http
GET    {{base_url}}/users
GET    {{base_url}}/users/{{pr_user_id}}
PUT    {{base_url}}/users/{{pr_user_id}}
POST   {{base_url}}/users/{disposable_user}/deactivate
POST   {{base_url}}/users/{disposable_user}/reactivate
DELETE {{base_url}}/users/{disposable_user}
```

Update body:

```json
{
  "name": "Updated Project Reviewer"
}
```

Test role assignment on a disposable user:

```http
POST {{base_url}}/users/{user}/roles/assign
```

```json
{
  "action": "assign",
  "role_id": 1
}
```

Then revoke it:

```http
POST {{base_url}}/users/{user}/roles/revoke
```

```json
{
  "action": "revoke",
  "role_id": 1
}
```

## Step 7: Test role, setting, and session administration

Create a temporary role:

```http
POST {{base_url}}/admin/roles
```

```json
{
  "name": "Temporary Tester",
  "description": "Temporary role for endpoint testing",
  "permissions": [1]
}
```

Update and then delete that temporary role:

```http
PUT    {{base_url}}/admin/roles/{role}
DELETE {{base_url}}/admin/roles/{role}
```

Test settings:

```http
GET  {{base_url}}/admin/settings
POST {{base_url}}/admin/settings
```

```json
{
  "key": "deadline_alert_days",
  "value": "7",
  "type": "integer",
  "description": "Notify planners seven days before deadlines"
}
```

List API sessions:

```http
GET {{base_url}}/admin/sessions
```

Session deletion endpoints should be tested last so required tokens remain active:

```http
DELETE {{base_url}}/admin/sessions/{token}
DELETE {{base_url}}/admin/users/{user}/sessions
```

## Step 8: Login as PR, PP, PCA, and AUD

Use `POST {{base_url}}/auth/login` for each account and save the returned tokens as `pr_token`, `pp_token`, `pca_token`, and `aud_token`.

All test users use:

```text
Password123!
```

## Step 9: Create Annual Plan and activity catalogue records

Using SA, create the Annual Plan entry:

```http
POST {{base_url}}/admin/annual-plan
```

```json
{
  "reference": "DICT-2026-001",
  "name": "NSSF Project Management System",
  "description": "Annual Plan project used for testing",
  "category": "System",
  "budget": 50000000,
  "financial_year": 2026,
  "active": true
}
```

Create a catalogue activity:

```http
POST {{base_url}}/admin/activity-catalogue
```

```json
{
  "category": "System",
  "name": "Project Management System Development",
  "active": true
}
```

Verify both:

```http
GET {{base_url}}/projects/annual-plan
GET {{base_url}}/projects/categories/System/activities
```

## Step 10: Register the project as PR

```http
POST {{base_url}}/projects/register
Authorization: Bearer {{pr_token}}
```

```json
{
  "annual_plan_reference": "DICT-2026-001",
  "name": "NSSF Test Project",
  "description": "End-to-end API test",
  "category": "System",
  "activity_name": "Project Management System Development",
  "budget": 50000000,
  "planner_id": {{pp_user_id}},
  "pca_id": {{pca_user_id}}
}
```

Save `data.project_id` as `project_id`. Verify:

```http
GET {{base_url}}/projects
GET {{base_url}}/projects/{{project_id}}
```

## Step 11: Test details and team assignment

Update project details as PR:

```http
PUT {{base_url}}/projects/{{project_id}}/details
```

```json
{
  "description": "Updated test description",
  "budget": 55000000
}
```

Assign planner:

```http
PUT {{base_url}}/projects/{{project_id}}/assign-planner
```

```json
{
  "planner_id": {{pp_user_id}}
}
```

Add and remove a team member:

```http
POST   {{base_url}}/projects/{{project_id}}/team-members
DELETE {{base_url}}/projects/{{project_id}}/team-members/{{member_id}}
```

```json
{
  "user_id": {{pp_user_id}},
  "project_role": "TEAM"
}
```

## Step 12: Test the failing registration gate

Before uploading documents:

```http
GET  {{base_url}}/projects/{{project_id}}/validation/initial-docs
POST {{base_url}}/projects/{{project_id}}/submit
```

The validation should fail, and submission should return HTTP 422.

## Step 13: Upload initial documents

Using `pr_token`, call this endpoint three times:

```http
POST {{base_url}}/projects/{{project_id}}/documents/initial
```

Use form-data with `type` as Text and `file` as File. Required types:

```text
concept_note
ega_letter
feasibility_study
```

List and test document operations:

```http
GET    {{base_url}}/projects/{{project_id}}/documents
GET    {{base_url}}/projects/{{project_id}}/documents/{{document_id}}/versions
GET    {{base_url}}/projects/{{project_id}}/documents/{{document_id}}/download
DELETE {{base_url}}/projects/{{project_id}}/documents/{{document_id}}
```

Only delete a disposable document. Keep all three required documents until registration is submitted.

## Step 14: Submit registration

```http
GET  {{base_url}}/projects/{{project_id}}/validation/initial-docs
POST {{base_url}}/projects/{{project_id}}/submit
```

The project should transition from `registration/draft` to `planning/not_started`.

## Step 15: Create the Implementation Plan as PP

```http
POST {{base_url}}/projects/{{project_id}}/implementation-plan/activities
Authorization: Bearer {{pp_token}}
```

Use current, nonfuture dates when testing actual progress later:

```json
{
  "name": "System implementation",
  "deliverable": "Operational NSSF system",
  "planned_start_date": "2026-08-19",
  "planned_end_date": "2026-08-19",
  "responsible_user_id": {{pp_user_id}},
  "is_key_deliverable": true
}
```

Save `plan_activity_id` as `activity_id`. Test:

```http
GET    {{base_url}}/projects/{{project_id}}/implementation-plan
PUT    {{base_url}}/projects/{{project_id}}/implementation-plan/activities/{{activity_id}}
DELETE {{base_url}}/projects/{{project_id}}/implementation-plan/activities/{disposable_activity}
```

## Step 16: Upload key-deliverable evidence

Using PP:

```http
POST {{base_url}}/projects/{{project_id}}/documents
```

Form-data:

| Key                | Type | Value                  |
| ------------------ | ---- | ---------------------- |
| `type`             | Text | `activity_deliverable` |
| `plan_activity_id` | Text | `{{activity_id}}`      |
| `file`             | File | Select a file          |

## Step 17: Return, revise, and approve the plan

Return as PR:

```http
POST {{base_url}}/projects/{{project_id}}/implementation-plan/return
```

```json
{
  "comments": "Update the supporting information."
}
```

Update the plan as PP, then approve as PR:

```http
POST {{base_url}}/projects/{{project_id}}/implementation-plan/approve
```

```json
{
  "comments": "Implementation Plan approved."
}
```

To test approval invalidation, approve the plan, modify an activity, view approval history, and then approve again:

```http
GET {{base_url}}/projects/{{project_id}}/approvals/history
```

## Step 18: Test Implementation Plan reports

```http
GET  {{base_url}}/projects/{{project_id}}/implementation-plan/download/excel
GET  {{base_url}}/projects/{{project_id}}/implementation-plan/download/pdf
POST {{base_url}}/system/generate/plan/{{project_id}}
```

## Step 19: Submit and approve PCA recommendation

Using PCA:

```http
POST {{base_url}}/projects/{{project_id}}/recommendation
```

```json
{
  "category": "SDMM",
  "comments": "Recommended for execution."
}
```

Check the execution gate:

```http
GET {{base_url}}/projects/{{project_id}}/gates/execution
```

Approve:

```http
POST {{base_url}}/projects/{{project_id}}/recommendation/approve
```

When all gates pass, approval automatically enters Execution. Calling `POST /projects/{project}/transition/execution` afterward should return HTTP 422 because the transition already occurred. Use a second project to test the explicit transition and rejection success paths.

## Step 20: Create and review an RTM requirement

Create as PP:

```http
POST {{base_url}}/projects/{{project_id}}/rtm/requirements
```

```json
{
  "reference": "SRS-FR-001",
  "description": "The system shall register and track NSSF projects."
}
```

Save `project_requirement_id` as `requirement_id`. Review as PR:

```http
POST {{base_url}}/projects/{{project_id}}/rtm/requirements/{{requirement_id}}/review
```

```json
{
  "status": "completed",
  "comments": "Requirement accepted."
}
```

## Step 21: Record actual dates and remarks

Using PP, start the activity:

```http
PUT {{base_url}}/projects/{{project_id}}/execution/activities/{{activity_id}}/progress
```

```json
{
  "actual_start_date": "2026-08-19",
  "remarks": "Implementation started."
}
```

Complete it:

```json
{
  "actual_start_date": "2026-08-19",
  "actual_end_date": "2026-08-19",
  "remarks": "Implementation completed."
}
```

Test history and status:

```http
GET {{base_url}}/projects/{{project_id}}/execution/activities/{{activity_id}}/remarks
GET {{base_url}}/projects/{{project_id}}/execution/status
```

## Step 22: Test computed notifications

As PP, request pending workflow and deadline notifications:

```http
GET    {{base_url}}/notifications
GET    {{base_url}}/notifications/unread
```

Confirm each returned notification has a deterministic `id` and an `action_url` for its pending backend resource. No notification records or backend read state are stored.

## Step 23: Record FAT, SAT, and UAT

Using PP, call this endpoint once per test type:

```http
POST {{base_url}}/projects/{{project_id}}/rtm/requirements/{{requirement_id}}/tests
```

Use form-data:

| Key         | Type | Example                |
| ----------- | ---- | ---------------------- |
| `type`      | Text | `FAT`, `SAT`, or `UAT` |
| `result`    | Text | `pass`                 |
| `comments`  | Text | Test comments          |
| `tested_at` | Text | `2026-08-19`           |
| `evidence`  | File | Select evidence        |

Save the UAT `requirement_test_id` as `uat_test_id`.

List tests and download evidence:

```http
GET {{base_url}}/projects/{{project_id}}/rtm/requirements/{{requirement_id}}/tests
GET {{base_url}}/projects/{{project_id}}/rtm/requirements/{{requirement_id}}/tests/{{uat_test_id}}/evidence
```

Finalize UAT as PR:

```http
POST {{base_url}}/projects/{{project_id}}/rtm/requirements/{{requirement_id}}/tests/uat/{{uat_test_id}}/finalize
```

Finalizing again should return HTTP 422.

## Step 24: Upload and review closure documents

Upload as PP:

```http
POST {{base_url}}/projects/{{project_id}}/closure/documents
```

Form-data:

```text
type = closure_report
file = selected closure document
```

Save `project_document_id` as `closure_document_id`. Review as PR:

```http
POST {{base_url}}/projects/{{project_id}}/closure/documents/{{closure_document_id}}/review
```

```json
{
  "decision": "approved",
  "comments": "Closure document approved."
}
```

## Step 25: Validate and close the project

Test every gate:

```http
GET {{base_url}}/projects/{{project_id}}/closure/validation/activities
GET {{base_url}}/projects/{{project_id}}/closure/validation/rtm
GET {{base_url}}/projects/{{project_id}}/closure/validation/uat
GET {{base_url}}/projects/{{project_id}}/closure/validation/documents
GET {{base_url}}/projects/{{project_id}}/closure/validation
```

After every gate passes, close as PR:

```http
POST {{base_url}}/projects/{{project_id}}/closure/approve
```

Expected final state is `archived/closed` with 100% progress. Any later normal modification should return HTTP 403.

## Step 26: Test reports and governance

```http
GET {{base_url}}/reports/projects/{{project_id}}/progress
GET {{base_url}}/reports/projects/{{project_id}}/implementation-plan/excel
GET {{base_url}}/reports/projects/{{project_id}}/implementation-plan/pdf
GET {{base_url}}/reports/projects/{{project_id}}/rtm/pdf
GET {{base_url}}/reports/projects/{{project_id}}/closure/pdf
GET {{base_url}}/reports/aggregate
GET {{base_url}}/reports/audit/export
GET {{base_url}}/projects/{{project_id}}/approvals/history
GET {{base_url}}/projects/{{project_id}}/audit-trail
GET {{base_url}}/admin/audit-logs
```

Audit export requires SA or AUD.

## Step 27: Test dedicated Auditor APIs

Using `aud_token`:

```http
GET {{base_url}}/audit/projects
GET {{base_url}}/audit/projects/{{project_id}}
GET {{base_url}}/audit/projects/{{project_id}}/implementation-plan
GET {{base_url}}/audit/projects/{{project_id}}/rtm
GET {{base_url}}/audit/projects/{{project_id}}/execution
GET {{base_url}}/audit/projects/{{project_id}}/closure
GET {{base_url}}/audit/logs
```

Then attempt any POST, PUT, or DELETE request using `aud_token`. Every modification must return HTTP 403.

## Step 28: Run negative authorization tests

Verify these cases:

1. No bearer token returns HTTP 401.
2. PP calling an SA route returns HTTP 403.
3. An unassigned PP accessing another project returns HTTP 403.
4. Invalid request data returns HTTP 422 with the standard error envelope.
5. Invalid fixed workflow transitions return HTTP 422.
6. Archived project modifications return HTTP 403.

Standard error response:

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": {}
}
```

## Step 29: Test logout last

For each user token:

```http
POST {{base_url}}/auth/logout
```

After logout, `GET /auth/me` with that token should return HTTP 401.

## Related documentation

- [Complete API Reference](./COMPLETE_API_REFERENCE.md)
- [Ubuntu Staging Deployment Guide](./UBUNTU_STAGING_DEPLOYMENT_GUIDE.md)
- [Ubuntu API Deployment Report and Learning Guide](./UBUNTU_API_DEPLOYMENT_REPORT_AND_LEARNING_GUIDE.md)
- [Printable Deployment Report (PDF)](./NSSF_API_DEPLOYMENT_REPORT_AND_LEARNING_GUIDE.pdf)
- The complete registered route list is available with `php artisan route:list --path=api`.
