<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectPhase;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\RequirementTest;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RequirementTestController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly AuditService $audit) {}

    public function store(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        $this->authorizeExecution($request, $project, 'execute', ['PP']);
        abort_unless($requirement->project_id === $project->project_id, 404);
        $data = $request->validate(['type' => ['required', Rule::in(['FAT', 'SAT', 'UAT'])], 'result' => ['required', Rule::in(['pass', 'fail'])], 'remarks' => ['required', 'string'], 'evidence' => ['nullable', 'file', 'mimes:pdf', 'mimetypes:application/pdf', 'max:10240'], 'evidence_path' => ['nullable', 'string', 'max:2048'], 'tested_at' => ['required', 'date', 'before_or_equal:today']]);
        if ($request->hasFile('evidence')) {
            $file = $request->file('evidence');
            $data['evidence_path'] = $file->store("projects/{$project->project_id}/test-evidence", 'local');
            $data['evidence_name'] = $file->getClientOriginalName();
            $data['evidence_mime'] = $file->getMimeType();
        }
        unset($data['evidence']);
        $test = RequirementTest::query()->create($data + ['project_requirement_id' => $requirement->project_requirement_id, 'tested_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'record_'.$data['type'], $test, $project, null, $test->toArray());

        return $this->success($test, $data['type'].' result recorded', 201);
    }

    public function index(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($requirement->project_id === $project->project_id, 404);

        return $this->success($requirement->tests()->latest()->get(), 'Requirement tests retrieved');
    }

    public function downloadEvidence(Request $request, Project $project, ProjectRequirement $requirement, RequirementTest $test): StreamedResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($requirement->project_id === $project->project_id && $test->project_requirement_id === $requirement->project_requirement_id, 404);
        abort_unless($test->evidence_path && Storage::disk('local')->exists($test->evidence_path), 404, 'Evidence file not found.');

        return Storage::disk('local')->download($test->evidence_path, $test->evidence_name ?? basename($test->evidence_path));
    }

    public function finalizeUat(Request $request, Project $project, ProjectRequirement $requirement, RequirementTest $test): JsonResponse
    {
        $this->authorizeExecution($request, $project, 'finalize', ['PR']);
        abort_unless($requirement->project_id === $project->project_id && $test->project_requirement_id === $requirement->project_requirement_id, 404);
        abort_unless($test->type === 'UAT', 422, 'Only UAT records satisfy the closure gate.');
        abort_if($test->finalized_at, 422, 'Finalized UAT cannot be overwritten.');
        $test->update(['finalized_at' => now(), 'finalized_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'finalize_uat', $test, $project, null, $test->fresh()->toArray());

        return $this->success($test->fresh(), 'UAT finalized');
    }

    private function authorizeExecution(Request $request, Project $project, string $action, array $roles): void
    {
        $this->authorization->authorize($request->user(), $project, $action, $roles);
        abort_unless($project->phase === ProjectPhase::Execution, 422, 'This action is only available during Execution.');
    }
}
