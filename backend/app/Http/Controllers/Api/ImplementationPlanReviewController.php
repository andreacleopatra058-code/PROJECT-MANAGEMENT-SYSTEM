<?php

namespace App\Http\Controllers\Api;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectApproval;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectWorkflowService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ImplementationPlanReviewController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectWorkflowService $workflow, private readonly AuditService $audit) {}

    public function submit(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'plan', ['PP']);
        abort_unless($project->phase === ProjectPhase::Planning, 422, 'Plan submission is only valid in planning.');
        abort_unless(
            in_array($project->implementation_plan_status, [ImplementationPlanStatus::Draft, ImplementationPlanStatus::Returned], true),
            422,
            'Only a draft or returned Implementation Plan may be submitted.',
        );
        abort_unless($project->activities()->exists(), 422, 'At least one plan activity is required before submission.');
        $incomplete = $project->activities()
            ->where(fn ($query) => $query->whereNull('name')->orWhere('name', '')->orWhereNull('deliverable')->orWhere('deliverable', '')->orWhereNull('planned_start_date')->orWhereNull('planned_end_date')->orWhereNull('responsible_user_id'))
            ->count();
        if ($incomplete > 0) {
            throw \Illuminate\Validation\ValidationException::withMessages(['activities' => ["Complete every activity before submission. {$incomplete} activity draft(s) are incomplete."]]);
        }
        abort_unless($project->reviewer_id, 422, 'A Project Reviewer must be assigned before submission.');

        $data = $request->validate(['remarks' => ['required', 'string']]);
        $old = $project->toArray();
        $project->update([
            'implementation_plan_status' => ImplementationPlanStatus::UnderReview,
            'plan_submitted_at' => now(),
            'plan_submitted_by' => $request->user()->user_id,
            'updated_by' => $request->user()->user_id,
        ]);
        $this->audit->record($request->user(), 'submit_implementation_plan', $project, $project, $old, $project->fresh()->toArray(), $data['remarks']);

        return $this->success($project->fresh(), 'Implementation Plan submitted for review');
    }

    public function approve(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'approve', ['PR']);
        abort_unless($project->phase === ProjectPhase::Planning, 422, 'Plan approval is only valid in planning.');
        abort_unless($project->implementation_plan_status === ImplementationPlanStatus::UnderReview, 422, 'Only an Implementation Plan under review may be approved.');
        $data = $request->validate(['remarks' => ['required', 'string']]);
        $approval = ProjectApproval::query()->create(['project_id' => $project->project_id, 'type' => 'implementation_plan', 'decision' => 'approved', 'remarks' => $data['remarks'], 'actor_id' => $request->user()->user_id]);
        $project->update(['status' => 'planning', 'implementation_plan_status' => ImplementationPlanStatus::Approved, 'updated_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'approve_plan', $approval, $project, null, $approval->toArray());

        return $this->success($approval, 'Implementation plan approved', 201);
    }

    public function returnForRevision(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'return', ['PR']);
        abort_unless($project->phase === ProjectPhase::Planning, 422, 'Plan return is only valid in planning.');
        abort_unless($project->implementation_plan_status === ImplementationPlanStatus::UnderReview, 422, 'Only an Implementation Plan under review may be returned.');
        $data = $request->validate(['remarks' => ['required', 'string']]);
        $approval = ProjectApproval::query()->create(['project_id' => $project->project_id, 'type' => 'implementation_plan', 'decision' => 'returned', 'remarks' => $data['remarks'], 'actor_id' => $request->user()->user_id]);
        $this->workflow->invalidatePlanApproval($project, $request->user(), $data['remarks']);
        $project->update(['implementation_plan_status' => ImplementationPlanStatus::Returned, 'updated_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'return_plan', $approval, $project, null, $approval->toArray(), $data['remarks']);

        return $this->success($approval, 'Implementation plan returned');
    }
}
