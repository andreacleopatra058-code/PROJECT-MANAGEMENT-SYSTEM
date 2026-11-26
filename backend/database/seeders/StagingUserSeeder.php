<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class StagingUserSeeder extends Seeder
{
    private const USERS = [
        'sa' => ['name' => 'Staging Project Admin', 'email' => 'staging.sa@nssf.test', 'role' => 'Project Admin', 'category' => null],
        'pr' => ['name' => 'Staging Project Reviewer', 'email' => 'staging.pr@nssf.test', 'role' => 'Project Reviewer', 'category' => null],
        'pp' => ['name' => 'Staging Project Planner', 'email' => 'staging.pp@nssf.test', 'role' => 'Project Planner', 'category' => null],
        'pca_system' => ['name' => 'Staging System Approver', 'email' => 'staging.pca.system@nssf.test', 'role' => 'Project Approver', 'category' => 'System'],
        'pca_infrastructure' => ['name' => 'Staging Infrastructure Approver', 'email' => 'staging.pca.infrastructure@nssf.test', 'role' => 'Project Approver', 'category' => 'Infrastructure'],
        'pca_security' => ['name' => 'Staging Security Approver', 'email' => 'staging.pca.security@nssf.test', 'role' => 'Project Approver', 'category' => 'Security'],
        'aud' => ['name' => 'Staging System Auditor', 'email' => 'staging.aud@nssf.test', 'role' => 'System Auditor', 'category' => null],
        'team' => ['name' => 'Staging Technical Team Member', 'email' => 'staging.team@nssf.test', 'role' => null, 'category' => null],
    ];

    public function run(): void
    {
        $this->assertEnabled();
        $password = (string) config('demo.user_password');
        if (mb_strlen($password) < 12) {
            throw new RuntimeException('DEMO_USER_PASSWORD must contain at least 12 characters.');
        }

        $this->call([RoleSeeder::class, PermissionSeeder::class]);

        DB::transaction(function () use ($password): void {
            $admin = $this->upsertUser(self::USERS['sa'], $password, null);
            if ((int) $admin->created_by === 0) {
                $admin->forceFill(['created_by' => $admin->user_id, 'updated_by' => $admin->user_id])->save();
            }
            $this->assignRole($admin, self::USERS['sa'], $admin);

            foreach (array_diff_key(self::USERS, ['sa' => true]) as $definition) {
                $user = $this->upsertUser($definition, $password, $admin);
                if ($definition['role']) {
                    $this->assignRole($user, $definition, $admin);
                }
            }
        });

        $this->command?->info('Staging users and PCA category assignments are ready.');
        $this->command?->table(
            ['Role', 'Category', 'Email'],
            collect(self::USERS)->map(fn (array $user) => [$user['role'] ?? 'Project Team', $user['category'] ?? '-', $user['email']])->values()->all(),
        );
        $this->command?->warn('Disable ALLOW_DEMO_SEEDING and keep DEMO_USER_PASSWORD private.');
    }

    private function assertEnabled(): void
    {
        if (! config('demo.seeding_enabled')) {
            throw new RuntimeException('Staging user seeding is disabled. Set ALLOW_DEMO_SEEDING=true explicitly.');
        }
    }

    private function upsertUser(array $definition, string $password, ?User $admin): User
    {
        $user = User::query()->firstOrCreate(
            ['email' => $definition['email']],
            [
                'name' => $definition['name'],
                'password' => $password,
                'status' => '1',
                'created_by' => $admin?->user_id ?? 0,
                'updated_by' => $admin?->user_id ?? 0,
            ],
        );
        $user->forceFill([
            'name' => $definition['name'],
            'password' => $password,
            'status' => '1',
            'updated_by' => $admin?->user_id ?? $user->user_id,
        ])->save();

        return $user;
    }

    private function assignRole(User $user, array $definition, User $admin): void
    {
        $role = Role::query()->where('name', $definition['role'])->firstOrFail();
        $category = $definition['category'];

        if ($category !== null) {
            $conflict = UserRole::query()
                ->where('role_id', $role->role_id)
                ->where('category', $category)
                ->where('user_id', '!=', $user->user_id)
                ->where('status', 'active')
                ->whereNull('revoked_at')
                ->exists();
            if ($conflict) {
                throw new RuntimeException("An active Project Approver already owns the {$category} category.");
            }
        }

        $assignment = UserRole::query()
            ->where('user_id', $user->user_id)
            ->where('role_id', $role->role_id)
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->first();

        if ($assignment) {
            if ($assignment->category !== $category) {
                throw new RuntimeException("{$user->email} already has an incompatible active role assignment.");
            }

            return;
        }

        $user->assignRole($role, $admin->user_id, 'active', $category);
    }
}
