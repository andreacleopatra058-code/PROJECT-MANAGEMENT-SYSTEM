<?php

namespace App\Services;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\ProjectStatus;
use App\Enums\RtmStatus;
use App\Models\Project;
use App\Models\ProjectApproval;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class ProjectWorkflowService
{
    public function __construct(private readonly AuditService $audit) {}

    public function initialGate(Project $project): array
    {
        $required = ['concept_note', 'ega_letter'];
        $present = $project->documents()->whereIn('type', $required)->whereNull('superseded_at')->pluck('type')->unique()->all();
        $missing = array_values(array_diff($required, $present));

        return ['passed' => $missing === [], 'missing_documents' => $missing];
    }

    public function submit(Project $project, User $actor): Project
    {
        $this->requireState($project, ProjectPhase::Registration, ProjectStatus::Draft);
        $missingFields = collect([
            'annual_plan_reference' => $project->annual_plan_reference,
            'name' => $project->name,
            'project_type' => $project->project_type,
            'description' => $project->description,
            'category' => $project->category,
            'activity_name' => $project->activity_name,
            'budget' => $project->budget,
            'pca_id' => $project->pca_id,
        ])->filter(fn ($value) => $value === null || $value === '')->keys()->values()->all();
        if ($missingFields !== []) {
            throw ValidationException::withMessages(['registration' => ['Complete the following fields before submission: '.implode(', ', $missingFields).'.']]);
        }
        $gate = $this->initialGate($project);
        if (! $gate['passed']) {
            throw ValidationException::withMessages(['documents' => ['Missing: '.implode(', ', $gate['missing_documents'])]]);
        }
        if (! $project->planner_id) {
            throw ValidationException::withMessages(['planner_id' => ['A Project Planner must be assigned.']]);
        }
        $old = $project->toArray();
        $project->update(['phase' => ProjectPhase::Planning, 'status' => ProjectStatus::NotStarted, 'submitted_at' => now(), 'updated_by' => $actor->user_id]);
        $this->audit->record($actor, 'submit_registration', $project, $project, $old, $project->fresh()->toArray());

        return $project->fresh();
    }

    public function executionGate(Project $project): array
    {
        $planApproved = $project->implementation_plan_status === ImplementationPlanStatus::Approved
            && $project->approvals()->where('type', 'implementation_plan')->where('decision', 'approved')->whereNull('invalidated_at')->exists();
        $rtmApproved = $project->rtm_status === RtmStatus::Approved
            && app(ProjectRtmService::class)->allActivitiesHaveApprovedRtm($project);
        $requirements = $project->requirements()->with('activity')->get();
        $rtmStructured = $requirements->isNotEmpty() && $requirements->every(fn ($requirement) => $requirement->review_status === 'approved'
            && $requirement->activity
            && $requirement->activity->project_id === $project->project_id
            && $requirement->planned_start_date
            && $requirement->planned_end_date
            && $requirement->planned_start_date->gte($requirement->activity->planned_start_date)
            && $requirement->planned_end_date->lte($requirement->activity->planned_end_date)
        );
        $recommendation = $project->recommendations()->where('pca_id', $project->pca_id)->where('decision', 'approved')->exists();
        $keyDeliverables = $project->activities()->where('is_key_deliverable', true)->exists()
            && ! $project->activities()->where('is_key_deliverable', true)
                ->whereDoesntHave('documents', fn ($query) => $query
                    ->where('type', 'plan_deliverable')
                    ->whereNull('superseded_at'))
                ->exists();
        $returnedResolved = ! $project->documents()->where('review_status', 'returned')->whereNull('superseded_at')->exists();
        $noPendingStructuralTransactions = ! $project->transactions()->where('status', 'pending')->exists();

        return compact('planApproved', 'rtmApproved', 'rtmStructured', 'recommendation', 'keyDeliverables', 'returnedResolved', 'noPendingStructuralTransactions')
            + ['passed' => $planApproved && $rtmApproved && $rtmStructured && $recommendation && $keyDeliverables && $returnedResolved && $noPendingStructuralTransactions];
    }

    public function transitionToExecution(Project $project, User $actor): Project
    {
        $this->requireState($project, ProjectPhase::Planning, [ProjectStatus::NotStarted, ProjectStatus::Planning]);
        $gate = $this->executionGate($project);
        if (! $gate['passed']) {
            throw ValidationException::withMessages(['gate' => [$gate]]);
        }
        $old = $project->toArray();
        $project->update(['phase' => ProjectPhase::Execution, 'status' => ProjectStatus::Ongoing, 'updated_by' => $actor->user_id]);
        $this->audit->record($actor, 'transition_execution', $project, $project, $old, $project->fresh()->toArray());

        return $project->fresh();
    }

    public function closureGate(Project $project): array
    {
        $activitiesCompleted = $project->activities()->exists() && ! $project->activities()->where('status', '!=', 'completed')->exists();
        $rtmClear = $project->requirements()->exists() && ! $project->requirements()->whereIn('status', ['not_started', 'ongoing'])->exists();
        $uatFinalized = $project->requirements()->exists() && ! $project->requirements()->whereDoesntHave('tests', fn ($q) => $q->where('type', 'UAT')->where('result', 'pass')->whereNotNull('finalized_at'))->exists();
        $documentsReviewed = $project->documents()->where('type', 'like', 'closure_%')->exists() && ! $project->documents()->where('type', 'like', 'closure_%')->where('review_status', '!=', 'approved')->exists();
        $noPendingStructuralTransactions = ! $project->transactions()->where('status', 'pending')->exists();

        return compact('activitiesCompleted', 'rtmClear', 'uatFinalized', 'documentsReviewed', 'noPendingStructuralTransactions')
            + ['passed' => $activitiesCompleted && $rtmClear && $uatFinalized && $documentsReviewed && $noPendingStructuralTransactions];
    }

    public function close(Project $project, User $actor): Project
    {
        $this->requireState($project, ProjectPhase::Execution, [ProjectStatus::Ongoing, ProjectStatus::ReadyForClosure]);
        $gate = $this->closureGate($project);
        if (! $gate['passed']) {
            throw ValidationException::withMessages(['gate' => [$gate]]);
        }
        $old = $project->toArray();
        $project->update(['phase' => ProjectPhase::Archived, 'status' => ProjectStatus::Closed, 'overall_progress' => 100, 'closed_at' => now(), 'archived_at' => now(), 'updated_by' => $actor->user_id]);
        $this->audit->record($actor, 'close_and_archive', $project, $project, $old, $project->fresh()->toArray());

        return $project->fresh();
    }

    public function invalidatePlanApproval(Project $project, User $actor, string $reason): void
    {
        ProjectApproval::query()->where('project_id', $project->project_id)->where('type', 'implementation_plan')->where('decision', 'approved')->whereNull('invalidated_at')
            ->update(['invalidated_at' => now(), 'invalidated_by' => $actor->user_id, 'invalidation_reason' => $reason, 'updated_at' => now()]);

        if ($project->implementation_plan_status === ImplementationPlanStatus::Approved) {
            $project->update([
                'implementation_plan_status' => ImplementationPlanStatus::Draft,
                'plan_submitted_at' => null,
                'plan_submitted_by' => null,
                'updated_by' => $actor->user_id,
            ]);
        }
    }

    private function requireState(Project $project, ProjectPhase $phase, ProjectStatus|array $statuses): void
    {
        $statuses = is_array($statuses) ? $statuses : [$statuses];
        if ($project->phase !== $phase || ! in_array($project->status, $statuses, true)) {
            throw ValidationException::withMessages(['status' => ['Invalid fixed workflow transition from '.$project->phase->value.'/'.$project->status->value.'.']]);
        }
    }
}
