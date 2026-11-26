<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectTransaction extends Model
{
    protected $primaryKey = 'project_transaction_id';

    protected $guarded = [];

    protected static function booted(): void
    {
        static::updating(function (ProjectTransaction $transaction): void {
            if ($transaction->getOriginal('status') !== 'pending') {
                throw new \LogicException('Finalized project transactions are immutable.');
            }
        });
        static::deleting(fn () => throw new \LogicException('Project transactions are immutable.'));
    }

    protected function casts(): array
    {
        return [
            'previous_data' => 'array',
            'proposed_data' => 'array',
            'reviewed_at' => 'datetime',
            'applied_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id', 'project_id');
    }

    public function performer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'performed_by', 'user_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by', 'user_id');
    }
}
