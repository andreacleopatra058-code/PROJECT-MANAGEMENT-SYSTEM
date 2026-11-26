<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Project;
use App\Models\PlanActivity;
use App\Services\ProjectAuthorizationService;
use App\Services\ReportExportService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ReportController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ReportExportService $exports) {}

    public function progress(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);

        return $this->success(['project' => $project, 'activities' => $project->activities()->get(), 'requirements' => $project->requirements()->with('tests')->get()], 'Project progress report retrieved');
    }

    public function generatePlan(Request $request, Project $project): JsonResponse
    {
        $this->authorizeView($request, $project);

        return $this->success([
            'excel_url' => url("/api/projects/{$project->project_id}/implementation-plan/download/excel"),
            'pdf_url' => url("/api/projects/{$project->project_id}/implementation-plan/download/pdf"),
            'generated_at' => now(),
        ], 'Implementation Plan outputs are ready for download');
    }

    public function implementationExcel(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->implementationPlanExcel($project);
    }

    public function implementationPdf(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->projectPdf($project, 'implementation_plan');
    }

    public function rtmPdf(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->projectPdf($project, 'rtm');
    }

    public function activityRtmExcel(Request $request, Project $project, PlanActivity $activity): Response
    {
        $this->authorizeView($request, $project);
        abort_unless($activity->project_id === $project->project_id, 404);

        return $this->exports->activityRtmExcel($project, $activity);
    }

    public function activityRtmPdf(Request $request, Project $project, PlanActivity $activity): Response
    {
        $this->authorizeView($request, $project);
        abort_unless($activity->project_id === $project->project_id, 404);

        return $this->exports->activityRtmPdf($project, $activity);
    }

    public function closurePdf(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->projectPdf($project, 'closure');
    }

    public function progressReportPdf(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->progressReportPdf($project);
    }

    public function progressReportExcel(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->progressReportExcel($project);
    }

    public function progressReportDocx(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->progressReportDocx($project);
    }

    public function finalReportPdf(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->finalReportPdf($project);
    }

    public function finalReportExcel(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->finalReportExcel($project);
    }

    public function finalReportDocx(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        return $this->exports->finalReportDocx($project);
    }

    public function aggregate(Request $request): JsonResponse
    {
        $query = $this->authorization->scopeFor($request->user());

        return $this->success(['total' => (clone $query)->count(), 'by_phase' => (clone $query)->selectRaw('phase, count(*) as total')->groupBy('phase')->pluck('total', 'phase'), 'by_status' => (clone $query)->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'), 'average_progress' => (float) (clone $query)->avg('overall_progress')], 'Aggregate project report retrieved');
    }

    public function auditCsv(Request $request): Response
    {
        abort_unless($this->authorization->hasRole($request->user(), 'SA') || $this->authorization->hasRole($request->user(), 'AUD'), 403);

        return $this->exports->csv(AuditLog::query()->latest()->get(), ['Actor' => 'actor_id', 'Action' => 'action', 'Object' => 'object_type', 'Object ID' => 'object_id', 'Project' => 'project_id', 'Reason' => 'reason', 'Time' => 'created_at'], 'audit-logs.csv');
    }

    private function authorizeView(Request $request, Project $project): void
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
    }
}
