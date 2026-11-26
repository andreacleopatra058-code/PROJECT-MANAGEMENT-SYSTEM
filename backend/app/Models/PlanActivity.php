<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PlanActivity extends Model
{
    protected $primaryKey = 'plan_activity_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['planned_start_date' => 'date', 'planned_end_date' => 'date', 'actual_start_date' => 'date', 'actual_end_date' => 'date', 'is_key_deliverable' => 'boolean'];
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ProjectDocument::class, 'plan_activity_id', 'plan_activity_id')
            ->whereNull('project_requirement_id');
    }

    public function requirements(): HasMany
    {
        return $this->hasMany(ProjectRequirement::class, 'plan_activity_id', 'plan_activity_id');
    }

    public function rtm(): HasOne
    {
        return $this->hasOne(ActivityRtm::class, 'plan_activity_id', 'plan_activity_id');
    }

    public function project()
    {
        return $this->belongsTo(Project::class, 'project_id', 'project_id');
    }

    public function responsibleUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responsible_user_id', 'user_id');
    }

    public function remarkHistory(): HasMany
    {
        return $this->hasMany(ActivityRemarkHistory::class, 'plan_activity_id', 'plan_activity_id');
    }
}
