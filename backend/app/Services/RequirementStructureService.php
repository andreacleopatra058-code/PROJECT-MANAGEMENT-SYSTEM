<?php

namespace App\Services;

use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\RequirementRemarkHistory;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

class RequirementStructureService
{
    public function validate(Project $project, array $data, ?ProjectRequirement $requirement = null): array
    {
        $activityId = $data['plan_activity_id'] ?? $requirement?->plan_activity_id;
        if (! $activityId) {
            throw ValidationException::withMessages(['plan_activity_id' => ['Every requirement must belong to a plan activity.']]);
        }

        $activity = $project->activities()->whereKey($activityId)->first();
        if (! $activity) {
            throw ValidationException::withMessages(['plan_activity_id' => ['The selected activity does not belong to this project.']]);
        }

        $start = $data['planned_start_date'] ?? $requirement?->planned_start_date?->toDateString();
        $end = $data['planned_end_date'] ?? $requirement?->planned_end_date?->toDateString();
        if ($start && $end) {
            $startDate = CarbonImmutable::parse($start)->startOfDay();
            $endDate = CarbonImmutable::parse($end)->startOfDay();
            if ($endDate->lt($startDate)) {
                throw ValidationException::withMessages(['planned_end_date' => ['The planned end date must be after or equal to the planned start date.']]);
            }
            if ($activity->planned_start_date && $activity->planned_end_date
                && ($startDate->lt($activity->planned_start_date->startOfDay()) || $endDate->gt($activity->planned_end_date->startOfDay()))) {
                throw ValidationException::withMessages(['planned_dates' => ['Requirement planned dates must fall within the selected activity schedule.']]);
            }
        }

        $reference = trim((string) ($data['reference'] ?? $requirement?->reference));
        $duplicate = $reference !== '' && ProjectRequirement::query()
            ->where('plan_activity_id', $activityId)
            ->whereRaw('LOWER(reference) = ?', [mb_strtolower($reference)])
            ->when($requirement, fn ($query) => $query->where('project_requirement_id', '!=', $requirement->project_requirement_id))
            ->exists();
        if ($duplicate) {
            throw ValidationException::withMessages(['reference' => ['The reference must be unique within the selected activity.']]);
        }

        if (array_key_exists('reference', $data)) {
            $data['reference'] = $reference;
        }

        return $data;
    }

    public function validateActivitySchedule(PlanActivity $activity, array $data): void
    {
        $startValue = $data['planned_start_date'] ?? $activity->planned_start_date;
        $endValue = $data['planned_end_date'] ?? $activity->planned_end_date;
        if (! $startValue || ! $endValue) {
            return;
        }
        $start = CarbonImmutable::parse($startValue)->startOfDay();
        $end = CarbonImmutable::parse($endValue)->startOfDay();
        $conflict = $activity->requirements()
            ->where(fn ($query) => $query->whereDate('planned_start_date', '<', $start)->orWhereDate('planned_end_date', '>', $end))
            ->exists();

        if ($conflict) {
            throw ValidationException::withMessages(['planned_dates' => ['The activity dates would place one or more requirements outside the activity schedule.']]);
        }
    }

    public function recordRemark(ProjectRequirement $requirement, string $remarks, User $actor): void
    {
        RequirementRemarkHistory::query()->create([
            'project_requirement_id' => $requirement->project_requirement_id,
            'remarks' => $remarks,
            'created_by' => $actor->user_id,
        ]);
    }
}
