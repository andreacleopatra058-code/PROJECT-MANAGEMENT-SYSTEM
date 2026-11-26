<?php

namespace App\Services;

use App\Models\Project;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;

class ProjectAuthorizationService
{
    public function __construct(private readonly PcaCategoryService $pcaCategories) {}

    private const ACTION_PERMISSIONS = [
        'view' => 'projects.view', 'update' => 'projects.register', 'submit' => 'projects.register', 'assign' => 'projects.assign',
        'upload' => 'documents.upload', 'delete_document' => 'documents.delete', 'review' => 'plans.review', 'plan' => 'plans.manage',
        'approve' => 'plans.review', 'return' => 'plans.review', 'recommend' => 'recommendations.manage',
        'approved' => 'recommendations.manage', 'rejected' => 'recommendations.manage', 'transition' => 'execution.approve',
        'execute' => 'execution.manage', 'finalize' => 'tests.finalize', 'close' => 'projects.close',
    ];

    private const ROLE_ALIASES = [
        'PR' => ['PR', 'Project Reviewer'],
        'PP' => ['PP', 'Project Planner'],
        'PCA' => ['PCA', 'Project Approver', 'Project Coordinator / Approver', 'Project Coordinator'],
        'SA' => ['SA', 'Project Admin', 'System Administrator'],
        'AUD' => ['AUD', 'System Auditor', 'Project ViewOnly'],
    ];

    public function hasRole(User $user, string $code): bool
    {
        $names = self::ROLE_ALIASES[$code] ?? [$code];

        return $user->roles()->whereIn('roles.name', $names)->wherePivot('status', 'active')->wherePivotNull('revoked_at')->exists();
    }

    public function authorize(User $user, Project $project, string $action, array $roles): void
    {
        if ($action !== 'view' && $this->hasRole($user, 'AUD')) {
            throw new AuthorizationException('System Auditors have view-only access.');
        }
        if ($action !== 'view' && $project->isArchived()) {
            throw new AuthorizationException('Archived projects are immutable.');
        }
        if (! collect($roles)->contains(fn ($role) => $this->hasRole($user, $role))) {
            throw new AuthorizationException('Your role does not permit this action.');
        }
        $permission = self::ACTION_PERMISSIONS[$action] ?? null;
        if ($permission && ! $this->hasRole($user, 'SA') && ! $user->hasPermission($permission)) {
            throw new AuthorizationException("Missing permission: {$permission}.");
        }
        if ($this->hasRole($user, 'SA') || $this->hasRole($user, 'AUD')) {
            return;
        }

        $inScope = $roles === ['PCA']
            ? $this->pcaCategories->userMatchesProject($user, $project)
            : match (true) {
                in_array('PR', $roles, true) && $this->hasRole($user, 'PR') && (in_array($action, ['view', 'review', 'approve', 'return', 'close'], true) || $project->reviewer_id === $user->user_id) => true,
                in_array('PP', $roles, true) && $project->planner_id === $user->user_id => true,
                in_array('PCA', $roles, true) && $this->pcaCategories->userMatchesProject($user, $project) => true,
                default => $project->members()->where('user_id', $user->user_id)->whereNull('removed_at')->exists(),
            };
        if (! $inScope) {
            throw new AuthorizationException('You are not authorized for this project.');
        }
    }

    public function scopeFor(User $user)
    {
        $query = Project::query();
        if ($this->hasRole($user, 'SA') || $this->hasRole($user, 'AUD')) {
            return $query;
        }
        if ($this->hasRole($user, 'PR')) {
            return $query;
        }

        $pcaCategories = $this->pcaCategories->categoriesFor($user);

        return $query->where(fn ($q) => $q->where('reviewer_id', $user->user_id)
            ->orWhere('planner_id', $user->user_id)
            ->when($pcaCategories->isNotEmpty(), fn ($projects) => $projects->orWhere(
                fn ($pca) => $pca->where('pca_id', $user->user_id)->whereIn('category', $pcaCategories)
            ))
            ->orWhereHas('members', fn ($m) => $m->where('user_id', $user->user_id)->whereNull('removed_at')));
    }
}
