<?php

namespace App\Services;

use App\Models\Project;

class ProjectProgressService
{
    private const STATUS_SCORES = ['pending' => 0, 'not_started' => 0, 'rejected' => 0, 'ongoing' => 50, 'completed' => 100];

    public function recalculate(Project $project): int
    {
        $statuses = $project->requirements()->pluck('status')->merge($project->activities()->pluck('status'));
        $progress = $statuses->isEmpty() ? 0 : (int) round($statuses->avg(fn (string $status) => self::STATUS_SCORES[$status] ?? 0));
        $project->update(['overall_progress' => $progress]);

        return $progress;
    }
}
