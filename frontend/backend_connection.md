NSSF Project Management System API
Base URL (hosted): http://147.182.164.148:8000/api
Base URL (local dev): http://127.0.0.1:8000/api
All routes except POST /auth/login require Authorization: Bearer {token} and
Accept: application/json.
The only supported system roles are Project Reviewer (PR), Project Planner (PP), Project Approver (PCA), Project Admin (SA), and System Auditor (AUD). There is no generic administrator or standard-user role, and there is no public user-registration endpoint.
Their stable API and database identifiers are:

Role ID	Code	Role name
1	PR	Project Reviewer
2	PP	Project Planner
3	PCA	Project Approver
4	SA	Project Admin
5	AUD	System Auditor


Authentication

Method	Endpoint	Purpose
POST	/auth/login	Authenticate and issue a Sanctum token
GET	/auth/me	Return the authenticated user and roles
POST	/auth/logout	Revoke the current token and audit logout

Project administration (SA)

Method	Endpoint	Purpose
GET/POST	/users	List or create users
GET/PUT/DELETE	/users/{user}	View, update, or safely deactivate a user
POST	/users/{user}/ deactivate	Deactivate account and terminate sessions
POST	/users/{user}/ reactivate	Reactivate account

Method	Endpoint	Purpose
POST	/users/{user}/roles/ assign	Assign a role with audit history
POST	/users/{user}/roles/ revoke	Revoke a role with audit history
GET/POST	/admin/roles	List or create roles
PUT/DELETE	/admin/roles/{role}	Update permissions or delete a noncanonical unused role
GET	/admin/permissions	List permissions
GET	/admin/sessions	List active API sessions
DELETE	/admin/sessions/
{token}	Terminate one session
DELETE	/admin/users/{user}/ sessions	Terminate every session for a user
GET	/admin/audit-logs	View system-wide audit records
GET/POST	/admin/settings	List or save typed system settings
POST	/admin/annual-plan	Add a DICT Annual Plan project
POST	/admin/activity-catalogue	Add a category activity

System Setup request bodies (SA)

POST /admin/annual-plan — JSON body:
- reference (string, required) — plan reference code
- financial_year (string, required) — e.g. 2025/26

POST /admin/activity-catalogue — JSON body:
- category (string, required) — system | infrastructure | security
- name (string, required) — activity name
- annual_plan_id (number|string, required) — parent DICT annual plan id

Projects and Annual Plan

Method	Endpoint	Purpose
GET	/projects/annual-plan	List active DICT Annual Plan entries
GET	/projects/categories/
{category}/activities	List configured activities for a category (query: annual_plan_id)
GET	/projects	List only projects authorized for the user
POST	/projects/register	PR starts project registration
GET	/projects/{project}	View complete authorized project data
PUT	/projects/{project}/ details	Update registration data during Registration
POST	/projects/{project}/ submit	Validate initial documents and enter Planning
GET	/projects/{project}/	Read-only initial-document gate

Method	Endpoint	Purpose
	validation/initial-docs	

Team, documents, and versions

Method	Endpoint	Purpose
PUT	/projects/{project}/ assign-planner	Assign or reassign PP
POST/DELETE	/projects/{project}/ team-members[/
{member}]	Add or remove project membership
GET/POST	/projects/{project}/ documents	List or upload PDF documents
POST	/projects/{project}/ documents/initial	Upload PDF Concept Note, eGA Letter, or Feasibility Study
GET	/projects/{project}/ documents/{document}/ versions	Retrieve retained version history
GET	/projects/{project}/ documents/{document}/ download	Download stored file
DELETE	/projects/{project}/ documents/{document}	Soft-delete while retaining file/history

Uploads use multipart/form-data with type, file, and optional plan_activity_id.

Planning, PCA, and transition

Method	Endpoint	Purpose
GET	/projects/{project}/ implementation-plan	View activities and documents
POST/PUT/DELETE	/projects/{project}/ implementation-plan/ activities[/
{activity}]	PP manages activities; changes invalidate approval
POST	/projects/{project}/ implementation-plan/ approve	PR approves plan
POST	/projects/{project}/	PR returns plan with comments

Method	Endpoint	Purpose
	implementation-plan/ return	
POST	/projects/{project}/ recommendation	PCA submits SDMM/IDMM/DICT
recommendation
POST	/projects/{project}/ recommendation/approve	Same PCA approves recommendation
POST	/projects/{project}/ recommendation/reject	Same PCA rejects recommendation
GET	/projects/{project}/ gates/execution	Validate all Execution gates
POST	/projects/{project}/ transition/execution	Enter Execution when every gate passes

Execution, RTM, evidence, and progress

Method	Endpoint	Purpose
POST	/projects/{project}/ rtm/requirements	PP creates Pending requirement
POST	/projects/{project}/ rtm/requirements/
{requirement}/review	PR reviews requirement
PUT	/projects/{project}/ execution/activities/
{activity}/progress	Record validated actual dates and remarks
GET	/projects/{project}/ execution/activities/
{activity}/remarks	Retrieve immutable remarks history
GET	/projects/{project}/ execution/status	Return calculated progress
GET/POST	/projects/{project}/ rtm/requirements/
{requirement}/tests	List or record FAT/SAT/UAT
GET	/projects/{project}/ rtm/requirements/
{requirement}/tests/
{test}/evidence	Download evidence
POST	/projects/{project}/ rtm/requirements/
{requirement}/tests/	PR finalizes UAT

Method	Endpoint	Purpose
	uat/{test}/finalize	

Test creation accepts multipart fields type, result, comments, tested_at, and optional evidence file named evidence.

Closure

Method	Endpoint	Purpose
POST	/projects/{project}/ closure/documents	PP uploads versioned closure document
POST	/projects/{project}/ closure/documents/
{document}/review	PR approves or returns document
GET	/projects/{project}/ closure/validation	Validate every closure gate
GET	/projects/{project}/ closure/validation/ activities	Validate completed activities
GET	/projects/{project}/ closure/validation/rtm	Validate RTM is clear
GET	/projects/{project}/ closure/validation/uat	Validate passing finalized UAT
GET	/projects/{project}/ closure/validation/ documents	Validate closure documents
POST	/projects/{project}/ closure/approve	PR closes and archives immutable project

Reports and governance

Method	Endpoint	Purpose
GET	/reports/projects/
{project}/progress	Full progress data
GET	/reports/projects/
{project}/ implementation-plan/ excel	Download Excel-compatible plan
GET	/reports/projects/
{project}/	Download plan PDF

Method	Endpoint	Purpose
	implementation-plan/ pdf	
GET	/reports/projects/
{project}/rtm/pdf	Download RTM PDF
GET	/reports/projects/
{project}/closure/pdf	Download closure PDF
GET	/reports/aggregate	Authorized aggregate counts/progress
GET	/reports/audit/export	SA/AUD audit CSV export
GET	/projects/{project}/ approvals/history	Approval and invalidation history
GET	/projects/{project}/ audit-trail	Project audit records

Notifications

Method	Endpoint	Purpose
GET	/notifications	Compute the current user's pending actionable items
GET	/notifications/unread	Alias for current pending actionable items

Notifications are derived from current workflow and deadline data, are not stored, and include deterministic IDs plus an action_url. Read/dismiss state is therefore not maintained by the backend.

Dedicated auditor API
AUD has GET-only access to /audit/projects, /audit/projects/{project}, its
/implementation-plan, /rtm, /execution, /closure, and /audit/logs. Global middleware rejects every AUD POST, PUT, PATCH, and DELETE request with HTTP 403.

Error envelope
All API validation, authentication, authorization, missing-resource, and HTTP errors use:


Fixed workflow
registration/draft → planning/not_started → execution/ongoing → archived/closed. Server-side gates, permissions, project scope, PostgreSQL checks, audit history, and archive immutability prevent normal bypass.

POST /api/projects/{project}/implementation-plan/submit

PUT    /api/projects/{project}/rtm/requirements/{requirement}
DELETE /api/projects/{project}/rtm/requirements/{requirement}

PUT /api/projects/{project}/rtm/requirements/{requirement}/progress
GET /api/projects/{project}/rtm/requirements/{requirement}/remarks

POST /api/projects/{project}/execution/documents/{document}/review


Rules include:
- Only assigned PP can submit.
- At least one activity is required.
- Only Draft or Returned plans can be submitted.
- Activities and Planning documents cannot change during review.
- Only assigned PR can return or approve.
- PCA recommendations require an approved plan.
- Editing an approved plan invalidates approval and resets it to Draft.
- Computed notifications now respect the actual plan status.
RTM changes
The assigned PP can now:
- Edit a Pending requirement.
- Delete an untested Pending requirement.
- Record actual start/end dates and remarks.
- Retrieve immutable remark history.
Additional protections:
- Requirement references must be unique within a project.
- Reviewed requirements cannot be edited or deleted.
- Requirements with FAT, SAT or UAT records cannot be deleted.
- Progress updates do not bypass the PR-controlled requirement status.
Execution-document review
The assigned PR can approve or return the latest activity evidence:
{
  "decision": "returned",
  "comments": "Upload signed acceptance evidence."
}

The endpoint rejects:
- Documents belonging to another project
- Closure documents
- Documents not connected to an activity
- Superseded or non-latest versions
- Requests outside Execution
- Returned decisions without comments
The existing closure-review endpoint remains available, but it now accepts only closure documents.


ALL USERS
{

"_u"uuuuuuu: 1,

""	: "	"	,

"email": "sa@example.com",

"created_at": "2026-08-20T12:46:17.000000Z",

"created_by": 1,

"updated_at":    "2026-08-20T13:18:58.000000Z",

"updated_by": 1, "remember_token": null, "status": "1",
""	: [

{

"role_id": 4,

""	: "	"	,

"description": "SA: system-wide user, role, permission, and configuration administration", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": { "_u"uuuuuuu: 1, "role_id": 4,
""uuu: 1,

"assigned_at": "2026-08-20 15:46:17",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}

}

]

},

{

"_"	: 2,

""	: "	"	,uuuuuu uuu
"email": "reviewer@nssf.test",

"created_at": "2026-08-21T11:17:22.000000Z",

"created_by": 1,

"updated_at":    "2026-08-21T11:18:19.000000Z",

"updated_by": 1, "remember_token": null, "status": "0",
""	: [

{

"role_id": 1,

"name": "Project Reviewer",

"description": "PR: registers, reviews, and closes authorized projects", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": {

"_"	: 2,

"role_id": 1,

""	: 2,

"assigned_at": "2026-08-21 14:17:22",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}

}

]

},

{

"_u"uuuuuuu: 3,

"name": "Edor",

"email": "", "created_at": "2026-08-21T11:19:18.000000Z",
"created_by": 1,

"updated_at":    "2026-08-21T11:19:18.000000Z",

"updated_by": 1, "remember_token": null, "status": "1",
"roles": [

{

"role_id": 1,

"name": "Project Reviewer",

"description": "PR: registers, reviews, and closes authorized projects", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": {

"_u"uuuuuuu: 3,

"role_id": 1,

""uuu: 3,

"assigned_at": "2026-08-21 14:19:18",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}

}

]

},

{

"_u"uuuuuuu: 4,

"name": "Jumaa Haji",

"email": "JumaPlanner@nssf.test", "created_at": "2026-08-21T11:21:08.000000Z",
"created_by": 1,

"updated_at":    "2026-08-21T11:21:08.000000Z",

"updated_by": 1,

"remember_token": null, "status": "1",
"roles": [

{

"role_id": 2,

"name": "Project Planner",

"description": "PP: plans and executes assigned projects", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": { "_u"uuuuuuu: 4, "role_id": 2,
""uuu: 4,

"assigned_at": "2026-08-21 14:21:08",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}

}

]

},

{

"_"	: 5,

"name": "Cleopatra Samwel", "email": "CleoApprover@nssf.test",
"created_at": "2026-08-21T11:25:07.000000Z",

"created_by": 1,

"updated_at":    "2026-08-21T11:25:07.000000Z",

"updated_by": 1, "remember_token": null, "status": "1",
"roles": [

{

"role_id": 3,

"name": "Project Approver",

"description": "PCA: recommends and approves or rejects routed projects", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": {

"_"	: 5,

"role_id": 3,

""	: 5,

"assigned_at": "2026-08-21 14:25:07",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}

}

]

},

{

"_"	: 6,

"name": "Kelvin Chief",

"email": "chiefAdmin@nssf.test", "created_at": "2026-08-21T11:28:20.000000Z",
"created_by": 1,

"updated_at":    "2026-08-21T11:28:20.000000Z",

"updated_by": 1, "remember_token": null,

"status": "1", "roles": [
{

"role_id": 4,

"name": "Project Admin",

"description": "SA: system-wide user, role, permission, and configuration administration", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": {

"_"	: 6,

"role_id": 4,

""	: 6,

"assigned_at": "2026-08-21 14:28:20",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}

}

]

},

{

"_u"uuuuuuu: 7,

"name": "Peter Ishumi",

"email": "ishumiauditor@nssf.test", "created_at": "2026-08-21T11:31:59.000000Z",
"created_by": 1,

"updated_at":    "2026-08-21T11:34:53.000000Z",

"updated_by": 1, "remember_token": null, "status": "1",
"roles": [

{

"role_id": 5,

"name": "System Auditor",

"description": "AUD: strictly read-only audit and project access", "created_at": "2026-08-20 15:45:38",
"updated_at":  "2026-08-2015:45:38",

"pivot": { "_u"uuuuuuu: 7, "role_id": 5,

""uuu: 7,

"assigned_at": "2026-08-21 14:31:59",

"assigned_by": 1, "status": "active", "assigned_to": null, "revoked_at": null, "revoked_by": null
}