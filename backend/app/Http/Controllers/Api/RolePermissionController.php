<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use App\Services\AuditService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RolePermissionController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditService $audit) {}

    public function index(): JsonResponse
    {
        return $this->success(Role::query()->with('permissions')->orderBy('name')->get(), 'Roles and permissions retrieved');
    }

    public function permissions(): JsonResponse
    {
        return $this->success(Permission::query()->orderBy('name')->get(), 'Permissions retrieved');
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:50', 'unique:roles,name'], 'description' => ['required', 'string', 'max:2000'], 'permissions' => ['sometimes', 'array'], 'permissions.*' => ['integer', 'exists:permissions,permission_id']]);
        $role = Role::query()->create(['name' => $data['name'], 'description' => $data['description']]);
        $role->permissions()->sync($data['permissions'] ?? []);
        $this->audit->record($request->user(), 'create_role', $role, null, null, $role->load('permissions')->toArray());

        return $this->success($role, 'Role created', 201);
    }

    public function update(Request $request, Role $role): JsonResponse
    {
        $data = $request->validate(['name' => ['sometimes', 'string', 'max:50', Rule::unique('roles', 'name')->ignore($role->role_id, 'role_id')], 'description' => ['sometimes', 'string', 'max:2000'], 'permissions' => ['sometimes', 'array'], 'permissions.*' => ['integer', 'exists:permissions,permission_id']]);
        $old = $role->load('permissions')->toArray();
        $role->update(collect($data)->except('permissions')->all());
        if (array_key_exists('permissions', $data)) {
            $role->permissions()->sync($data['permissions']);
        }
        $this->audit->record($request->user(), 'update_role_permissions', $role, null, $old, $role->fresh('permissions')->toArray());

        return $this->success($role->fresh('permissions'), 'Role updated');
    }

    public function destroy(Request $request, Role $role): JsonResponse
    {
        abort_if(in_array($role->name, ['Project Reviewer', 'Project Planner', 'Project Approver', 'Project Admin', 'System Auditor'], true), 422, 'A canonical system role cannot be deleted.');
        abort_if($role->users()->exists(), 422, 'Role is assigned to users. Revoke it before deletion.');
        $old = $role->load('permissions')->toArray();
        $this->audit->record($request->user(), 'delete_role', $role, null, $old, null);
        $role->delete();

        return $this->success(null, 'Role deleted');
    }
}
