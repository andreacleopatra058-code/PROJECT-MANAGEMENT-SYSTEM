<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectMinute;
use App\Services\ProjectAuthorizationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectMinuteController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization) {}

    public function index(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        $filters = $request->validate([
            'action' => ['sometimes', 'string', 'max:100'],
            'module' => ['sometimes', 'string', 'max:80'],
            'performed_by' => ['sometimes', 'integer', 'exists:users,user_id'],
            'subject_type' => ['sometimes', 'string', 'max:80'],
            'subject_id' => ['sometimes', 'integer', 'min:1'],
            'date_from' => ['sometimes', 'date'],
            'date_to' => ['sometimes', 'date', 'after_or_equal:date_from'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $minutes = $project->minutes()
            ->with('performer:user_id,name')
            ->when($filters['action'] ?? null, fn ($query, $value) => $query->where('action', $value))
            ->when($filters['module'] ?? null, fn ($query, $value) => $query->where('module', $value))
            ->when($filters['performed_by'] ?? null, fn ($query, $value) => $query->where('performed_by', $value))
            ->when($filters['subject_type'] ?? null, fn ($query, $value) => $query->where('subject_type', $value))
            ->when($filters['subject_id'] ?? null, fn ($query, $value) => $query->where('subject_id', $value))
            ->when($filters['date_from'] ?? null, fn ($query, $value) => $query->whereDate('created_at', '>=', $value))
            ->when($filters['date_to'] ?? null, fn ($query, $value) => $query->whereDate('created_at', '<=', $value))
            ->latest('project_minute_id')
            ->paginate($filters['per_page'] ?? 20);

        return $this->success($minutes, 'Project minutes retrieved');
    }

    public function show(Request $request, Project $project, ProjectMinute $minute): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($minute->project_id === $project->project_id, 404);

        return $this->success($minute->load('performer:user_id,name'), 'Project minute retrieved');
    }
}
