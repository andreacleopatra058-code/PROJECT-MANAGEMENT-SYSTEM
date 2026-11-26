<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserAccessRequest;
use App\Models\User;
use App\Repositories\Contracts\RoleRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Repositories\Contracts\UserRoleRepositoryInterface;
use App\Services\AuditService;
use App\Services\PcaCategoryService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class UserManagementController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly UserRepositoryInterface $users,
        private readonly RoleRepositoryInterface $roles,
        private readonly UserRoleRepositoryInterface $userRoles,
        private readonly AuditService $audit,
        private readonly PcaCategoryService $pcaCategories,
    ) {}

    public function index(): JsonResponse
    {
        return $this->success($this->users->all(), 'Users retrieved');
    }

    public function show(int $userId): JsonResponse
    {
        $user = $this->users->findById($userId);

        if (! $user) {
            return $this->error('User not found.', 404);
        }

        return $this->success($user, 'User retrieved');
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $roles = collect($data['roles'] ?? [])->map(fn ($roleId) => $this->roles->findById($roleId))->filter();
        $pcaRole = $roles->first(fn ($role) => $this->pcaCategories->isPcaRole($role));
        if ($pcaRole) {
            $this->pcaCategories->validateAssignment($pcaRole, $data['category'] ?? null);
        } elseif (isset($data['category'])) {
            throw ValidationException::withMessages(['category' => ['Category may only be supplied when assigning the Project Approver role.']]);
        }
        $data['created_by'] = $request->user()->user_id;
        $data['updated_by'] = $request->user()->user_id;

        if (isset($data['password'])) {
            $data['password'] = bcrypt($data['password']);
        }

        $user = $this->users->create($data);

        foreach ($roles as $role) {
            if ($role) {
                $user->assignRole($role, $request->user()->user_id, 'active', $this->pcaCategories->isPcaRole($role) ? ($data['category'] ?? null) : null);
                if ($this->pcaCategories->isPcaRole($role)) {
                    $this->routeProjectsToPca($user, $data['category'], $request->user());
                }
            }
        }
        $user->load('roles');
        $this->audit->record($request->user(), 'create_user', $user, null, null, $user->toArray());

        return $this->success($user, 'User created', 201);
    }

    public function indexRoles(): JsonResponse
    {
        return $this->success($this->roles->all(), 'Roles retrieved');
    }

    public function assignRole(int $userId, UpdateUserAccessRequest $request): JsonResponse
    {
        $user = $this->users->findById($userId);

        if (! $user) {
            return $this->error('User not found.', 404);
        }

        $data = $request->validated();
        $role = $this->roles->findById($data['role_id']);

        if (! $role) {
            return $this->error('Role not found.', 404);
        }

        $this->pcaCategories->validateAssignment($role, $data['category'] ?? null, $user->user_id);

        $category = $this->pcaCategories->isPcaRole($role) ? ($data['category'] ?? null) : null;
        $userRole = $user->userRoles()
            ->where('role_id', $role->role_id)
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->first();

        if ($userRole) {
            $userRole->update(['category' => $category, 'assigned_by' => $data['assigned_by'] ?? $request->user()->user_id, 'assigned_at' => now()]);
        } else {
            $userRole = $user->assignRole($role, $data['assigned_by'] ?? $request->user()->user_id, 'active', $category);
        }
        if ($category !== null) {
            $this->routeProjectsToPca($user, $category, $request->user());
        }
        $this->audit->record($request->user(), 'assign_role', $userRole, null, null, $userRole->load('role')->toArray());

        return $this->success($userRole, 'Role assigned successfully', 201);
    }

    public function revokeRole(int $userId, UpdateUserAccessRequest $request): JsonResponse
    {
        $user = $this->users->findById($userId);

        if (! $user) {
            return $this->error('User not found.', 404);
        }

        $data = $request->validated();
        $role = $this->roles->findById($data['role_id']);

        if (! $role) {
            return $this->error('Role not found.', 404);
        }

        $revoked = $user->revokeRole($role, $data['revoked_by'] ?? $request->user()->user_id);

        if (! $revoked) {
            return $this->error('Role was not assigned or already revoked.', 400);
        }

        $this->audit->record($request->user(), 'revoke_role', $user, null, ['role_id' => $role->role_id, 'status' => 'active'], ['role_id' => $role->role_id, 'status' => 'inactive']);

        return $this->success(null, 'Role revoked successfully');
    }

    private function routeProjectsToPca(User $pca, string $category, User $actor): void
    {
        foreach ($this->pcaCategories->routeExistingProjects($pca, $category, $actor->user_id) as $change) {
            $this->audit->record(
                $actor,
                'assign_pca_by_category',
                $change['project'],
                $change['project'],
                ['pca_id' => $change['old_pca_id']],
                ['pca_id' => $pca->user_id, 'category' => $category],
            );
        }
    }
}
