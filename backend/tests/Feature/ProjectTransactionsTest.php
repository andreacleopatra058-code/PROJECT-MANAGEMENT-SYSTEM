<?php

namespace Tests\Feature;

use App\Enums\ProjectType;
use App\Models\PlanActivity;
use App\Models\ActivityRtm;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\ProjectTransaction;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProjectTransactionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_successful_project_action_creates_a_completed_transaction(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);

        $response = $this->postJson('/api/projects/register', [
            'name' => 'Transaction ledger project',
            'project_type' => ProjectType::NewImplementation->value,
            'category' => 'System',
            'budget' => 1000,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'remarks' => 'Registering project in transaction ledger.',
        ])->assertCreated();

        $this->assertDatabaseHas('project_transactions', [
            'project_id' => $response->json('data.project_id'),
            'action' => 'project_registered',
            'status' => 'completed',
            'performed_by' => $reviewer->user_id,
        ]);

        $transactionId = (int) ProjectTransaction::query()->value('project_transaction_id');
        $this->getJson('/api/projects?phase=registration&project_type=new_implementation')
            ->assertOk()
            ->assertJsonPath('data.total', 1);
        $this->getJson("/api/projects/{$response->json('data.project_id')}/transactions?operation=create&subject_type=project&subject_id={$response->json('data.project_id')}")
            ->assertOk()
            ->assertJsonPath('data.total', 1);
        $this->getJson("/api/projects/{$response->json('data.project_id')}/transactions/{$transactionId}")
            ->assertOk()
            ->assertJsonPath('data.project_transaction_id', $transactionId);
        $this->getJson("/api/projects/{$response->json('data.project_id')}/transactions/summary")
            ->assertOk()
            ->assertJsonPath('data.completed', 1)
            ->assertJsonPath('data.pending', 0);
    }

    public function test_approved_activity_update_remains_pending_until_reviewer_approves_it(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'planning', 'planning', 'approved', 'draft');
        $activity = PlanActivity::query()->create([
            'project_id' => $project->project_id,
            'name' => 'Official activity',
            'deliverable' => 'Official deliverable',
            'planned_start_date' => now()->toDateString(),
            'planned_end_date' => now()->addDay()->toDateString(),
            'responsible_user_id' => $planner->user_id,
            'created_by' => $planner->user_id,
        ]);
        ActivityRtm::query()->create(['project_id' => $project->project_id, 'plan_activity_id' => $activity->plan_activity_id, 'status' => 'approved']);

        Sanctum::actingAs($planner);
        $response = $this->putJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$activity->plan_activity_id}", [
            'deliverable' => 'Proposed revised deliverable',
            'remarks' => 'Proposing a revised approved activity deliverable.',
        ])->assertStatus(202)->assertJsonPath('data.status', 'pending');

        $this->assertSame('Official deliverable', $activity->fresh()->deliverable);
        $this->getJson("/api/projects/{$project->project_id}/implementation-plan?status=not_started&responsible_user_id={$planner->user_id}&is_key_deliverable=0&include_pending=1")
            ->assertOk()
            ->assertJsonPath('data.activities.0.plan_activity_id', $activity->plan_activity_id)
            ->assertJsonPath('data.pending_changes.0.project_transaction_id', $response->json('data.project_transaction_id'));

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/transactions/{$response->json('data.project_transaction_id')}/approve", [
            'remarks' => 'Approving the proposed activity structural update.',
        ])->assertOk()->assertJsonPath('data.status', 'approved');

        $this->assertSame('Proposed revised deliverable', $activity->fresh()->deliverable);
        $this->assertSame('approved', $project->fresh()->implementation_plan_status->value);
    }

    public function test_approved_requirement_update_remains_pending_when_returned(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'execution', 'ongoing', 'approved', 'approved');
        $activity = PlanActivity::query()->create([
            'project_id' => $project->project_id,
            'name' => 'RTM parent activity',
            'deliverable' => 'Approved requirements',
            'planned_start_date' => now()->subMonth()->toDateString(),
            'planned_end_date' => now()->addMonth()->toDateString(),
            'responsible_user_id' => $planner->user_id,
            'created_by' => $planner->user_id,
        ]);
        ActivityRtm::query()->create(['project_id' => $project->project_id, 'plan_activity_id' => $activity->plan_activity_id, 'status' => 'approved']);
        $requirement = ProjectRequirement::query()->create([
            'project_id' => $project->project_id,
            'plan_activity_id' => $activity->plan_activity_id,
            'reference' => 'SRS-FR-001',
            'description' => 'Official approved requirement.',
            'planned_start_date' => now()->subWeek()->toDateString(),
            'planned_end_date' => now()->addWeek()->toDateString(),
            'status' => 'not_started',
            'review_status' => 'approved',
        ]);

        Sanctum::actingAs($planner);
        $response = $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}", [
            'description' => 'Unapproved proposed requirement.',
            'remarks' => 'Proposing a change to approved requirement.',
        ])->assertStatus(202)->assertJsonPath('data.status', 'pending');

        $this->getJson("/api/projects/{$project->project_id}/rtm?requirement_status=not_started&review_status=approved&reference=SRS-FR")
            ->assertOk()
            ->assertJsonPath('data.requirements.0.project_requirement_id', $requirement->project_requirement_id)
            ->assertJsonPath('data.pending_changes.0.project_transaction_id', $response->json('data.project_transaction_id'));

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/transactions/{$response->json('data.project_transaction_id')}/return", [
            'remarks' => 'Returning this proposed requirement change for revision.',
        ])->assertOk()->assertJsonPath('data.status', 'returned');

        $this->assertSame('Official approved requirement.', $requirement->fresh()->description);
        $this->assertSame('approved', $project->fresh()->rtm_status->value);
    }

    public function test_archived_project_is_rejected_before_remarks_validation(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'archived', 'closed', 'approved', 'approved');
        $project->update(['archived_at' => now(), 'closed_at' => now()]);

        Sanctum::actingAs($planner);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'reference' => 'SRS-CLOSED-001',
            'description' => 'This change must be rejected.',
        ])->assertForbidden()->assertJsonPath('message', 'Archived projects are immutable.');
    }

    private function project(User $reviewer, User $planner, User $pca, string $phase, string $status, string $planStatus, string $rtmStatus): Project
    {
        return Project::query()->create([
            'name' => 'Transaction test '.fake()->uuid(),
            'project_type' => ProjectType::NewImplementation,
            'category' => 'System',
            'budget' => 1000,
            'phase' => $phase,
            'status' => $status,
            'implementation_plan_status' => $planStatus,
            'rtm_status' => $rtmStatus,
            'reviewer_id' => $reviewer->user_id,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'created_by' => $reviewer->user_id,
            'updated_by' => $reviewer->user_id,
        ]);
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
