<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Project;
use App\Services\ProjectAuthorizationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditorController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization) {}

    public function projects(Request $request): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success(Project::query()->with(['reviewer', 'planner', 'pca'])->latest()->paginate(30), 'Auditor projects retrieved');
    }

    public function project(Request $request, Project $project): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success($project->load(['members', 'documents', 'activities', 'approvals', 'recommendations', 'requirements.tests']), 'Auditor project retrieved');
    }

    public function implementationPlan(Request $request, Project $project): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success($project->activities()->with('documents')->get(), 'Auditor Implementation Plan retrieved');
    }

    public function rtm(Request $request, Project $project): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success($project->requirements()->with('tests')->get(), 'Auditor RTM retrieved');
    }

    public function execution(Request $request, Project $project): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success(['project' => $project, 'activities' => $project->activities, 'requirements' => $project->requirements()->with('tests')->get()], 'Auditor execution dashboard retrieved');
    }

    public function closure(Request $request, Project $project): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success(['project' => $project, 'documents' => $project->documents()->where('type', 'like', 'closure_%')->get()], 'Auditor closure dashboard retrieved');
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $this->requireAuditor($request);

        return $this->success(AuditLog::query()->latest()->paginate(100), 'Auditor logs retrieved');
    }

    private function requireAuditor(Request $request): void
    {
        abort_unless($this->authorization->hasRole($request->user(), 'AUD'), 403, 'System Auditor role required.');
    }
}
