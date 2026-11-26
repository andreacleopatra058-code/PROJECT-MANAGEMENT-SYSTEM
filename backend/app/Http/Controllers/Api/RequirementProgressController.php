<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectPhase;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\RequirementRemarkHistory;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectProgressService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class RequirementProgressController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectProgressService $progress, private readonly AuditService $audit) {}

    public function update(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'execute', ['PP']);
        abort_unless($project->phase === ProjectPhase::Execution, 422, 'Requirement progress is only available during Execution.');
        abort_unless($requirement->project_id === $project->project_id, 404);

        $actualStart = $request->input('actual_start_date') ?: $requirement->actual_start_date?->toDateString();
        $data = $request->validate([
            'actual_start_date' => ['sometimes', 'nullable', 'date', 'before_or_equal:today'],
            'actual_end_date' => array_values(array_filter(['sometimes', 'nullable', 'date', 'before_or_equal:today', $actualStart ? 'after_or_equal:'.$actualStart : null])),
            'remarks' => ['sometimes', 'nullable', 'string'],
        ]);
        if ($data === []) {
            throw ValidationException::withMessages(['progress' => ['Provide an actual date or remarks to update.']]);
        }
        if (! $actualStart) {
            throw ValidationException::withMessages(['actual_start_date' => ['The first progress update must include Actual Start Date.']]);
        }

        $old = $requirement->toArray();
        $requirement->update($data + [
            'status' => ! empty($data['actual_end_date']) ? 'completed' : 'ongoing',
        ]);

        if (! empty($data['remarks'])) {
            RequirementRemarkHistory::query()->create([
                'project_requirement_id' => $requirement->project_requirement_id,
                'remarks' => $data['remarks'],
                'created_by' => $request->user()->user_id,
            ]);
        }

        $this->audit->record($request->user(), 'update_requirement_progress', $requirement, $project, $old, $requirement->fresh()->toArray(), $data['remarks'] ?? null);
        $this->progress->recalculate($project);

        return $this->success($requirement->fresh(), 'Requirement progress updated');
    }

    public function remarks(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($requirement->project_id === $project->project_id, 404);

        return $this->success($requirement->remarkHistory()->latest()->get(), 'Requirement remark history retrieved');
    }
}
