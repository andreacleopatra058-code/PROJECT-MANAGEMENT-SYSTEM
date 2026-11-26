<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectWorkflowService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectTransitionController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectWorkflowService $workflow) {}

    public function validateExecutionGate(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);

        return $this->success($this->workflow->executionGate($project), 'Execution gate evaluated');
    }

    public function transitionToExecution(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'transition', ['PCA']);

        return $this->success($this->workflow->transitionToExecution($project, $request->user()), 'Project transitioned to execution');
    }
}
