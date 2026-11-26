<?php

namespace App\Repositories;

use App\Models\Role;
use App\Repositories\Contracts\RoleRepositoryInterface;
use Illuminate\Support\Collection;

class RoleRepository implements RoleRepositoryInterface
{
    public function all(): Collection
    {
        return Role::query()->orderBy('name')->get();
    }

    public function findById(int $roleId): ?Role
    {
        return Role::query()->find($roleId);
    }

    public function findByName(string $name): ?Role
    {
        return Role::query()->where('name', $name)->first();
    }

    public function create(array $data): Role
    {
        return Role::query()->create($data);
    }

    public function update(Role $role, array $data): Role
    {
        $role->fill($data)->save();

        return $role->fresh();
    }

    public function delete(Role $role): bool
    {
        return (bool) $role->delete();
    }
}
