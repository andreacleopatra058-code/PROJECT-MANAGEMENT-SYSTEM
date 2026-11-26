<?php

namespace App\Repositories\Contracts;

use App\Models\UserRole;
use Illuminate\Support\Collection;

interface UserRoleRepositoryInterface
{
    public function all(): Collection;

    public function findById(int $id): ?UserRole;

    public function create(array $data): UserRole;

    public function update(UserRole $userRole, array $data): UserRole;

    public function delete(UserRole $userRole): bool;
}
