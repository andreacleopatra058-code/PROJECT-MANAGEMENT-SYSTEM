<?php

namespace App\Repositories;

use App\Models\UserRole;
use App\Repositories\Contracts\UserRoleRepositoryInterface;
use Illuminate\Support\Collection;

class UserRoleRepository implements UserRoleRepositoryInterface
{
    public function all(): Collection
    {
        return UserRole::query()
            ->with(['user', 'role'])
            ->orderByDesc('id')
            ->get();
    }

    public function findById(int $id): ?UserRole
    {
        return UserRole::query()->with(['user', 'role'])->find($id);
    }

    public function create(array $data): UserRole
    {
        $userRole = UserRole::query()->create([
            'user_id' => $data['user_id'],
            'role_id' => $data['role_id'],
            'assigned_at' => $data['assigned_at'] ?? now(),
            'assigned_by' => $data['assigned_by'] ?? null,
            'status' => $data['status'] ?? 'active',
            'assigned_to' => $data['assigned_to'] ?? null,
            'revoked_at' => $data['revoked_at'] ?? null,
            'revoked_by' => $data['revoked_by'] ?? null,
        ]);

        return $userRole->load(['user', 'role']);
    }

    public function update(UserRole $userRole, array $data): UserRole
    {
        $userRole->fill($data)->save();

        return $userRole->fresh(['user', 'role']);
    }

    public function delete(UserRole $userRole): bool
    {
        return (bool) $userRole->delete();
    }
}
