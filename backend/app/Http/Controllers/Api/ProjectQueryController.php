<?php

namespace App\Http\Controllers\Api;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\ProjectStatus;
use App\Enums\ProjectType;
use App\Enums\RtmStatus;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Project;
use App\Services\ProjectAuthorizationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProjectQueryController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'phase' => ['sometimes', Rule::enum(ProjectPhase::class)],
            'status' => ['sometimes', Rule::enum(ProjectStatus::class)],
            'project_type' => ['sometimes', Rule::enum(ProjectType::class)],
            'implementation_plan_status' => ['sometimes', Rule::enum(ImplementationPlanStatus::class)],
            'rtm_status' => ['sometimes', Rule::enum(RtmStatus::class)],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $projects = $this->authorization->scopeFor($request->user())
            ->with(['reviewer', 'planner', 'pca', 'recommendations'])
            ->when($filters['phase'] ?? null, fn ($query, $value) => $query->where('phase', $value))
            ->when($filters['status'] ?? null, fn ($query, $value) => $query->where('status', $value))
            ->when($filters['project_type'] ?? null, fn ($query, $value) => $query->where('project_type', $value))
            ->when($filters['implementation_plan_status'] ?? null, fn ($query, $value) => $query->where('implementation_plan_status', $value))
            ->when($filters['rtm_status'] ?? null, fn ($query, $value) => $query->where('rtm_status', $value))
            ->latest('project_id')
            ->paginate($filters['per_page'] ?? 20)
            ->withQueryString();

        return $this->success($projects, 'Authorized projects retrieved');
    }

    public function show(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);
        $project->load(['reviewer', 'planner', 'pca', 'members.user', 'documents', 'activities', 'approvals', 'recommendations', 'requirements.tests']);

        return $this->success($project, 'Project retrieved');
    }

    public function approvals(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);

        return $this->success($project->approvals()->latest()->get(), 'Approval history retrieved');
    }

    public function auditTrail(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);

        return $this->success(AuditLog::query()->where('project_id', $project->project_id)->latest()->paginate(50), 'Audit trail retrieved');
    }

    private function authorizeView(Request $request, Project $project): void
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
    }
}
