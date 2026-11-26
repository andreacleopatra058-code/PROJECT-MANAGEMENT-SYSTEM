<?php

namespace App\Http\Controllers;

use App\Http\Requests\UserRole\StoreUserRoleRequest;
use App\Http\Requests\UserRole\UpdateUserRoleRequest;
use App\Repositories\Contracts\UserRoleRepositoryInterface;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class UserRoleController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly UserRoleRepositoryInterface $userRoles,
    ) {}

    public function index(): JsonResponse
    {
        return $this->success($this->userRoles->all(), 'User roles retrieved');
    }

    public function store(StoreUserRoleRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['assigned_by'] = $data['assigned_by'] ?? $request->user()->user_id;

        $userRole = $this->userRoles->create($data);

        return $this->success($userRole, 'User role created', 201);
    }

    public function show(int $user_role): JsonResponse
    {
        $model = $this->userRoles->findById($user_role);

        if (! $model) {
            return $this->error('User role not found.', 404);
        }

        return $this->success($model, 'User role retrieved');
    }

    public function update(UpdateUserRoleRequest $request, int $user_role): JsonResponse
    {
        $model = $this->userRoles->findById($user_role);

        if (! $model) {
            return $this->error('User role not found.', 404);
        }

        $data = $request->validated();

        if (array_key_exists('revoked_at', $data) && $data['revoked_at'] !== null) {
            $data['revoked_by'] = $data['revoked_by'] ?? $request->user()->user_id;
        }

        $model = $this->userRoles->update($model, $data);

        return $this->success($model, 'User role updated');
    }

    public function destroy(int $user_role): JsonResponse
    {
        $model = $this->userRoles->findById($user_role);

        if (! $model) {
            return $this->error('User role not found.', 404);
        }

        $this->userRoles->delete($model);

        return $this->success(null, 'User role deleted');
    }
}
