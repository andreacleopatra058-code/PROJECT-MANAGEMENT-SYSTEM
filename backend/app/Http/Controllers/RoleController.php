<?php

namespace App\Http\Controllers;

use App\Http\Requests\Role\StoreRoleRequest;
use App\Http\Requests\Role\UpdateRoleRequest;
use App\Repositories\Contracts\RoleRepositoryInterface;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class RoleController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly RoleRepositoryInterface $roles,
    ) {}

    public function index(): JsonResponse
    {
        return $this->success($this->roles->all(), 'Roles retrieved');
    }

    public function store(StoreRoleRequest $request): JsonResponse
    {
        $role = $this->roles->create($request->validated());

        return $this->success($role, 'Role created', 201);
    }

    public function show(int $role): JsonResponse
    {
        $model = $this->roles->findById($role);

        if (! $model) {
            return $this->error('Role not found.', 404);
        }

        return $this->success($model, 'Role retrieved');
    }

    public function update(UpdateRoleRequest $request, int $role): JsonResponse
    {
        $model = $this->roles->findById($role);

        if (! $model) {
            return $this->error('Role not found.', 404);
        }

        $model = $this->roles->update($model, $request->validated());

        return $this->success($model, 'Role updated');
    }

    public function destroy(int $role): JsonResponse
    {
        $model = $this->roles->findById($role);

        if (! $model) {
            return $this->error('Role not found.', 404);
        }

        $this->roles->delete($model);

        return $this->success(null, 'Role deleted');
    }
}
