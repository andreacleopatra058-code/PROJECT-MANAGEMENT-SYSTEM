<?php

namespace Tests\Feature;

use App\Enums\ProjectType;
use App\Models\AnnualPlanProject;
use App\Models\Project;
use App\Models\ProjectMinute;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use LogicException;
use Tests\TestCase;

class ProjectMinutesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_significant_project_actions_require_between_four_and_one_hundred_fifty_remark_words(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);

        $this->postJson('/api/projects/register', $this->registration($planner, $pca, 'Only three words'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('remarks');

        $tooLong = implode(' ', array_fill(0, 151, 'word'));
        $this->postJson('/api/projects/register', $this->registration($planner, $pca, $tooLong))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('remarks');

        $this->assertDatabaseCount('projects', 0);
        $this->assertDatabaseCount('project_minutes', 0);
    }

    public function test_successful_action_creates_one_readable_immutable_project_minute(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $remarks = 'Registering valid project record.';

        $response = $this->postJson('/api/projects/register', $this->registration($planner, $pca, $remarks))->assertCreated();
        $projectId = $response->json('data.project_id');

        $this->assertDatabaseHas('project_minutes', [
            'project_id' => $projectId,
            'performed_by' => $reviewer->user_id,
            'action' => 'project_registered',
            'remarks' => $remarks,
        ]);

        $this->getJson("/api/projects/{$projectId}/minutes")
            ->assertOk()
            ->assertJsonPath('data.total', 1)
            ->assertJsonPath('data.data.0.action_title', 'Project Registered')
            ->assertJsonPath('data.data.0.performer.user_id', $reviewer->user_id)
            ->assertJsonPath('data.data.0.remarks', $remarks);

        $minute = ProjectMinute::query()->firstOrFail();
        $this->getJson("/api/projects/{$projectId}/minutes/{$minute->project_minute_id}")
            ->assertOk()
            ->assertJsonPath('data.project_minute_id', $minute->project_minute_id);
        $this->expectException(LogicException::class);
        $minute->update(['remarks' => 'This update must never succeed.']);
    }

    public function test_failed_business_action_does_not_create_a_project_minute(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $response = $this->postJson('/api/projects/register', $this->registration($planner, $pca, 'Registering project before submission checks.'))->assertCreated();
        $project = Project::query()->findOrFail($response->json('data.project_id'));

        $this->postJson("/api/projects/{$project->project_id}/submit", [
            'remarks' => 'Submitting registration without required documents.',
        ])->assertUnprocessable()->assertJsonValidationErrors('documents');

        $this->assertDatabaseCount('project_minutes', 1);
        $this->assertDatabaseMissing('project_minutes', ['action' => 'project_registration_submitted']);
    }

    public function test_unassigned_user_cannot_read_project_minutes(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $response = $this->postJson('/api/projects/register', $this->registration($planner, $pca, 'Registering private authorized project timeline.'))->assertCreated();

        Sanctum::actingAs($this->roleUser('Project Planner'));
        $this->getJson('/api/projects/'.$response->json('data.project_id').'/minutes')->assertForbidden();
    }

    private function registration(User $planner, User $pca, string $remarks): array
    {
        AnnualPlanProject::query()->firstOrCreate(
            ['reference' => 'MINUTES-PLAN', 'financial_year' => '2026/2027'],
            ['title' => 'Project minutes test annual plan'],
        );

        return [
            'annual_plan_reference' => 'MINUTES-PLAN',
            'name' => 'Minutes test project',
            'project_type' => ProjectType::NewImplementation->value,
            'description' => 'Project used to verify immutable workflow minutes.',
            'category' => 'System',
            'activity_name' => 'Enterprise System Development',
            'budget' => 1000,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'remarks' => $remarks,
        ];
    }

    private function users(): array
    {
        return [$this->roleUser('Project Reviewer'), $this->roleUser('Project Planner'), $this->roleUser('Project Approver')];
    }

    private function roleUser(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole(Role::query()->where('name', $role)->firstOrFail(), $user->user_id, 'active', $role === 'Project Approver' ? 'System' : null);

        return $user;
    }
}
