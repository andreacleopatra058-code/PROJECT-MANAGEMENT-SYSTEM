<?php

namespace Tests\Feature;

use App\Enums\ProjectType;
use App\Models\Project;
use App\Models\Role;
use App\Models\User;
use App\Services\ProjectAuthorizationService;
use Database\Seeders\NssfRbacSeeder;
use Database\Seeders\PermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PcaCategoryAssignmentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(NssfRbacSeeder::class);
        $this->seed(PermissionSeeder::class);
    }

    public function test_pca_role_requires_a_unique_category_and_other_roles_reject_it(): void
    {
        $admin = $this->userWithRole('Project Admin');
        $firstPca = $this->user();
        $secondPca = $this->user();
        $pcaRole = Role::query()->where('name', 'Project Approver')->firstOrFail();
        $plannerRole = Role::query()->where('name', 'Project Planner')->firstOrFail();
        $this->actingAs($admin);

        $this->postJson("/api/users/{$firstPca->user_id}/roles/assign", ['action' => 'assign', 'role_id' => $pcaRole->role_id])
            ->assertUnprocessable()->assertJsonValidationErrors('category');

        $this->postJson("/api/users/{$firstPca->user_id}/roles/assign", ['action' => 'assign', 'role_id' => $pcaRole->role_id, 'category' => 'System'])
            ->assertCreated()->assertJsonPath('data.category', 'System');

        $this->postJson("/api/users/{$secondPca->user_id}/roles/assign", ['action' => 'assign', 'role_id' => $pcaRole->role_id, 'category' => 'System'])
            ->assertUnprocessable()->assertJsonValidationErrors('category');

        $this->postJson("/api/users/{$secondPca->user_id}/roles/assign", ['action' => 'assign', 'role_id' => $plannerRole->role_id, 'category' => 'Security'])
            ->assertUnprocessable()->assertJsonValidationErrors('category');
    }

    public function test_project_is_routed_by_category_and_other_pca_cannot_access_it(): void
    {
        $admin = $this->userWithRole('Project Admin');
        $reviewer = $this->userWithRole('Project Reviewer');
        $systemPca = $this->user();
        $securityPca = $this->user();
        $pcaRole = Role::query()->where('name', 'Project Approver')->firstOrFail();

        $this->actingAs($admin);
        $this->postJson("/api/users/{$systemPca->user_id}/roles/assign", ['action' => 'assign', 'role_id' => $pcaRole->role_id, 'category' => 'System'])->assertCreated();
        $this->postJson("/api/users/{$securityPca->user_id}/roles/assign", ['action' => 'assign', 'role_id' => $pcaRole->role_id, 'category' => 'Security'])->assertCreated();

        $this->actingAs($reviewer);
        $projectId = $this->postJson('/api/projects/register', [
            'name' => 'Category-routed project',
            'project_type' => ProjectType::NewImplementation->value,
            'category' => 'System',
            'budget' => 1000,
            'pca_id' => $securityPca->user_id,
            'remarks' => 'Register project under system category.',
        ])->assertCreated()->assertJsonPath('data.pca_id', $systemPca->user_id)->json('data.project_id');

        $project = Project::query()->findOrFail($projectId);
        $this->assertFalse(app(\App\Services\PcaCategoryService::class)->userMatchesProject($securityPca, $project));
        $this->assertFalse($project->members()->where('user_id', $securityPca->user_id)->whereNull('removed_at')->exists());

        Sanctum::actingAs($securityPca);
        $this->postJson("/api/projects/{$projectId}/recommendation", [
            'category' => 'DICT',
            'remarks' => 'Attempting a mismatched category recommendation.',
        ])->assertForbidden();
    }

    public function test_any_active_pr_can_review_but_cannot_edit_another_prs_registration(): void
    {
        $initiator = $this->userWithRole('Project Reviewer');
        $otherReviewer = $this->userWithRole('Project Reviewer');
        $project = Project::query()->create([
            'name' => 'Shared PR review project',
            'category' => 'System',
            'budget' => 1000,
            'reviewer_id' => $initiator->user_id,
            'created_by' => $initiator->user_id,
            'updated_by' => $initiator->user_id,
        ]);
        $authorization = app(ProjectAuthorizationService::class);

        $authorization->authorize($otherReviewer, $project, 'review', ['PR']);
        $this->assertTrue(true);
        $this->actingAs($otherReviewer)->getJson("/api/projects/{$project->project_id}")->assertOk();

        $this->expectException(\Illuminate\Auth\Access\AuthorizationException::class);
        $authorization->authorize($otherReviewer, $project, 'update', ['PR']);
    }

    public function test_registration_fails_when_category_has_no_active_pca(): void
    {
        $reviewer = $this->userWithRole('Project Reviewer');

        $this->actingAs($reviewer)->postJson('/api/projects/register', [
            'name' => 'Unroutable project',
            'project_type' => ProjectType::Enhancement->value,
            'category' => 'Infrastructure',
            'budget' => 1000,
            'remarks' => 'Register project without assigned approver.',
        ])->assertUnprocessable()->assertJsonValidationErrors('category');
    }

    private function userWithRole(string $role): User
    {
        $user = $this->user();
        $user->assignRole(Role::query()->where('name', $role)->firstOrFail(), $user->user_id);

        return $user;
    }

    private function user(): User
    {
        return User::factory()->create(['status' => '1']);
    }
}
