<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectWorkflowService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectClosureController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectWorkflowService $workflow) {}

    public function validateGate(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);

        return $this->success($this->workflow->closureGate($project), 'Closure gate evaluated');
    }

    public function validateActivities(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);
        $gate = $this->workflow->closureGate($project);

        return $this->success(['passed' => $gate['activitiesCompleted']], 'Closure activity gate evaluated');
    }

    public function validateRtm(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);
        $gate = $this->workflow->closureGate($project);

        return $this->success(['passed' => $gate['rtmClear']], 'Closure RTM gate evaluated');
    }

    public function validateUat(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);
        $gate = $this->workflow->closureGate($project);

        return $this->success(['passed' => $gate['uatFinalized']], 'Closure UAT gate evaluated');
    }

    public function validateDocuments(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);
        $gate = $this->workflow->closureGate($project);

        return $this->success(['passed' => $gate['documentsReviewed']], 'Closure document gate evaluated');
    }

    public function close(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'close', ['PR']);

        return $this->success($this->workflow->close($project, $request->user()), 'Project closed and archived');
    }

    private function authorizeView(Request $request, Project $project): void
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
    }
}
