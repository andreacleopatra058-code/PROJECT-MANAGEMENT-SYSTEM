<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectPhase;
use App\Enums\RtmStatus;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectDocument;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectWorkflowService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProjectDocumentController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectWorkflowService $workflow, private readonly AuditService $audit) {}

    public function store(Request $request, Project $project): JsonResponse
    {
        $roles = str_starts_with((string) $request->input('type'), 'closure_') ? ['PP'] : ($project->phase === ProjectPhase::Registration ? ['PR'] : ['PP']);
        $this->authorization->authorize($request->user(), $project, 'upload', $roles);
        $data = $request->validate(
            ['type' => ['required', 'string', 'max:80'], 'file' => ['required', 'file', 'mimes:pdf', 'mimetypes:application/pdf', 'max:10240'], 'plan_activity_id' => [Rule::requiredIf($request->input('type') === 'plan_deliverable'), 'nullable', 'integer', 'exists:plan_activities,plan_activity_id'], 'project_requirement_id' => [Rule::requiredIf($request->input('type') === 'srs'), 'nullable', 'integer', 'exists:project_requirements,project_requirement_id']],
            [
                'plan_activity_id.required' => 'Select the implementation-plan activity for this deliverable document.',
                'project_requirement_id.required' => 'Create the requirement successfully before uploading its SRS document.',
            ],
        );
        if (! ($data['project_requirement_id'] ?? null)) {
            $this->preventPlanChangesDuringReview($project);
        }
        if ($data['project_requirement_id'] ?? null) {
            abort_unless($data['type'] === 'srs', 422, 'Documents attached to requirements must use type srs.');
            $requirement = $project->requirements()->whereKey($data['project_requirement_id'])->first();
            abort_unless($requirement, 422, 'Requirement does not belong to project.');
            abort_unless($project->phase === ProjectPhase::Planning, 422, 'Requirement SRS documents may only be uploaded during Planning.');
            $activityRtm = $requirement->activity?->rtm;
            abort_unless($activityRtm && in_array($activityRtm->status, [RtmStatus::Draft, RtmStatus::Returned], true), 422, 'Requirement documents may only change while the activity RTM is draft or returned.');
            if (($data['plan_activity_id'] ?? null) && (int) $data['plan_activity_id'] !== (int) $requirement->plan_activity_id) {
                abort(422, 'Requirement does not belong to the selected activity.');
            }
            $data['plan_activity_id'] = $requirement->plan_activity_id;
        }
        if ($data['plan_activity_id'] ?? null) {
            abort_unless($project->activities()->whereKey($data['plan_activity_id'])->exists(), 422, 'Activity does not belong to project.');
        }
        $document = DB::transaction(function () use ($data, $request, $project) {
            $latest = $project->documents()->where('type', $data['type'])
                ->where('plan_activity_id', $data['plan_activity_id'] ?? null)
                ->where('project_requirement_id', $data['project_requirement_id'] ?? null)
                ->latest('version')->first();
            $latest?->update(['review_status' => 'superseded', 'superseded_at' => now()]);
            $path = $data['file']->store("projects/{$project->project_id}", 'local');

            return ProjectDocument::query()->create(['project_id' => $project->project_id, 'plan_activity_id' => $data['plan_activity_id'] ?? null, 'project_requirement_id' => $data['project_requirement_id'] ?? null, 'type' => $data['type'], 'name' => $data['file']->getClientOriginalName(), 'path' => $path, 'version' => ($latest?->version ?? 0) + 1, 'uploaded_by' => $request->user()->user_id]);
        });
        if ($project->phase === ProjectPhase::Planning && ! $document->project_requirement_id) {
            $this->workflow->invalidatePlanApproval($project, $request->user(), 'Supporting document changed');
        }
        $this->audit->record($request->user(), 'upload_document', $document, $project, null, $document->toArray());

        return $this->success($document, 'Document version uploaded', 201);
    }

    public function review(Request $request, Project $project, ProjectDocument $document): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'review', ['PR']);
        abort_unless($document->project_id === $project->project_id, 404);
        abort_unless(str_starts_with($document->type, 'closure_'), 422, 'This endpoint only reviews closure documents.');

        return $this->reviewDocument($request, $project, $document);
    }

    public function reviewExecution(Request $request, Project $project, ProjectDocument $document): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'review', ['PR']);
        abort_unless($project->phase === ProjectPhase::Execution, 422, 'Execution documents may only be reviewed during Execution.');
        abort_unless($document->project_id === $project->project_id, 404);
        abort_unless($document->plan_activity_id !== null, 422, 'The document is not attached to an implementation activity.');
        abort_if($document->superseded_at !== null || $document->review_status === 'superseded', 422, 'A superseded document cannot be reviewed.');
        $latestId = $project->documents()
            ->where('type', $document->type)
            ->where('plan_activity_id', $document->plan_activity_id)
            ->whereNull('project_requirement_id')
            ->latest('version')
            ->value('project_document_id');
        abort_unless($latestId === $document->project_document_id, 422, 'Only the latest document version may be reviewed.');

        return $this->reviewDocument($request, $project, $document);
    }

    private function reviewDocument(Request $request, Project $project, ProjectDocument $document): JsonResponse
    {
        $data = $request->validate(['decision' => ['required', Rule::in(['approved', 'returned'])], 'remarks' => ['required', 'string']]);
        $old = $document->toArray();
        $document->update(['review_status' => $data['decision'], 'review_remarks' => $data['remarks'], 'reviewed_by' => $request->user()->user_id, 'reviewed_at' => now()]);
        $this->audit->record($request->user(), 'review_document', $document, $project, $old, $document->fresh()->toArray(), $data['remarks']);

        return $this->success($document->fresh(), 'Document reviewed');
    }

    public function index(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);

        return $this->success($project->documents()->latest()->paginate(30), 'Project documents retrieved');
    }

    public function versions(Request $request, Project $project, ProjectDocument $document): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($document->project_id === $project->project_id, 404);
        $versions = ProjectDocument::withTrashed()->where('project_id', $project->project_id)->where('type', $document->type)
            ->where('plan_activity_id', $document->plan_activity_id)
            ->where('project_requirement_id', $document->project_requirement_id)
            ->orderByDesc('version')->get();

        return $this->success($versions, 'Document versions retrieved');
    }

    public function download(Request $request, Project $project, ProjectDocument $document): StreamedResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($document->project_id === $project->project_id && Storage::disk('local')->exists($document->path), 404, 'Document file not found.');

        return Storage::disk('local')->download($document->path, $document->name);
    }

    public function destroy(Request $request, Project $project, ProjectDocument $document): JsonResponse
    {
        $roles = $project->phase === ProjectPhase::Registration ? ['PR'] : ['PP'];
        $this->authorization->authorize($request->user(), $project, 'delete_document', $roles);
        abort_unless($document->project_id === $project->project_id, 404);
        if (! $document->project_requirement_id) {
            $this->preventPlanChangesDuringReview($project);
        }
        if ($document->project_requirement_id) {
            abort_unless($project->phase === ProjectPhase::Planning, 422, 'Requirement documents may only be removed during Planning.');
            $activityRtm = $document->requirement?->activity?->rtm;
            abort_unless($activityRtm && in_array($activityRtm->status, [RtmStatus::Draft, RtmStatus::Returned], true), 422, 'Requirement documents may only change while the activity RTM is draft or returned.');
        }
        $old = $document->toArray();
        $document->deleted_by = $request->user()->user_id;
        $document->save();
        $document->delete();
        if ($project->phase === ProjectPhase::Planning && ! $document->project_requirement_id) {
            $this->workflow->invalidatePlanApproval($project, $request->user(), 'Supporting document removed');
        }
        $this->audit->record($request->user(), 'delete_document', $document, $project, $old, ['deleted_at' => $document->deleted_at]);

        return $this->success(null, 'Document removed; file and version history retained');
    }

    private function preventPlanChangesDuringReview(Project $project): void
    {
        abort_if(
            $project->phase === ProjectPhase::Planning && $project->implementation_plan_status?->value === 'under_review',
            422,
            'Implementation Plan documents cannot change while the plan is under review.',
        );
    }
}
