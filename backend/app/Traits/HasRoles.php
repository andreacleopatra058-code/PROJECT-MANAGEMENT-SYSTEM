<?php

namespace App\Traits;

use App\Models\Role;
use App\Models\UserRole;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

trait HasRoles
{
    public function userRoles(): HasMany
    {
        return $this->hasMany(UserRole::class, 'user_id', 'user_id');
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'user_roles', 'user_id', 'role_id')
            ->withPivot(['id', 'category', 'assigned_at', 'assigned_by', 'status', 'assigned_to', 'revoked_at', 'revoked_by']);
    }

    public function hasRole(string $roleName): bool
    {
        return $this->roles()
            ->where('roles.name', $roleName)
            ->wherePivot('status', 'active')
            ->wherePivotNull('revoked_at')
            ->exists();
    }

    public function assignRole(Role|int $role, ?int $assignedBy = null, string $status = 'active', ?string $category = null): UserRole
    {
        $roleId = $role instanceof Role ? $role->role_id : $role;

        return UserRole::query()->create([
            'user_id' => $this->user_id,
            'role_id' => $roleId,
            'category' => $category,
            'assigned_at' => now(),
            'assigned_by' => $assignedBy,
            'status' => $status,
        ]);
    }

    public function revokeRole(Role|int $role, ?int $revokedBy = null): bool
    {
        $roleId = $role instanceof Role ? $role->role_id : $role;

        return (bool) UserRole::query()
            ->where('user_id', $this->user_id)
            ->where('role_id', $roleId)
            ->whereNull('revoked_at')
            ->update([
                'status' => 'inactive',
                'revoked_at' => now(),
                'revoked_by' => $revokedBy,
            ]);
    }

    public function roleNames(): Collection
    {
        return $this->roles()
            ->wherePivot('status', 'active')
            ->wherePivotNull('revoked_at')
            ->pluck('name');
    }
}
