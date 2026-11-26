<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectMember extends Model
{
    protected $primaryKey = 'project_member_id';

    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['assigned_at' => 'datetime', 'removed_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
    }
}
