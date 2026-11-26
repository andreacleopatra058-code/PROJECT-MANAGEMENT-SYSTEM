<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProjectRequirement extends Model
{
    protected $primaryKey = 'project_requirement_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['planned_start_date' => 'date', 'planned_end_date' => 'date', 'actual_start_date' => 'date', 'actual_end_date' => 'date', 'reviewed_at' => 'datetime'];
    }

    public function activity(): BelongsTo
    {
        return $this->belongsTo(PlanActivity::class, 'plan_activity_id', 'plan_activity_id');
    }

    public function tests(): HasMany
    {
        return $this->hasMany(RequirementTest::class, 'project_requirement_id', 'project_requirement_id');
    }

    public function remarkHistory(): HasMany
    {
        return $this->hasMany(RequirementRemarkHistory::class, 'project_requirement_id', 'project_requirement_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ProjectDocument::class, 'project_requirement_id', 'project_requirement_id');
    }
}
