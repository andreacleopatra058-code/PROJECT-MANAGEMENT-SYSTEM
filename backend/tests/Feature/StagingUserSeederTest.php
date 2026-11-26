<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\StagingUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

class StagingUserSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_refuses_to_run_without_explicit_permission(): void
    {
        config(['demo.seeding_enabled' => false, 'demo.user_password' => 'StrongStagingPassword123!']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Staging user seeding is disabled');

        $this->seed(StagingUserSeeder::class);
    }

    public function test_it_creates_repeatable_users_roles_and_pca_categories_without_projects(): void
    {
        config(['demo.seeding_enabled' => true, 'demo.user_password' => 'StrongStagingPassword123!']);

        $this->seed(StagingUserSeeder::class);

        $emails = [
            'staging.sa@nssf.test',
            'staging.pr@nssf.test',
            'staging.pp@nssf.test',
            'staging.pca.system@nssf.test',
            'staging.pca.infrastructure@nssf.test',
            'staging.pca.security@nssf.test',
            'staging.aud@nssf.test',
            'staging.team@nssf.test',
        ];
        $this->assertCount(8, User::query()->whereIn('email', $emails)->get());
        $this->assertDatabaseCount('projects', 0);

        foreach (['System', 'Infrastructure', 'Security'] as $category) {
            $this->assertDatabaseHas('user_roles', ['role_id' => 3, 'category' => $category, 'status' => 'active']);
        }

        $counts = ['users' => DB::table('users')->count(), 'user_roles' => DB::table('user_roles')->count()];
        $this->seed(StagingUserSeeder::class);
        $this->assertSame($counts['users'], DB::table('users')->count());
        $this->assertSame($counts['user_roles'], DB::table('user_roles')->count());
    }
}
