<?php

namespace App\Services;

use App\Enums\RtmStatus;
use App\Models\ActivityRtm;
use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\RequirementTest;
use App\Models\User;

class ProjectRtmService
{
    public function forActivity(Project $project, int $activityId): ActivityRtm
    {
        $activity = $project->activities()->whereKey($activityId)->firstOrFail();

        return ActivityRtm::query()->firstOrCreate(
            ['plan_activity_id' => $activity->plan_activity_id],
            ['project_id' => $project->project_id, 'status' => RtmStatus::Draft],
        );
    }

    public function allActivitiesHaveApprovedRtm(Project $project): bool
    {
        return $project->activities()->exists()
            && ! $project->activities()->whereDoesntHave('rtm', fn ($query) => $query->where('project_id', $project->project_id)->where('status', RtmStatus::Approved->value))->exists();
    }

    public function markActivityDraft(ActivityRtm $activityRtm, User $actor): void
    {
        if ($activityRtm->status === RtmStatus::UnderReview) {
            throw \Illuminate\Validation\ValidationException::withMessages(['rtm' => ['This activity RTM cannot change while it is under review.']]);
        }
        if ($activityRtm->status !== RtmStatus::Draft) {
            $activityRtm->update([
                'status' => RtmStatus::Draft,
                'submitted_at' => null,
                'submitted_by' => null,
                'reviewed_at' => null,
                'reviewed_by' => null,
                'decision_remarks' => null,
            ]);
        }
        $this->syncProjectStatus($activityRtm->project, $actor);
    }

    public function syncProjectStatus(Project $project, User $actor): Project
    {
        $status = $this->allActivitiesHaveApprovedRtm($project)
            ? RtmStatus::Approved
            : ($project->activityRtms()->where('status', RtmStatus::Returned->value)->exists()
                ? RtmStatus::Returned
                : ($project->activityRtms()->where('status', RtmStatus::UnderReview->value)->exists() ? RtmStatus::UnderReview : RtmStatus::Draft));
        $activeActivityId = $project->activityRtms()
            ->whereIn('status', [RtmStatus::Returned->value, RtmStatus::UnderReview->value])
            ->orderByRaw("case when status = 'returned' then 0 else 1 end")
            ->value('plan_activity_id');
        $project->update([
            'rtm_status' => $status,
            'rtm_activity_id' => $activeActivityId,
            'updated_by' => $actor->user_id,
        ]);

        return $project->fresh();
    }

    public function matrix(Project $project, array $filters = []): array
    {
        $requirements = $project->requirements()
            ->with([
                'activity:plan_activity_id,name,deliverable,planned_start_date,planned_end_date',
                'documents' => fn ($query) => $query->whereNull('superseded_at')->latest('version'),
                'tests' => fn ($query) => $query->latest('tested_at')->latest('requirement_test_id'),
                'remarkHistory' => fn ($query) => $query->latest(),
            ])
            ->when($filters['requirement_status'] ?? null, fn ($query, $value) => $query->where('status', $value))
            ->when($filters['review_status'] ?? null, fn ($query, $value) => $query->where('review_status', $value))
            ->when($filters['reference'] ?? null, fn ($query, $value) => $query->whereRaw('LOWER(reference) LIKE ?', ['%'.mb_strtolower($value).'%']))
            ->when($filters['plan_activity_id'] ?? null, fn ($query, $value) => $query->where('plan_activity_id', $value))
            ->when($filters['planned_start_from'] ?? null, fn ($query, $value) => $query->whereDate('planned_start_date', '>=', $value))
            ->when($filters['planned_end_to'] ?? null, fn ($query, $value) => $query->whereDate('planned_end_date', '<=', $value))
            ->when($filters['actual_start_from'] ?? null, fn ($query, $value) => $query->whereDate('actual_start_date', '>=', $value))
            ->when($filters['actual_end_to'] ?? null, fn ($query, $value) => $query->whereDate('actual_end_date', '<=', $value))
            ->when(($filters['test_type'] ?? null) || ($filters['test_result'] ?? null), function ($query) use ($filters): void {
                $query->whereHas('tests', function ($tests) use ($filters): void {
                    $tests->when($filters['test_type'] ?? null, fn ($query, $value) => $query->where('type', $value))
                        ->when($filters['test_result'] ?? null, fn ($query, $value) => $query->where('result', $value));
                });
            })
            ->orderBy('plan_activity_id')
            ->orderBy('planned_start_date')
            ->orderBy('reference')
            ->orderBy('project_requirement_id')
            ->get();

        $rows = $requirements->map(fn (ProjectRequirement $requirement) => $this->requirementRow($project, $requirement));
        $total = $rows->count();
        $completed = $rows->where('status', 'completed')->count();
        $fullyTraced = $rows->where('traceability.fully_traced', true)->count();
        $closureReady = $total > 0
            && $rows->whereIn('status', ['not_started', 'ongoing'])->isEmpty()
            && $rows->where('traceability.uat_complete', false)->isEmpty();

        return [
            'project' => [
                'project_id' => $project->project_id,
                'name' => $project->name,
                'project_type' => $project->project_type->value,
                'project_type_label' => $project->project_type->label(),
                'phase' => $project->phase->value,
                'status' => $project->status->value,
            ],
            'rtm' => [
                'status' => $project->rtm_status->value,
                'plan_activity_id' => $project->rtm_activity_id,
                'all_activities_approved' => $this->allActivitiesHaveApprovedRtm($project),
                'submitted_at' => $project->rtm_submitted_at?->toISOString(),
                'submitted_by' => $project->rtm_submitted_by,
                'activities' => $project->activities()->with(['rtm.cycles' => fn ($query) => $query->latest('cycle_number')])->orderBy('plan_activity_id')->get()->map(function (PlanActivity $activity) {
                    $rtm = $activity->rtm;

                    return [
                        'activity_rtm_id' => $rtm?->activity_rtm_id,
                        'plan_activity_id' => $activity->plan_activity_id,
                        'activity_name' => $activity->name,
                        'status' => $rtm?->status->value ?? RtmStatus::Draft->value,
                        'current_cycle' => $rtm?->current_cycle ?? 0,
                        'submitted_at' => $rtm?->submitted_at?->toISOString(),
                        'submitted_by' => $rtm?->submitted_by,
                        'reviewed_at' => $rtm?->reviewed_at?->toISOString(),
                        'reviewed_by' => $rtm?->reviewed_by,
                        'decision_remarks' => $rtm?->decision_remarks,
                        'cycles' => $rtm?->cycles->values() ?? [],
                    ];
                })->values(),
            ],
            'summary' => [
                'total_requirements' => $total,
                'review_pending' => $rows->where('review_status', 'pending')->count(),
                'review_approved' => $rows->where('review_status', 'approved')->count(),
                'review_rejected' => $rows->where('review_status', 'rejected')->count(),
                'all_requirements_reviewed' => $total > 0 && $rows->where('review_status', 'pending')->isEmpty(),
                'all_requirements_approved' => $total > 0 && $rows->where('review_status', 'approved')->count() === $total,
                'not_started' => $rows->where('status', 'not_started')->count(),
                'ongoing' => $rows->where('status', 'ongoing')->count(),
                'completed' => $completed,
                'fat_passed' => $rows->where('traceability.fat_complete', true)->count(),
                'sat_passed' => $rows->where('traceability.sat_complete', true)->count(),
                'uat_passed_and_finalized' => $rows->where('traceability.uat_complete', true)->count(),
                'fully_traced' => $fullyTraced,
                'completion_percentage' => $total === 0 ? 0 : (int) round(($completed / $total) * 100),
                'traceability_percentage' => $total === 0 ? 0 : (int) round(($fullyTraced / $total) * 100),
                'closure_ready' => $closureReady,
            ],
            'requirements' => $rows->values(),
            'pending_changes' => $project->transactions()
                ->with('performer:user_id,name')
                ->where('module', 'rtm')
                ->where('subject_type', 'requirement')
                ->where('status', 'pending')
                ->latest('project_transaction_id')
                ->get(),
        ];
    }

    public function requirementRow(Project $project, ProjectRequirement $requirement): array
    {
        $requirement->loadMissing([
            'activity:plan_activity_id,name,deliverable,planned_start_date,planned_end_date',
            'documents' => fn ($query) => $query->whereNull('superseded_at')->latest('version'),
            'tests' => fn ($query) => $query->latest('tested_at')->latest('requirement_test_id'),
            'remarkHistory' => fn ($query) => $query->latest(),
        ]);

        $latest = $requirement->tests->groupBy('type')->map->first();
        $fat = $latest->get('FAT');
        $sat = $latest->get('SAT');
        $uat = $latest->get('UAT');
        $fatComplete = $fat?->result === 'pass';
        $satComplete = $sat?->result === 'pass';
        $uatComplete = $uat?->result === 'pass' && $uat->finalized_at !== null;

        return [
            'project_requirement_id' => $requirement->project_requirement_id,
            'plan_activity_id' => $requirement->plan_activity_id,
            'reference' => $requirement->reference,
            'description' => $requirement->description,
            'status' => $requirement->status,
            'review_status' => $requirement->review_status,
            'review_remarks' => $requirement->review_remarks,
            'reviewed_by' => $requirement->reviewed_by,
            'reviewed_at' => $requirement->reviewed_at?->toISOString(),
            'planned_start_date' => $requirement->planned_start_date?->toDateString(),
            'planned_end_date' => $requirement->planned_end_date?->toDateString(),
            'actual_start_date' => $requirement->actual_start_date?->toDateString(),
            'actual_end_date' => $requirement->actual_end_date?->toDateString(),
            'remarks' => $requirement->remarks,
            'activity' => $requirement->activity ? [
                'plan_activity_id' => $requirement->activity->plan_activity_id,
                'name' => $requirement->activity->name,
                'deliverable' => $requirement->activity->deliverable,
                'planned_start_date' => $requirement->activity->planned_start_date?->toDateString(),
                'planned_end_date' => $requirement->activity->planned_end_date?->toDateString(),
            ] : null,
            'documents' => $requirement->documents->map(fn ($document) => [
                'project_document_id' => $document->project_document_id,
                'type' => $document->type,
                'name' => $document->name,
                'version' => $document->version,
                'review_status' => $document->review_status,
                'download_url' => "/api/projects/{$project->project_id}/documents/{$document->project_document_id}/download",
            ])->values(),
            'remark_history' => $requirement->remarkHistory->values(),
            'tests' => [
                'fat' => $this->testData($project, $requirement, $fat),
                'sat' => $this->testData($project, $requirement, $sat),
                'uat' => $this->testData($project, $requirement, $uat),
            ],
            'traceability' => [
                'fat_complete' => $fatComplete,
                'sat_complete' => $satComplete,
                'uat_complete' => $uatComplete,
                'fully_traced' => $requirement->status === 'completed' && $fatComplete && $satComplete && $uatComplete,
            ],
            'created_at' => $requirement->created_at?->toISOString(),
            'updated_at' => $requirement->updated_at?->toISOString(),
        ];
    }

    private function testData(Project $project, ProjectRequirement $requirement, ?RequirementTest $test): ?array
    {
        if (! $test) {
            return null;
        }

        return [
            'requirement_test_id' => $test->requirement_test_id,
            'type' => $test->type,
            'result' => $test->result,
            'remarks' => $test->remarks,
            'tested_at' => $test->tested_at?->toDateString(),
            'tested_by' => $test->tested_by,
            'has_evidence' => filled($test->evidence_path),
            'evidence_url' => filled($test->evidence_path)
                ? "/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/tests/{$test->requirement_test_id}/evidence"
                : null,
            'finalized_at' => $test->finalized_at?->toISOString(),
            'finalized_by' => $test->finalized_by,
        ];
    }
}
