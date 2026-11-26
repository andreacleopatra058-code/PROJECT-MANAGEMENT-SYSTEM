<?php

namespace App\Services;

use App\Models\Role;
use App\Models\UserRole;

class ProjectApproverResolver
{
    /**
     * Resolve the active Project Approver user for a project category.
     */
    public function resolveForCategory(string $category): ?int
    {
        $roleId = Role::query()->where('name', 'Project Approver')->value('role_id');

        if (! $roleId) {
            return null;
        }

        return UserRole::query()
            ->where('role_id', $roleId)
            ->where('project_category', $category)
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->orderBy('assigned_at')
            ->value('user_id');
    }
}
