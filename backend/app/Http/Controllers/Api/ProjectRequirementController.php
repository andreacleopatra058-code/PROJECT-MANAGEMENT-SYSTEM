<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectPhase;
use App\Enums\RtmStatus;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Rules\RemarkWordLimit;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectProgressService;
use App\Services\ProjectRtmService;
use App\Services\ProjectTransactionService;
use App\Services\RequirementStructureService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProjectRequirementController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectProgressService $progress, private readonly ProjectTransactionService $transactions, private readonly RequirementStructureService $structure, private readonly ProjectRtmService $rtm, private readonly AuditService $audit) {}

    public function store(Request $request, Project $project): JsonResponse
    {
        $data = $request->validate([
            'plan_activity_id' => ['required', 'integer', 'exists:plan_activities,plan_activity_id'],
            'reference' => ['sometimes', 'nullable', 'string', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string'],
            'planned_start_date' => ['sometimes', 'nullable', 'date'],
            'planned_end_date' => ['sometimes', 'nullable', 'date', 'after_or_equal:planned_start_date'],
            'actual_start_date' => ['prohibited'],
            'actual_end_date' => ['prohibited'],
            'remarks' => ['sometimes', 'nullable', 'string', new RemarkWordLimit],
        ]);
        $data = $this->structure->validate($project, $data);
        $activityRtm = $this->authorizeStructureChange($request, $project, (int) $data['plan_activity_id']);
        $data += ['project_id' => $project->project_id, 'status' => 'not_started', 'review_status' => 'pending'];
        if ($activityRtm->status === RtmStatus::Approved) {
            $remarks = $this->requiredRemarks($request);
            $transaction = $this->transactions->propose($project, $request->user(), 'rtm', 'rtm_requirement_created', 'requirement', null, 'create', null, $data, $remarks);

            return $this->success($transaction, 'Requirement creation is pending review', 202);
        }
        $requirement = ProjectRequirement::query()->create($data);
        $this->rtm->markActivityDraft($activityRtm, $request->user());
        if (filled($data['remarks'] ?? null)) {
            $this->structure->recordRemark($requirement, $data['remarks'], $request->user());
        }
        $this->audit->record($request->user(), 'create_requirement', $requirement, $project, null, $requirement->toArray());

        return $this->success($requirement, 'Requirement added with Pending review status', 201);
    }

    public function update(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        abort_unless($requirement->project_id === $project->project_id, 404);
        $data = $request->validate([
            'plan_activity_id' => ['sometimes', 'required', 'integer', 'exists:plan_activities,plan_activity_id'],
            'reference' => ['sometimes', 'nullable', 'string', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string'],
            'planned_start_date' => ['sometimes', 'nullable', 'date'],
            'planned_end_date' => ['sometimes', 'nullable', 'date'],
            'actual_start_date' => ['prohibited'],
            'actual_end_date' => ['prohibited'],
            'remarks' => ['sometimes', 'nullable', 'string', new RemarkWordLimit],
        ]);
        $data = $this->structure->validate($project, $data, $requirement);
        $sourceRtm = $this->authorizeStructureChange($request, $project, (int) $requirement->plan_activity_id);
        $targetRtm = isset($data['plan_activity_id'])
            ? $this->authorizeStructureChange($request, $project, (int) $data['plan_activity_id'])
            : $sourceRtm;

        if ($sourceRtm->status === RtmStatus::Approved || $targetRtm->status === RtmStatus::Approved) {
            $this->requireNotCompleted($requirement);
            $remarks = $this->requiredRemarks($request);
            $transaction = $this->transactions->propose($project, $request->user(), 'rtm', 'rtm_requirement_updated', 'requirement', $requirement->project_requirement_id, 'update', $requirement->toArray(), $data, $remarks);

            return $this->success($transaction, 'Requirement update is pending review', 202);
        }
        $old = $requirement->toArray();
        $requirement->update($data + [
            'review_status' => 'pending',
            'review_remarks' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ]);
        $this->rtm->markActivityDraft($sourceRtm, $request->user());
        if ($targetRtm->isNot($sourceRtm)) {
            $this->rtm->markActivityDraft($targetRtm, $request->user());
        }
        if (filled($data['remarks'] ?? null)) {
            $this->structure->recordRemark($requirement, $data['remarks'], $request->user());
        }
        $this->audit->record($request->user(), 'update_requirement', $requirement, $project, $old, $requirement->fresh()->toArray());

        return $this->success($requirement->fresh(), 'Requirement updated');
    }

    public function destroy(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        abort_unless($requirement->project_id === $project->project_id, 404);
        $activityRtm = $this->authorizeStructureChange($request, $project, (int) $requirement->plan_activity_id);
        if ($activityRtm->status === RtmStatus::Approved) {
            $this->requireNotCompleted($requirement);
        }
        if ($requirement->tests()->exists()) {
            throw ValidationException::withMessages(['requirement' => ['A requirement with FAT, SAT, or UAT records cannot be deleted.']]);
        }

        if ($activityRtm->status === RtmStatus::Approved) {
            $remarks = $this->requiredRemarks($request);
            $transaction = $this->transactions->propose($project, $request->user(), 'rtm', 'rtm_requirement_deleted', 'requirement', $requirement->project_requirement_id, 'delete', $requirement->toArray(), null, $remarks);

            return $this->success($transaction, 'Requirement deletion is pending review', 202);
        }
        $old = $requirement->toArray();
        $this->audit->record($request->user(), 'delete_requirement', $requirement, $project, $old, null);
        $requirement->delete();
        $this->rtm->markActivityDraft($activityRtm, $request->user());
        $this->progress->recalculate($project);

        return $this->success(null, 'Requirement deleted');
    }

    public function review(Request $request, Project $project, ProjectRequirement $requirement): JsonResponse
    {
        return DB::transaction(function () use ($request, $project, $requirement) {
            $project = Project::query()->lockForUpdate()->findOrFail($project->project_id);
            $this->authorization->authorize($request->user(), $project, 'review', ['PR']);
            abort_unless($project->phase === ProjectPhase::Planning, 422, 'Requirement review is only available during Planning.');
            abort_unless($requirement->project_id === $project->project_id, 404);
            $activityRtm = $this->rtm->forActivity($project, (int) $requirement->plan_activity_id);
            abort_unless($activityRtm->status === RtmStatus::UnderReview, 422, 'Requirements may only be reviewed while their activity RTM is under review.');
            $data = $request->validate(['decision' => ['required', Rule::in(['approved', 'rejected'])], 'remarks' => ['required', 'string']]);
            $old = $requirement->toArray();
            $requirement->update([
                'review_status' => $data['decision'],
                'review_remarks' => $data['remarks'],
                'reviewed_by' => $request->user()->user_id,
                'reviewed_at' => now(),
            ]);
            $requirement = $requirement->fresh();
            $this->structure->recordRemark($requirement, $data['remarks'], $request->user());
            $this->audit->record($request->user(), 'review_requirement', $requirement, $project, $old, $requirement->toArray(), $data['remarks']);

            return $this->success($this->rtm->requirementRow($project, $requirement), 'Requirement reviewed');
        });
    }

    private function authorizeStructureChange(Request $request, Project $project, int $activityId): \App\Models\ActivityRtm
    {
        $this->authorization->authorize($request->user(), $project, 'execute', ['PP']);
        $activityRtm = $this->rtm->forActivity($project, $activityId);
        if ($activityRtm->status === RtmStatus::UnderReview) {
            throw ValidationException::withMessages(['rtm' => ['This activity RTM cannot change while it is under review.']]);
        }

        $preparation = $project->phase === ProjectPhase::Planning;
        $approvedChangeControl = $project->phase === ProjectPhase::Execution
            && $activityRtm->status === RtmStatus::Approved;

        abort_unless(
            $preparation || $approvedChangeControl,
            422,
            'RTM requirements may be prepared during Planning. During Execution, only approved-RTM change requests are allowed.',
        );

        return $activityRtm;
    }

    private function requireNotCompleted(ProjectRequirement $requirement): void
    {
        if ($requirement->status === 'completed') {
            throw ValidationException::withMessages(['requirement' => ['Completed requirements cannot receive structural changes.']]);
        }
    }

    private function requiredRemarks(Request $request): string
    {
        return $request->validate(['remarks' => ['required', 'string', new RemarkWordLimit]])['remarks'];
    }
}
