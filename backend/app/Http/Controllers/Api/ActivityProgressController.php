<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectPhase;
use App\Http\Controllers\Controller;
use App\Models\ActivityRemarkHistory;
use App\Models\PlanActivity;
use App\Models\Project;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectProgressService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityProgressController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectProgressService $progress, private readonly AuditService $audit) {}

    public function update(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'execute', ['PP']);
        abort_unless($project->phase === ProjectPhase::Execution, 422, 'Progress is only available during Execution.');
        abort_unless($activity->project_id === $project->project_id, 404);
        $data = $request->validate([
            'actual_start_date' => ['required_without:actual_end_date', 'nullable', 'date', 'after_or_equal:'.$activity->planned_start_date->toDateString(), 'before_or_equal:today'],
            'actual_end_date' => ['nullable', 'date', 'before_or_equal:today', 'after_or_equal:actual_start_date'],
            'remarks' => ['nullable', 'string'],
        ]);
        if (! $activity->actual_start_date && empty($data['actual_start_date'])) {
            abort(422, 'The first progress update must include Actual Start Date.');
        }
        if (! empty($data['actual_end_date']) && ! ($data['actual_start_date'] ?? $activity->actual_start_date)) {
            abort(422, 'Actual Start Date is required before Actual End Date.');
        }
        $old = $activity->toArray();
        $activity->update($data + ['status' => ! empty($data['actual_end_date']) ? 'completed' : 'ongoing']);
        if (! empty($data['remarks'])) {
            ActivityRemarkHistory::query()->create(['plan_activity_id' => $activity->plan_activity_id, 'remarks' => $data['remarks'], 'created_by' => $request->user()->user_id]);
        }
        $this->audit->record($request->user(), 'update_progress', $activity, $project, $old, $activity->fresh()->toArray(), $data['remarks'] ?? null);
        $this->progress->recalculate($project);

        return $this->success($activity->fresh(), 'Progress updated');
    }

    public function remarks(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($activity->project_id === $project->project_id, 404);

        return $this->success($activity->remarkHistory()->latest()->get(), 'Activity remark history retrieved');
    }
}
