export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    ME: '/auth/me',
    LOGOUT: '/auth/logout',
  },
  USERS: '/users',
  USER: (userId) => `/users/${userId}`,
  USER_DEACTIVATE: (userId) => `/users/${userId}/deactivate`,
  USER_REACTIVATE: (userId) => `/users/${userId}/reactivate`,
  ROLES: '/roles',
  USER_ROLE_ASSIGN: (userId) => `/users/${userId}/roles/assign`,
  USER_ROLE_REVOKE: (userId) => `/users/${userId}/roles/revoke`,
  ADMIN: {
    ROLES: '/admin/roles',
    PERMISSIONS: '/admin/permissions',
    SESSIONS: '/admin/sessions',
    SESSION: (tokenId) => `/admin/sessions/${tokenId}`,
    USER_SESSIONS: (userId) => `/admin/users/${userId}/sessions`,
    AUDIT_LOGS: '/admin/audit-logs',
    SETTINGS: '/admin/settings',
    ANNUAL_PLAN: '/admin/annual-plan',
    ACTIVITY_CATALOGUE: '/admin/activity-catalogue',
  },
  PROJECTS: {
    LIST: '/projects',
    REGISTER: '/projects/register',
    REGISTRATION_USERS: '/projects/register',
    ANNUAL_PLAN: '/projects/annual-plan',
    CATEGORY_ACTIVITIES: (category) =>
      `/projects/categories/${encodeURIComponent(category)}/activities`,
    DETAIL: (projectId) => `/projects/${projectId}`,
    DETAILS: (projectId) => `/projects/${projectId}/details`,
    SUBMIT: (projectId) => `/projects/${projectId}/submit`,
    ASSIGN_PLANNER: (projectId) => `/projects/${projectId}/assign-planner`,
    TEAM_MEMBERS: (projectId) => `/projects/${projectId}/team-members`,
    TEAM_MEMBER: (projectId, memberId) => `/projects/${projectId}/team-members/${memberId}`,
    DOCUMENTS: (projectId) => `/projects/${projectId}/documents`,
    DOCUMENT_INITIAL: (projectId) => `/projects/${projectId}/documents/initial`,
    DOCUMENT: (projectId, documentId) => `/projects/${projectId}/documents/${documentId}`,
    DOCUMENT_DOWNLOAD: (projectId, documentId) =>
      `/projects/${projectId}/documents/${documentId}/download`,
    IMPLEMENTATION_PLAN: (projectId) => `/projects/${projectId}/implementation-plan`,
    PLAN_ACTIVITY: (projectId, activityId) =>
      `/projects/${projectId}/implementation-plan/activities/${activityId}`,
    PLAN_ACTIVITIES: (projectId) => `/projects/${projectId}/implementation-plan/activities`,
    PLAN_APPROVE: (projectId) => `/projects/${projectId}/implementation-plan/approve`,
    PLAN_RETURN: (projectId) => `/projects/${projectId}/implementation-plan/return`,
    PLAN_SUBMIT: (projectId) => `/projects/${projectId}/implementation-plan/submit`,
    EXECUTION_STATUS: (projectId) => `/projects/${projectId}/execution/status`,
    ACTIVITY_PROGRESS: (projectId, activityId) =>
      `/projects/${projectId}/execution/activities/${activityId}/progress`,
    ACTIVITY_REMARKS: (projectId, activityId) =>
      `/projects/${projectId}/execution/activities/${activityId}/remarks`,
    EXECUTION_DOCUMENT_REVIEW: (projectId, documentId) =>
      `/projects/${projectId}/execution/documents/${documentId}/review`,
    RTM: (projectId) => `/projects/${projectId}/rtm`,
    RTM_SUBMIT: (projectId) => `/projects/${projectId}/rtm/submit`,
    RTM_APPROVE: (projectId) => `/projects/${projectId}/rtm/approve`,
    RTM_RETURN: (projectId) => `/projects/${projectId}/rtm/return`,
    RTM_ACTIVITY_SUBMIT: (projectId, activityId) =>
      `/projects/${projectId}/implementation-plan/activities/${activityId}/rtm/submit`,
    RTM_ACTIVITY_APPROVE: (projectId, activityId) =>
      `/projects/${projectId}/implementation-plan/activities/${activityId}/rtm/approve`,
    RTM_ACTIVITY_RETURN: (projectId, activityId) =>
      `/projects/${projectId}/implementation-plan/activities/${activityId}/rtm/return`,
    RTM_REQUIREMENTS: (projectId) => `/projects/${projectId}/rtm/requirements`,
    RTM_REQUIREMENT: (projectId, requirementId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}`,
    RTM_REQUIREMENT_SUBMIT: (projectId, requirementId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/submit`,
    RTM_REQUIREMENT_PROGRESS: (projectId, requirementId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/progress`,
    RTM_REQUIREMENT_REMARKS: (projectId, requirementId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/remarks`,
    RTM_REQUIREMENT_REVIEW: (projectId, requirementId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/review`,
    RTM_REQUIREMENT_TESTS: (projectId, requirementId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/tests`,
    RTM_TEST_EVIDENCE: (projectId, requirementId, testId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/tests/${testId}/evidence`,
    RTM_TEST_UAT_FINALIZE: (projectId, requirementId, testId) =>
      `/projects/${projectId}/rtm/requirements/${requirementId}/tests/uat/${testId}/finalize`,
    RECOMMENDATION: (projectId) => `/projects/${projectId}/recommendation`,
    RECOMMENDATION_APPROVE: (projectId) => `/projects/${projectId}/recommendation/approve`,
    RECOMMENDATION_REJECT: (projectId) => `/projects/${projectId}/recommendation/reject`,
    EXECUTION_GATE: (projectId) => `/projects/${projectId}/gates/execution`,
    TRANSITION_EXECUTION: (projectId) => `/projects/${projectId}/transition/execution`,
    CLOSURE_VALIDATION: (projectId) => `/projects/${projectId}/closure/validation`,
    CLOSURE_APPROVE: (projectId) => `/projects/${projectId}/closure/approve`,
    CLOSURE_DOCUMENTS: (projectId) => `/projects/${projectId}/closure/documents`,
    CLOSURE_DOCUMENT_REVIEW: (projectId, documentId) =>
      `/projects/${projectId}/closure/documents/${documentId}/review`,
    APPROVALS_HISTORY: (projectId) => `/projects/${projectId}/approvals/history`,
    MINUTES: (projectId) => `/projects/${projectId}/minutes`,
  },
  REPORTS: {
    PROJECT_PROGRESS: (projectId) => `/reports/projects/${projectId}/progress`,
    PLAN_EXCEL: (projectId) => `/reports/projects/${projectId}/implementation-plan/excel`,
    PLAN_PDF: (projectId) => `/reports/projects/${projectId}/implementation-plan/pdf`,
    RTM_PDF: (projectId) => `/reports/projects/${projectId}/rtm/pdf`,
    PROGRESS_REPORT_PDF: (projectId) => `/reports/projects/${projectId}/progress-report/pdf`,
    PROGRESS_REPORT_EXCEL: (projectId) => `/reports/projects/${projectId}/progress-report/excel`,
    PROGRESS_REPORT_DOCX: (projectId) => `/reports/projects/${projectId}/progress-report/docx`,
    FINAL_REPORT_PDF: (projectId) => `/reports/projects/${projectId}/final-report/pdf`,
    FINAL_REPORT_EXCEL: (projectId) => `/reports/projects/${projectId}/final-report/excel`,
    FINAL_REPORT_DOCX: (projectId) => `/reports/projects/${projectId}/final-report/docx`,
  },
  NOTIFICATIONS: {
    LIST: '/notifications',
    UNREAD: '/notifications/unread',
  },
};

export default API_ENDPOINTS;
