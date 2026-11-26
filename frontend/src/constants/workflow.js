/**
 * Frontend workflow filters aligned with SN1 (Planning) → SN2 (Execution) → SN3 (Closure).
 * Backend reference only — do not change backend from the frontend.
 */

/** @typedef {'registration' | 'planning' | 'execution' | 'closure' | 'archived'} WorkflowPhase */

export const WORKFLOW_PHASE = {
  REGISTRATION: 'registration',
  PLANNING: 'planning',
  EXECUTION: 'execution',
  CLOSURE: 'closure',
  ARCHIVED: 'archived',
};

/**
 * Project list filters for GET /projects (one object = one request; merged client-side).
 * @type {Record<string, Array<Record<string, string>>>}
 */
export const WORKFLOW_PROJECT_FILTERS = {
  /** SN1 — PP: projects assigned for plan preparation */
  preparePlan: [
    { phase: 'planning', implementation_plan_status: 'draft' },
    { phase: 'planning', implementation_plan_status: 'returned' },
    { phase: 'planning', implementation_plan_status: 'under_review' },
    { phase: 'planning', implementation_plan_status: 'approved' },
  ],

  /** SN1 — PP: planning projects eligible for new plan (dropdown) */
  assignPlan: [{ phase: 'planning' }],

  /** SN1 — PR: plans awaiting review, returned, or already approved */
  reviewPlan: [
    { phase: 'planning', implementation_plan_status: 'under_review' },
    { phase: 'planning', implementation_plan_status: 'returned' },
    { phase: 'planning', implementation_plan_status: 'approved' },
  ],

  /** SN1 — PP: prepare RTM after plan approved (planning phase) */
  prepareRtm: [
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'draft' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'returned' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'under_review' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'approved' },
  ],

  /** SN1 — PP: legacy narrow filter; Prepare RTM dropdown uses prepareRtm + per-activity checks instead */
  prepareRtmEligible: [
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'draft' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'returned' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'under_review' },
  ],

  /** SN1 — PR: RTM submitted, returned, or approved for review history (planning phase) */
  reviewRtm: [
    // The project-level RTM remains draft while only some activity RTMs are approved.
    // Include it here; the reviewer table applies the authoritative per-activity status.
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'draft' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'under_review' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'returned' },
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'approved' },
  ],

  /** SN1 — PCA: plan + RTM approved, awaiting recommendation.
   * Also includes later phases so a project already recommended (and then
   * transitioned to execution/closure/archived) doesn't disappear from the
   * "Recommended" tab and dashboard cards. */
  recommendation: [
    { phase: 'planning', implementation_plan_status: 'approved', rtm_status: 'approved' },
    { phase: 'execution' },
    { phase: 'closure' },
    { phase: 'archived' },
  ],

  /** SN2 Track B — PP: update requirement progress / tests (execution phase) */
  updateRequirements: [{ phase: 'execution', rtm_status: 'approved' }],

  /** SN2 Track A — PP: activity progress updates */
  updateProjectStatus: [
    { phase: 'execution', status: 'ongoing' },
    { phase: 'execution', status: 'ready_for_closure' },
  ],

  /** SN3 — PR: closure queue */
  closure: [{ phase: 'execution' }, { phase: 'archived', status: 'closed' }],
};

export default WORKFLOW_PROJECT_FILTERS;
