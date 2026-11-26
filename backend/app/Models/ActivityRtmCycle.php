<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityRtmCycle extends Model
{
    protected $primaryKey = 'activity_rtm_cycle_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }

    public function activityRtm(): BelongsTo
    {
        return $this->belongsTo(ActivityRtm::class, 'activity_rtm_id', 'activity_rtm_id');
    }
}
