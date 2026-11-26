<?php

namespace App\Models;

use App\Enums\RtmStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ActivityRtm extends Model
{
    protected $primaryKey = 'activity_rtm_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'status' => RtmStatus::class,
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id', 'project_id');
    }

    public function activity(): BelongsTo
    {
        return $this->belongsTo(PlanActivity::class, 'plan_activity_id', 'plan_activity_id');
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by', 'user_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by', 'user_id');
    }

    public function cycles(): HasMany
    {
        return $this->hasMany(ActivityRtmCycle::class, 'activity_rtm_id', 'activity_rtm_id');
    }
}
