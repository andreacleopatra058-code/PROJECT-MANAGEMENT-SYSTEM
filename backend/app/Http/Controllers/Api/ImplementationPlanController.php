<?php

namespace App\Http\Controllers\Api;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\RtmStatus;
use App\Http\Controllers\Controller;
use App\Models\PlanActivity;
use App\Models\Project;
use App\Rules\RemarkWordLimit;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectTransactionService;
use App\Services\ProjectRtmService;
use App\Services\ProjectWorkflowService;
use App\Services\RequirementStructureService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ImplementationPlanController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectWorkflowService $workflow, private readonly ProjectTransactionService $transactions, private readonly RequirementStructureService $requirementStructure, private readonly ProjectRtmService $rtm, private readonly AuditService $audit) {}

    public function index(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        $filters = $request->validate([
            'status' => ['sometimes', Rule::in(['not_started', 'ongoing', 'completed'])],
            'responsible_user_id' => ['sometimes', 'integer', 'exists:users,user_id'],
            'is_key_deliverable' => ['sometimes', 'boolean'],
            'planned_from' => ['sometimes', 'date'],
            'planned_to' => ['sometimes', 'date', 'after_or_equal:planned_from'],
            'include_pending' => ['sometimes', 'boolean'],
        ]);

        $activities = $project->activities()
            ->with(['documents', 'responsibleUser'])
            ->when($filters['status'] ?? null, fn ($query, $value) => $query->where('status', $value))
            ->when($filters['responsible_user_id'] ?? null, fn ($query, $value) => $query->where('responsible_user_id', $value))
            ->when(array_key_exists('is_key_deliverable', $filters), fn ($query) => $query->where('is_key_deliverable', $filters['is_key_deliverable']))
            ->when($filters['planned_from'] ?? null, fn ($query, $value) => $query->whereDate('planned_start_date', '>=', $value))
            ->when($filters['planned_to'] ?? null, fn ($query, $value) => $query->whereDate('planned_end_date', '<=', $value))
            ->orderBy('planned_start_date')
            ->orderBy('plan_activity_id')
            ->get();

        if ($request->boolean('include_pending')) {
            return $this->success([
                'activities' => $activities,
                'pending_changes' => $project->transactions()
                    ->with('performer:user_id,name')
                    ->where('module', 'implementation_plan')
                    ->where('subject_type', 'activity')
                    ->where('status', 'pending')
                    ->latest('project_transaction_id')
                    ->get(),
            ], 'Implementation plan retrieved');
        }

        return $this->success($activities, 'Implementation plan retrieved');
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'plan', ['PP']);
        abort_unless($project->phase === ProjectPhase::Planning, 422, 'Activities may only change during planning.');
        $this->authorizePlanEditing($project);
        $data = $this->validated($request) + ['project_id' => $project->project_id, 'created_by' => $request->user()->user_id];
        if ($project->implementation_plan_status === ImplementationPlanStatus::Approved) {
            $remarks = $this->requiredRemarks($request);
            $transaction = $this->transactions->propose($project, $request->user(), 'implementation_plan', 'plan_activity_created', 'activity', null, 'create', null, $data, $remarks);

            return $this->success($transaction, 'Activity creation is pending review', 202);
        }
        $activity = PlanActivity::query()->create($data);
        $this->rtm->forActivity($project, $activity->plan_activity_id);
        $this->workflow->invalidatePlanApproval($project, $request->user(), 'Plan activity added');
        $this->audit->record($request->user(), 'create_plan_activity', $activity, $project, null, $activity->toArray());

        return $this->success($activity, 'Plan activity created', 201);
    }

    public function update(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'plan', ['PP']);
        abort_unless($activity->project_id === $project->project_id, 404);
        abort_unless($project->phase === ProjectPhase::Planning, 422);
        $this->authorizePlanEditing($project, $activity);
        $data = $this->validated($request, true);
        $this->requirementStructure->validateActivitySchedule($activity, $data);
        if ($project->implementation_plan_status === ImplementationPlanStatus::Approved) {
            $remarks = $this->requiredRemarks($request);
            $transaction = $this->transactions->propose($project, $request->user(), 'implementation_plan', 'plan_activity_updated', 'activity', $activity->plan_activity_id, 'update', $activity->toArray(), $data, $remarks);

            return $this->success($transaction, 'Activity update is pending review', 202);
        }
        $old = $activity->toArray();
        $activity->update($data);
        $this->workflow->invalidatePlanApproval($project, $request->user(), 'Material plan activity changed');
        $this->audit->record($request->user(), 'update_plan_activity', $activity, $project, $old, $activity->fresh()->toArray());

        return $this->success($activity->fresh(), 'Plan activity updated; prior approval invalidated');
    }

    public function destroy(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'plan', ['PP']);
        abort_unless($activity->project_id === $project->project_id, 404);
        abort_unless($project->phase === ProjectPhase::Planning, 422);
        $this->authorizePlanEditing($project, $activity);
        abort_if($activity->requirements()->exists(), 422, 'An activity with RTM requirements cannot be deleted. Reassign or remove its requirements first.');
        if ($project->implementation_plan_status === ImplementationPlanStatus::Approved) {
            $remarks = $this->requiredRemarks($request);
            $transaction = $this->transactions->propose($project, $request->user(), 'implementation_plan', 'plan_activity_deleted', 'activity', $activity->plan_activity_id, 'delete', $activity->toArray(), null, $remarks);

            return $this->success($transaction, 'Activity deletion is pending review', 202);
        }
        $old = $activity->toArray();
        $this->workflow->invalidatePlanApproval($project, $request->user(), 'Plan activity deleted');
        $this->audit->record($request->user(), 'delete_plan_activity', $activity, $project, $old, null);
        $activity->delete();

        return $this->success(null, 'Plan activity deleted; prior approval invalidated');
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $p = 'sometimes';

        $endRules = [$p, 'nullable', 'date'];
        if ($request->filled('planned_start_date')) {
            $endRules[] = 'after_or_equal:planned_start_date';
        }

        return $request->validate(['name' => [$p, 'nullable', 'string', 'max:255'], 'deliverable' => [$p, 'nullable', 'string', 'max:255'], 'planned_start_date' => [$p, 'nullable', 'date'], 'planned_end_date' => $endRules, 'responsible_user_id' => [$p, 'nullable', 'integer', 'exists:users,user_id'], 'is_key_deliverable' => ['sometimes', 'boolean']]);
    }

    private function requiredRemarks(Request $request): string
    {
        return $request->validate(['remarks' => ['required', 'string', new RemarkWordLimit]])['remarks'];
    }

    private function authorizePlanEditing(Project $project, ?PlanActivity $activity = null): void
    {
        abort_if($activity?->rtm?->status === RtmStatus::UnderReview, 422, 'This activity cannot change while its RTM is under review.');
        abort_if(
            $project->implementation_plan_status === ImplementationPlanStatus::UnderReview,
            422,
            'The Implementation Plan cannot change while it is under review.',
        );
    }
}
