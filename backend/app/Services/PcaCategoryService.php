<?php

namespace App\Services;

use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\Role;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PcaCategoryService
{
    public function isPcaRole(Role $role): bool
    {
        return in_array($role->name, ['PCA', 'Project Approver', 'Project Coordinator / Approver', 'Project Coordinator'], true);
    }

    public function validateAssignment(Role $role, ?string $category, ?int $userId = null): void
    {
        if (! $this->isPcaRole($role)) {
            if ($category !== null) {
                throw ValidationException::withMessages(['category' => ['Category may only be supplied when assigning the Project Approver role.']]);
            }

            return;
        }

        if ($category === null) {
            throw ValidationException::withMessages(['category' => ['The category field is required when assigning the Project Approver role.']]);
        }

        if ($userId) {
            $current = UserRole::query()
                ->where('user_id', $userId)
                ->where('role_id', $role->role_id)
                ->where('status', 'active')
                ->whereNull('revoked_at')
                ->first();

            if ($current?->category && $current->category !== $category
                && Project::query()->where('pca_id', $userId)->where('category', $current->category)->whereNull('archived_at')->exists()) {
                throw ValidationException::withMessages(['category' => ['This Project Approver still owns active projects in the current category. Reassign that category before changing it.']]);
            }
        }

        $occupied = UserRole::query()
            ->where('role_id', $role->role_id)
            ->where('category', $category)
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->when($userId, fn ($query) => $query->where('user_id', '!=', $userId))
            ->exists();

        if ($occupied) {
            throw ValidationException::withMessages(['category' => ['Another active Project Approver is already assigned to this category.']]);
        }
    }

    public function assignedPca(string $category): User
    {
        $pcaRoleIds = Role::query()
            ->whereIn('name', ['PCA', 'Project Approver', 'Project Coordinator / Approver', 'Project Coordinator'])
            ->pluck('role_id');

        $assignment = UserRole::query()
            ->with('user')
            ->whereIn('role_id', $pcaRoleIds)
            ->where('category', $category)
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->whereHas('user', fn ($query) => $query->where('status', '1'))
            ->first();

        if (! $assignment?->user) {
            throw ValidationException::withMessages(['category' => ['No active Project Approver is assigned to the selected category.']]);
        }

        return $assignment->user;
    }

    public function userMatchesProject(User $user, Project $project): bool
    {
        return $project->pca_id === $user->user_id
            && $user->userRoles()
                ->whereHas('role', fn ($query) => $query->whereIn('name', ['PCA', 'Project Approver', 'Project Coordinator / Approver', 'Project Coordinator']))
                ->where('category', $project->category)
                ->where('status', 'active')
                ->whereNull('revoked_at')
                ->exists();
    }

    public function categoriesFor(User $user): Collection
    {
        return $user->userRoles()
            ->whereHas('role', fn ($query) => $query->whereIn('name', ['PCA', 'Project Approver', 'Project Coordinator / Approver', 'Project Coordinator']))
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->whereNotNull('category')
            ->pluck('category');
    }

    public function routeExistingProjects(User $pca, string $category, int $assignedBy): Collection
    {
        return DB::transaction(function () use ($pca, $category, $assignedBy) {
            return Project::query()
                ->where('category', $category)
                ->whereNull('archived_at')
                ->where(fn ($query) => $query->whereNull('pca_id')->orWhere('pca_id', '!=', $pca->user_id))
                ->lockForUpdate()
                ->get()
                ->map(function (Project $project) use ($pca, $assignedBy) {
                    $oldPcaId = $project->pca_id;
                    $project->members()->where('project_role', 'PCA')->whereNull('removed_at')->update(['removed_at' => now()]);
                    ProjectMember::query()->updateOrCreate(
                        ['project_id' => $project->project_id, 'user_id' => $pca->user_id, 'project_role' => 'PCA'],
                        ['assigned_by' => $assignedBy, 'assigned_at' => now(), 'removed_at' => null],
                    );
                    $project->update(['pca_id' => $pca->user_id, 'updated_by' => $assignedBy]);

                    return ['project' => $project->fresh(), 'old_pca_id' => $oldPcaId];
                });
        });
    }
}
