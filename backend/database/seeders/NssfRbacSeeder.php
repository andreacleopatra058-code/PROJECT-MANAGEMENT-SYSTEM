<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class NssfRbacSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['name' => 'Project Reviewer', 'description' => 'Reviews and evaluates project proposals'],
            ['name' => 'Project Planner', 'description' => 'Plans and schedules project activities'],
            ['name' => 'Project Approver', 'description' => 'PCA: recommends and approves or rejects routed projects'],
            ['name' => 'Project Admin', 'description' => 'SA: manages system users, roles, permissions, settings, and sessions'],
            ['name' => 'System Auditor', 'description' => 'AUD: strict read-only access to project and governance records'],
        ];

        foreach ($roles as $role) {
            Role::query()->firstOrCreate(
                ['name' => $role['name']],
                ['description' => $role['description']]
            );
        }

        $projectAdmin = User::query()->firstOrCreate(
            ['email' => 'sa@nssf.go.tz'],
            [
                'name' => 'Project Admin',
                'status' => '1',
                'password' => bcrypt('Nssf@Secure2026'),
                'created_by' => 0,
                'updated_by' => 0,
            ]
        );

        if ((int) $projectAdmin->created_by === 0) {
            $projectAdmin->forceFill([
                'created_by' => $projectAdmin->user_id,
                'updated_by' => $projectAdmin->user_id,
            ])->save();
        }

        $role = Role::query()->where('name', 'Project Admin')->first();
        if ($role && ! $projectAdmin->hasRole($role->name)) {
            $projectAdmin->assignRole($role, $projectAdmin->user_id);
        }
    }
}
