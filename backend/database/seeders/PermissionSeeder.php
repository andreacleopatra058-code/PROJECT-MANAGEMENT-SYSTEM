<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        $map = [
            'Project Reviewer' => ['projects.view', 'projects.register', 'projects.assign', 'plans.review', 'requirements.review', 'tests.finalize', 'documents.upload', 'documents.delete', 'documents.review', 'projects.close', 'reports.view'],
            'Project Planner' => ['projects.view', 'plans.manage', 'documents.upload', 'documents.delete', 'execution.manage', 'requirements.manage', 'tests.manage', 'reports.view'],
            'Project Approver' => ['projects.view', 'recommendations.manage', 'execution.approve', 'reports.view'],
            'Project Admin' => ['users.manage', 'roles.manage', 'permissions.manage', 'sessions.manage', 'settings.manage', 'annual_plan.manage', 'projects.view', 'audit.view', 'reports.view'],
            'System Auditor' => ['projects.view', 'documents.view', 'audit.view', 'reports.view'],
            'Project Coordinator' => ['projects.view', 'recommendations.manage', 'execution.approve', 'reports.view'],
            'Project ViewOnly' => ['projects.view', 'documents.view', 'audit.view', 'reports.view'],
        ];
        foreach ($map as $roleName => $permissions) {
            $role = Role::query()->where('name', $roleName)->first();
            if (! $role) {
                continue;
            }
            foreach ($permissions as $name) {
                $permission = Permission::query()->firstOrCreate(['name' => $name], ['description' => str_replace('.', ' ', ucfirst($name))]);
                $role->permissions()->syncWithoutDetaching([$permission->permission_id]);
            }
        }
    }
}
