<?php

namespace App\Services;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\RtmStatus;
use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\ProjectTransaction;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Support\Collection;

class NotificationService
{
    public function forUser(User $user): Collection
    {
        return collect()
            ->merge($this->planningNotifications($user))
            ->merge($this->reviewNotifications($user))
            ->merge($this->recommendationNotifications($user))
            ->merge($this->rtmReviewNotifications($user))
            ->merge($this->rtmRevisionNotifications($user))
            ->merge($this->transactionReviewNotifications($user))
            ->merge($this->transactionRevisionNotifications($user))
            ->merge($this->deadlineNotifications($user))
            ->sortByDesc('created_at')
            ->values();
    }

    private function planningNotifications(User $user): Collection
    {
        return Project::query()
            ->where('planner_id', $user->user_id)
            ->where('phase', ProjectPhase::Planning->value)
            ->whereIn('implementation_plan_status', [ImplementationPlanStatus::Draft->value, ImplementationPlanStatus::Returned->value])
            ->whereNotIn('status', ['closed'])
            ->get()
            ->map(fn (Project $project) => $this->item(
                "project-plan-{$project->project_id}",
                'implementation_plan_pending',
                'Implementation plan pending',
                "{$project->name} requires implementation planning.",
                $project,
                "/api/projects/{$project->project_id}/implementation-plan",
                'Open implementation plan',
                $project->submitted_at ?? $project->updated_at,
            ));
    }

    private function reviewNotifications(User $user): Collection
    {
        if (! app(ProjectAuthorizationService::class)->hasRole($user, 'PR')) {
            return collect();
        }

        return Project::query()
            ->where('phase', ProjectPhase::Planning->value)
            ->where('implementation_plan_status', ImplementationPlanStatus::UnderReview->value)
            ->whereHas('activities')
            ->whereDoesntHave('approvals', fn ($query) => $query->where('type', 'implementation_plan')->where('decision', 'approved')->whereNull('invalidated_at'))
            ->get()
            ->map(fn (Project $project) => $this->item(
                "plan-review-{$project->project_id}",
                'plan_review_pending',
                'Implementation plan requires review',
                "{$project->name} is waiting for implementation-plan review.",
                $project,
                "/api/projects/{$project->project_id}/implementation-plan",
                'Review implementation plan',
                $project->updated_at,
            ));
    }

    private function recommendationNotifications(User $user): Collection
    {
        $categories = app(PcaCategoryService::class)->categoriesFor($user);

        return Project::query()
            ->where('pca_id', $user->user_id)
            ->whereIn('category', $categories)
            ->where('phase', ProjectPhase::Planning->value)
            ->where('implementation_plan_status', ImplementationPlanStatus::Approved->value)
            ->whereHas('approvals', fn ($query) => $query->where('type', 'implementation_plan')->where('decision', 'approved')->whereNull('invalidated_at'))
            ->whereDoesntHave('recommendations', fn ($query) => $query->where('pca_id', $user->user_id)->where('decision', 'approved'))
            ->where('rtm_status', RtmStatus::Approved->value)
            ->get()
            ->filter(fn (Project $project) => app(ProjectRtmService::class)->allActivitiesHaveApprovedRtm($project))
            ->map(fn (Project $project) => $this->item(
                "project-recommendation-{$project->project_id}",
                'recommendation_pending',
                'Project recommendation pending',
                "{$project->name} is waiting for your recommendation.",
                $project,
                "/api/projects/{$project->project_id}",
                'Open project',
                $project->updated_at,
            ));
    }

    private function deadlineNotifications(User $user): Collection
    {
        $days = max(0, (int) (SystemSetting::query()->where('key', 'deadline_alert_days')->value('value') ?? 7));

        return PlanActivity::query()
            ->with('project')
            ->where('status', '!=', 'completed')
            ->whereDate('planned_end_date', '<=', now()->addDays($days))
            ->where(function ($query) use ($user) {
                $query->where('responsible_user_id', $user->user_id)
                    ->orWhereHas('project', fn ($project) => $project->where('planner_id', $user->user_id));
            })
            ->get()
            ->filter(fn (PlanActivity $activity) => $activity->project && ! $activity->project->isArchived())
            ->map(function (PlanActivity $activity) {
                $overdue = $activity->planned_end_date->isPast();

                return $this->item(
                    ($overdue ? 'activity-overdue-' : 'activity-deadline-').$activity->plan_activity_id,
                    $overdue ? 'activity_overdue' : 'activity_deadline',
                    $overdue ? 'Activity overdue' : 'Activity deadline approaching',
                    "{$activity->name} is due on {$activity->planned_end_date->toDateString()}.",
                    $activity->project,
                    "/api/projects/{$activity->project_id}/implementation-plan",
                    'Open activity',
                    $activity->planned_end_date->startOfDay(),
                    ['plan_activity_id' => $activity->plan_activity_id],
                );
            });
    }

    private function rtmReviewNotifications(User $user): Collection
    {
        if (! app(ProjectAuthorizationService::class)->hasRole($user, 'PR')) {
            return collect();
        }

        return Project::query()
            ->where('phase', ProjectPhase::Planning->value)
            ->where('rtm_status', RtmStatus::UnderReview->value)
            ->get()
            ->map(fn (Project $project) => $this->item(
                "rtm-review-{$project->project_id}",
                'rtm_review_pending',
                'RTM requires review',
                "{$project->name} has an RTM waiting for your review.",
                $project,
                "/api/projects/{$project->project_id}/rtm",
                'Review RTM',
                $project->rtm_submitted_at ?? $project->updated_at,
            ));
    }

    private function rtmRevisionNotifications(User $user): Collection
    {
        return Project::query()
            ->where('planner_id', $user->user_id)
            ->where('phase', ProjectPhase::Planning->value)
            ->where('rtm_status', RtmStatus::Returned->value)
            ->get()
            ->map(fn (Project $project) => $this->item(
                "rtm-returned-{$project->project_id}",
                'rtm_returned',
                'RTM returned for revision',
                "{$project->name} has an RTM that requires revision.",
                $project,
                "/api/projects/{$project->project_id}/rtm",
                'Revise RTM',
                $project->updated_at,
            ));
    }

    private function transactionReviewNotifications(User $user): Collection
    {
        if (! app(ProjectAuthorizationService::class)->hasRole($user, 'PR')) {
            return collect();
        }

        return ProjectTransaction::query()
            ->with('project')
            ->where('status', 'pending')
            ->whereHas('project', fn ($query) => $query->whereNull('archived_at'))
            ->get()
            ->map(fn (ProjectTransaction $transaction) => $this->item(
                "transaction-review-{$transaction->project_transaction_id}",
                'structural_transaction_pending',
                'Structural change requires review',
                "{$transaction->project->name} has a proposed {$transaction->subject_type} change.",
                $transaction->project,
                "/api/projects/{$transaction->project_id}/transactions?status=pending",
                'Review transaction',
                $transaction->created_at,
                ['project_transaction_id' => $transaction->project_transaction_id],
            ));
    }

    private function transactionRevisionNotifications(User $user): Collection
    {
        return ProjectTransaction::query()
            ->with('project')
            ->where('status', 'returned')
            ->where('performed_by', $user->user_id)
            ->whereHas('project', fn ($query) => $query->whereNull('archived_at'))
            ->get()
            ->map(fn (ProjectTransaction $transaction) => $this->item(
                "transaction-returned-{$transaction->project_transaction_id}",
                'structural_transaction_returned',
                'Structural change returned',
                "{$transaction->project->name} has a returned {$transaction->subject_type} change.",
                $transaction->project,
                "/api/projects/{$transaction->project_id}/transactions?status=returned",
                'Review returned transaction',
                $transaction->reviewed_at ?? $transaction->updated_at,
                ['project_transaction_id' => $transaction->project_transaction_id],
            ));
    }

    private function item(string $id, string $type, string $title, string $message, Project $project, string $actionUrl, string $actionLabel, mixed $createdAt, array $data = []): array
    {
        return [
            'id' => $id,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'project_id' => $project->project_id,
            'data' => $data,
            'action_url' => $actionUrl,
            'action_label' => $actionLabel,
            'created_at' => $createdAt?->toISOString(),
        ];
    }
}
