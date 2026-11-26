<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectPhase;
use App\Enums\RtmStatus;
use App\Http\Controllers\Controller;
use App\Models\ActivityRtmCycle;
use App\Models\Project;
use App\Models\ProjectApproval;
use App\Models\PlanActivity;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectRtmService;
use App\Services\RequirementStructureService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProjectRtmController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectRtmService $rtm, private readonly RequirementStructureService $structure, private readonly AuditService $audit) {}

    public function index(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        $filters = $request->validate([
            'requirement_status' => ['sometimes', Rule::in(['not_started', 'ongoing', 'completed'])],
            'review_status' => ['sometimes', Rule::in(['pending', 'approved', 'rejected'])],
            'reference' => ['sometimes', 'string', 'max:100'],
            'plan_activity_id' => ['sometimes', 'integer', 'exists:plan_activities,plan_activity_id'],
            'planned_start_from' => ['sometimes', 'date'],
            'planned_end_to' => ['sometimes', 'date'],
            'actual_start_from' => ['sometimes', 'date'],
            'actual_end_to' => ['sometimes', 'date'],
            'test_type' => ['sometimes', Rule::in(['FAT', 'SAT', 'UAT'])],
            'test_result' => ['sometimes', Rule::in(['pass', 'fail'])],
        ]);

        return $this->success($this->rtm->matrix($project, $filters), 'Requirements Traceability Matrix retrieved');
    }

    public function submit(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'execute', ['PP']);
        $data = $request->validate(['remarks' => ['required', 'string'], 'plan_activity_id' => ['sometimes', 'required', 'integer']]);

        $project = DB::transaction(function () use ($request, $project, $data) {
            $project = Project::query()->lockForUpdate()->findOrFail($project->project_id);
            abort_unless($project->phase === ProjectPhase::Planning, 422, 'RTM submission is only available during Planning.');
            abort_unless($project->reviewer_id, 422, 'A Project Reviewer must be assigned before RTM submission.');
            $activityId = $data['plan_activity_id'] ?? null;
            if (! $activityId) {
                if (! $project->activities()->exists()) {
                    throw ValidationException::withMessages(['requirements' => ['At least one requirement is required before submitting the RTM.']]);
                }
                $returned = $project->activityRtms()->where('status', RtmStatus::Returned->value)->pluck('plan_activity_id');
                $candidates = $returned->isNotEmpty()
                    ? $returned
                    : $project->activities()->whereHas('requirements')->whereDoesntHave('rtm', fn ($query) => $query->where('status', RtmStatus::Approved->value))->pluck('plan_activity_id');
                if ($candidates->count() === 0 && $project->activities()->count() === 1) {
                    $activityId = $project->activities()->value('plan_activity_id');
                } elseif ($candidates->count() === 1) {
                    $activityId = $candidates->first();
                } else {
                    throw ValidationException::withMessages(['plan_activity_id' => ['Select one activity to submit for RTM review.']]);
                }
            }
            $activityId = (int) $activityId;
            abort_unless($project->activities()->whereKey($activityId)->exists(), 422, 'The activity must belong to this project.');
            $activityRtm = $this->rtm->forActivity($project, $activityId);
            abort_unless(in_array($activityRtm->status, [RtmStatus::Draft, RtmStatus::Returned], true), 422, 'Only a draft or returned activity RTM may be submitted.');
            $requirements = $project->requirements()->where('plan_activity_id', $activityId)->get();
            if ($requirements->isEmpty()) {
                throw ValidationException::withMessages(['requirements' => ['At least one requirement is required before submitting the RTM.']]);
            }
            if ($requirements->contains(fn ($requirement) => trim((string) $requirement->reference) === ''
                || trim((string) $requirement->description) === ''
                || ! $requirement->planned_start_date
                || ! $requirement->planned_end_date)) {
                throw ValidationException::withMessages(['requirements' => ['Every requirement must have a reference, description, planned start date, and planned end date.']]);
            }
            $requirements->each(fn ($requirement) => $this->structure->validate($project, [], $requirement));

            if ($activityRtm->status === RtmStatus::Returned) {
                $project->requirements()->where('plan_activity_id', $activityId)->where('review_status', 'rejected')->update([
                    'review_status' => 'pending',
                    'review_remarks' => null,
                    'reviewed_by' => null,
                    'reviewed_at' => null,
                    'updated_at' => now(),
                ]);
            }

            $old = $project->toArray();
            $cycle = $activityRtm->current_cycle + 1;
            $activityRtm->update([
                'status' => RtmStatus::UnderReview,
                'current_cycle' => $cycle,
                'submitted_at' => now(),
                'submitted_by' => $request->user()->user_id,
                'reviewed_at' => null,
                'reviewed_by' => null,
                'decision_remarks' => null,
            ]);
            ActivityRtmCycle::query()->create([
                'activity_rtm_id' => $activityRtm->activity_rtm_id,
                'cycle_number' => $cycle,
                'submitted_at' => now(),
                'submitted_by' => $request->user()->user_id,
                'submission_remarks' => $data['remarks'],
            ]);
            $project->update([
                'rtm_submitted_at' => now(),
                'rtm_submitted_by' => $request->user()->user_id,
                'updated_by' => $request->user()->user_id,
            ]);
            $project = $this->rtm->syncProjectStatus($project, $request->user());
            $this->audit->record($request->user(), 'submit_rtm', $project, $project, $old, $project->fresh()->toArray(), $data['remarks']);

            return $project->fresh();
        });

        return $this->success($this->rtm->matrix($project), 'RTM submitted for review');
    }

    public function submitActivity(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        abort_unless($activity->project_id === $project->project_id, 404);
        $request->merge(['plan_activity_id' => $activity->plan_activity_id]);

        return $this->submit($request, $project);
    }

    public function approve(Request $request, Project $project): JsonResponse
    {
        return $this->review($request, $project, 'approved');
    }

    public function returnForRevision(Request $request, Project $project): JsonResponse
    {
        return $this->review($request, $project, 'returned');
    }

    public function approveActivity(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        abort_unless($activity->project_id === $project->project_id, 404);
        $request->merge(['plan_activity_id' => $activity->plan_activity_id]);

        return $this->approve($request, $project);
    }

    public function returnActivity(Request $request, Project $project, PlanActivity $activity): JsonResponse
    {
        abort_unless($activity->project_id === $project->project_id, 404);
        $request->merge(['plan_activity_id' => $activity->plan_activity_id]);

        return $this->returnForRevision($request, $project);
    }

    private function review(Request $request, Project $project, string $decision): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'review', ['PR']);
        $data = $request->validate([
            'remarks' => ['required', 'string'],
            'plan_activity_id' => ['sometimes', 'required', 'integer'],
        ]);

        $project = DB::transaction(function () use ($request, $project, $decision, $data) {
            $project = Project::query()->lockForUpdate()->findOrFail($project->project_id);
            abort_unless($project->phase === ProjectPhase::Planning, 422, 'RTM review is only available during Planning.');
            if (isset($data['plan_activity_id'])) {
                $activityRtm = $this->rtm->forActivity($project, (int) $data['plan_activity_id']);
            } else {
                $active = $project->activityRtms()->where('status', RtmStatus::UnderReview->value)->get();
                if ($active->count() !== 1) {
                    throw ValidationException::withMessages(['plan_activity_id' => ['Select the activity RTM to review.']]);
                }
                $activityRtm = $active->first();
            }
            abort_unless($activityRtm->status === RtmStatus::UnderReview, 422, 'Only an activity RTM under review may be approved or returned.');

            if ($decision === 'approved') {
                $unapproved = $project->requirements()->where('plan_activity_id', $activityRtm->plan_activity_id)->where('review_status', '!=', 'approved')->count();
                if ($unapproved > 0) {
                    throw ValidationException::withMessages([
                        'requirements' => ["Every requirement must be individually reviewed and approved. {$unapproved} requirement(s) remain pending or rejected."],
                    ]);
                }
            }

            $approval = ProjectApproval::query()->create([
                'project_id' => $project->project_id,
                'type' => 'rtm',
                'decision' => $decision,
                'remarks' => $data['remarks'],
                'actor_id' => $request->user()->user_id,
            ]);
            $activityRtm->update([
                'status' => $decision === 'approved' ? RtmStatus::Approved : RtmStatus::Returned,
                'reviewed_at' => now(),
                'reviewed_by' => $request->user()->user_id,
                'decision_remarks' => $data['remarks'],
            ]);
            $activityRtm->cycles()->where('cycle_number', $activityRtm->current_cycle)->update([
                'decision' => $decision,
                'reviewed_at' => now(),
                'reviewed_by' => $request->user()->user_id,
                'review_remarks' => $data['remarks'],
                'updated_at' => now(),
            ]);
            $project = $this->rtm->syncProjectStatus($project, $request->user());
            $this->audit->record($request->user(), $decision.'_activity_rtm', $activityRtm, $project, null, $activityRtm->fresh()->toArray(), $data['remarks']);

            return $project->fresh();
        });

        return $this->success($this->rtm->matrix($project), $decision === 'approved' ? 'Activity RTM approved' : 'Activity RTM returned for revision');
    }
}
