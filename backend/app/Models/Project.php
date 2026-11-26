<?php

namespace App\Models;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\ProjectStatus;
use App\Enums\ProjectType;
use App\Enums\RtmStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    protected $primaryKey = 'project_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['project_type' => ProjectType::class, 'phase' => ProjectPhase::class, 'status' => ProjectStatus::class, 'implementation_plan_status' => ImplementationPlanStatus::class, 'rtm_status' => RtmStatus::class, 'budget' => 'decimal:2', 'submitted_at' => 'datetime', 'plan_submitted_at' => 'datetime', 'rtm_submitted_at' => 'datetime', 'closed_at' => 'datetime', 'archived_at' => 'datetime'];
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewer_id', 'user_id');
    }

    public function planner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'planner_id', 'user_id');
    }

    public function pca(): BelongsTo
    {
        return $this->belongsTo(User::class, 'pca_id', 'user_id');
    }

    public function members(): HasMany
    {
        return $this->hasMany(ProjectMember::class, 'project_id', 'project_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ProjectDocument::class, 'project_id', 'project_id');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(PlanActivity::class, 'project_id', 'project_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(ProjectApproval::class, 'project_id', 'project_id');
    }

    public function recommendations(): HasMany
    {
        return $this->hasMany(ProjectRecommendation::class, 'project_id', 'project_id');
    }

    public function requirements(): HasMany
    {
        return $this->hasMany(ProjectRequirement::class, 'project_id', 'project_id');
    }

    public function activityRtms(): HasMany
    {
        return $this->hasMany(ActivityRtm::class, 'project_id', 'project_id');
    }

    public function minutes(): HasMany
    {
        return $this->hasMany(ProjectMinute::class, 'project_id', 'project_id');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(ProjectTransaction::class, 'project_id', 'project_id');
    }

    public function isArchived(): bool
    {
        return $this->archived_at !== null || $this->phase === ProjectPhase::Archived;
    }
}
