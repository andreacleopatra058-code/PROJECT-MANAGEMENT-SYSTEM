<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\NssfRbacSeeder;
use Database\Seeders\PermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserPermanentDeletionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([NssfRbacSeeder::class, PermissionSeeder::class]);
    }

    public function test_admin_can_permanently_delete_an_inactive_unused_user(): void
    {
        $admin = $this->admin();
        $user = User::factory()->create(['status' => '0']);

        $this->actingAs($admin)
            ->deleteJson("/api/users/{$user->user_id}")
            ->assertOk()
            ->assertJsonPath('data', null)
            ->assertJsonPath('message', 'User permanently deleted');

        $this->assertDatabaseMissing('users', ['user_id' => $user->user_id]);
        $this->assertDatabaseHas('audit_logs', [
            'actor_id' => $admin->user_id,
            'action' => 'delete_user',
            'object_type' => 'User',
            'object_id' => $user->user_id,
        ]);
    }

    public function test_active_user_must_be_deactivated_before_permanent_deletion(): void
    {
        $admin = $this->admin();
        $user = User::factory()->create(['status' => '1']);

        $this->actingAs($admin)
            ->deleteJson("/api/users/{$user->user_id}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('user');

        $this->assertDatabaseHas('users', ['user_id' => $user->user_id]);
    }

    public function test_user_with_role_history_cannot_be_permanently_deleted(): void
    {
        $admin = $this->admin();
        $user = User::factory()->create(['status' => '0']);
        $user->assignRole(Role::query()->where('name', 'Project Planner')->firstOrFail(), $admin->user_id);

        $this->actingAs($admin)
            ->deleteJson("/api/users/{$user->user_id}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['user', 'dependencies'])
            ->assertJsonFragment(['role assignments: 1']);

        $this->assertDatabaseHas('users', ['user_id' => $user->user_id]);
    }

    public function test_admin_cannot_permanently_delete_own_account(): void
    {
        $admin = $this->admin();
        $admin->update(['status' => '0']);

        $this->actingAs($admin)
            ->deleteJson("/api/users/{$admin->user_id}")
            ->assertUnprocessable();

        $this->assertDatabaseHas('users', ['user_id' => $admin->user_id]);
    }

    private function admin(): User
    {
        $admin = User::factory()->create(['status' => '1']);
        $admin->assignRole(Role::query()->where('name', 'Project Admin')->firstOrFail(), $admin->user_id);

        return $admin;
    }
}
