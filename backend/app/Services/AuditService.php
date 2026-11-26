<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Project;
use App\Models\User;

class AuditService
{
    public function record(?User $actor, string $action, object $object, ?Project $project = null, ?array $old = null, ?array $new = null, ?string $reason = null): AuditLog
    {
        return AuditLog::query()->create([
            'project_id' => $project?->project_id,
            'actor_id' => $actor?->user_id,
            'action' => $action,
            'object_type' => class_basename($object),
            'object_id' => $object->getKey(),
            'old_values' => $old,
            'new_values' => $new,
            'reason' => $reason,
            'ip_address' => request()?->ip(),
        ]);
    }
}
