<?php

namespace App\Http\Controllers\Api;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\RtmStatus;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectRecommendation;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectRtmService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProjectRecommendationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly AuditService $audit) {}

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'recommend', ['PCA']);
        abort_unless($project->phase === ProjectPhase::Planning, 422, 'Recommendations are only valid in planning.');
        abort_unless($project->implementation_plan_status === ImplementationPlanStatus::Approved, 422, 'The Implementation Plan must be approved before recommendation.');
        abort_unless($project->rtm_status === RtmStatus::Approved && app(ProjectRtmService::class)->allActivitiesHaveApprovedRtm($project), 422, 'Every activity RTM must be approved before recommendation.');
        $data = $request->validate(['category' => ['required', Rule::in(['SDMM', 'IDMM', 'DICT'])], 'remarks' => ['required', 'string']]);
        $recommendation = ProjectRecommendation::query()->create($data + ['project_id' => $project->project_id, 'pca_id' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'recommend', $recommendation, $project, null, $recommendation->toArray());

        return $this->success($recommendation, 'Recommendation recorded', 201);
    }

    public function approve(Request $request, Project $project): JsonResponse
    {
        return $this->decide($request, $project, 'approved');
    }

    public function reject(Request $request, Project $project): JsonResponse
    {
        return $this->decide($request, $project, 'rejected');
    }

    private function decide(Request $request, Project $project, string $decision): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, $decision, ['PCA']);
        abort_unless($project->implementation_plan_status === ImplementationPlanStatus::Approved, 422, 'The Implementation Plan must be approved before recommendation.');
        abort_unless($project->phase === ProjectPhase::Planning && $project->rtm_status === RtmStatus::Approved && app(ProjectRtmService::class)->allActivitiesHaveApprovedRtm($project), 422, 'Every activity RTM must be approved before recommendation.');
        $recommendation = $project->recommendations()->where('pca_id', $request->user()->user_id)->latest()->firstOrFail();
        $recommendation->update(['decision' => $decision, 'decided_at' => now()]);
        $this->audit->record($request->user(), $decision.'_recommendation', $recommendation, $project, null, $recommendation->fresh()->toArray());

        return $this->success(['recommendation' => $recommendation->fresh(), 'project' => $project->fresh()], 'Recommendation '.$decision);
    }
}
