<?php

namespace Tests\Feature;

use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\ProjectDocument;
use App\Models\ProjectRequirement;
use App\Models\Role;
use App\Models\User;
use App\Services\ProjectWorkflowService;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WorkflowGapEndpointsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_plan_must_be_submitted_before_review_and_returned_plan_can_be_resubmitted(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'planning', 'not_started');
        $activity = $this->activity($project, $planner);

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/approve", ['remarks' => 'Attempting approval before plan submission.'])
            ->assertUnprocessable();

        Sanctum::actingAs($planner);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/submit", [
            'remarks' => 'Implementation plan is ready for review.',
        ])->assertOk()
            ->assertJsonPath('data.implementation_plan_status', 'under_review')
            ->assertJsonPath('data.plan_submitted_by', $planner->user_id);

        $this->putJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$activity->plan_activity_id}", [
            'name' => 'Forbidden review-time edit',
            'remarks' => 'Attempting an edit during review.',
        ])->assertUnprocessable();

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/return", [
            'remarks' => 'Please clarify the planned deliverable.',
        ])->assertOk();
        $this->assertDatabaseHas('projects', ['project_id' => $project->project_id, 'implementation_plan_status' => 'returned']);

        Sanctum::actingAs($planner);
        $this->putJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$activity->plan_activity_id}", [
            'deliverable' => 'Clarified and measurable deliverable',
            'remarks' => 'Clarified the requested activity deliverable.',
        ])->assertOk();
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/submit", ['remarks' => 'Resubmitting the corrected implementation plan.'])
            ->assertOk()
            ->assertJsonPath('data.implementation_plan_status', 'under_review');

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/approve", [
            'remarks' => 'Implementation plan is approved for execution.',
        ])->assertCreated();
        $this->assertDatabaseHas('projects', ['project_id' => $project->project_id, 'implementation_plan_status' => 'approved']);
    }

    public function test_planner_can_update_or_delete_only_pending_requirements(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'planning', 'planning');
        Sanctum::actingAs($planner);

        $requirement = $this->createRequirement($project, 'REQ-EDIT-001');
        $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}", [
            'reference' => 'REQ-EDIT-002',
            'description' => 'Updated requirement description.',
            'remarks' => 'Updating the pending requirement description.',
        ])->assertOk()
            ->assertJsonPath('data.reference', 'REQ-EDIT-002');

        $disposable = $this->createRequirement($project, 'REQ-DELETE-001');
        $this->deleteJson("/api/projects/{$project->project_id}/rtm/requirements/{$disposable->project_requirement_id}", ['remarks' => 'Removing this unnecessary pending requirement.'])
            ->assertOk();
        $this->assertDatabaseMissing('project_requirements', ['project_requirement_id' => $disposable->project_requirement_id]);

        $project->update(['phase' => 'execution', 'status' => 'ongoing']);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $requirement->plan_activity_id,
            'reference' => 'REQ-LATE-001',
            'description' => 'An invalid direct Execution-phase requirement.',
            'planned_start_date' => $requirement->planned_start_date->toDateString(),
            'planned_end_date' => $requirement->planned_end_date->toDateString(),
            'remarks' => 'Attempting direct RTM preparation during execution.',
        ])->assertUnprocessable();
    }

    public function test_requirement_progress_records_dates_and_immutable_remark_history(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'planning', 'planning');
        Sanctum::actingAs($planner);
        $requirement = $this->createRequirement($project, 'REQ-PROGRESS-001');
        $project->update(['phase' => 'execution', 'status' => 'ongoing']);
        $startDate = now()->subDay()->toDateString();
        $endDate = now()->toDateString();

        $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/progress", [
            'actual_start_date' => $startDate,
            'remarks' => 'Requirement implementation work has started.',
        ])->assertOk()
            ->assertJsonPath('data.status', 'ongoing');

        $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/progress", [
            'actual_end_date' => $endDate,
            'remarks' => 'Requirement implementation work is completed.',
        ])->assertOk()
            ->assertJsonPath('data.status', 'completed');

        $this->assertDatabaseHas('project_requirements', [
            'project_requirement_id' => $requirement->project_requirement_id,
            'actual_start_date' => $startDate,
            'actual_end_date' => $endDate,
        ]);

        $this->getJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/remarks")
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonFragment(['remarks' => 'Adding requirement for workflow verification testing.'])
            ->assertJsonFragment(['remarks' => 'Requirement implementation work has started.'])
            ->assertJsonFragment(['remarks' => 'Requirement implementation work is completed.']);
    }

    public function test_reviewer_can_return_latest_execution_activity_document_only(): void
    {
        Storage::fake('local');
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'execution', 'ongoing');
        $activity = $this->activity($project, $planner);
        Sanctum::actingAs($planner);

        $response = $this->postJson("/api/projects/{$project->project_id}/documents", [
            'type' => 'activity_deliverable',
            'plan_activity_id' => $activity->plan_activity_id,
            'file' => UploadedFile::fake()->create('execution-evidence.pdf', 20, 'application/pdf'),
            'remarks' => 'Uploading execution evidence for this activity.',
        ])->assertCreated();
        $documentId = $response->json('data.project_document_id');

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/closure/documents/{$documentId}/review", [
            'decision' => 'returned',
            'remarks' => 'Testing the incorrect document review endpoint.',
        ])->assertUnprocessable();

        $this->postJson("/api/projects/{$project->project_id}/execution/documents/{$documentId}/review", [
            'decision' => 'returned',
        ])->assertUnprocessable()->assertJsonValidationErrors('remarks');

        $this->postJson("/api/projects/{$project->project_id}/execution/documents/{$documentId}/review", [
            'decision' => 'returned',
            'remarks' => 'Please provide signed acceptance evidence documentation.',
        ])->assertOk()
            ->assertJsonPath('data.review_status', 'returned')
            ->assertJsonPath('data.review_remarks', 'Please provide signed acceptance evidence documentation.');
    }

    public function test_execution_gate_requires_a_plan_deliverable_for_each_key_activity(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca, 'planning', 'planning');
        $activity = $this->activity($project, $planner);

        ProjectDocument::query()->create([
            'project_id' => $project->project_id,
            'plan_activity_id' => $activity->plan_activity_id,
            'type' => 'supporting_document',
            'name' => 'supporting.pdf',
            'path' => 'projects/testing/supporting.pdf',
            'version' => 1,
            'uploaded_by' => $planner->user_id,
        ]);

        $this->assertFalse(app(ProjectWorkflowService::class)->executionGate($project)['keyDeliverables']);

        ProjectDocument::query()->create([
            'project_id' => $project->project_id,
            'plan_activity_id' => $activity->plan_activity_id,
            'type' => 'plan_deliverable',
            'name' => 'deliverable.pdf',
            'path' => 'projects/testing/deliverable.pdf',
            'version' => 1,
            'uploaded_by' => $planner->user_id,
        ]);

        $this->assertTrue(app(ProjectWorkflowService::class)->executionGate($project->fresh())['keyDeliverables']);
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

    private function project(User $reviewer, User $planner, User $pca, string $phase, string $status): Project
    {
        return Project::query()->create([
            'name' => 'Workflow gap test '.fake()->uuid(),
            'category' => 'System',
            'budget' => 1000,
            'phase' => $phase,
            'status' => $status,
            'reviewer_id' => $reviewer->user_id,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'created_by' => $reviewer->user_id,
            'updated_by' => $reviewer->user_id,
        ]);
    }

    private function activity(Project $project, User $planner): PlanActivity
    {
        return PlanActivity::query()->create([
            'project_id' => $project->project_id,
            'name' => 'Implement workflow',
            'deliverable' => 'Verified workflow',
            'planned_start_date' => now()->subDays(2)->toDateString(),
            'planned_end_date' => now()->addDays(2)->toDateString(),
            'responsible_user_id' => $planner->user_id,
            'is_key_deliverable' => true,
            'created_by' => $planner->user_id,
        ]);
    }

    private function createRequirement(Project $project, string $reference): ProjectRequirement
    {
        $activity = $project->activities()->first() ?? $this->activity($project, User::query()->findOrFail($project->planner_id));
        $response = $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $activity->plan_activity_id,
            'reference' => $reference,
            'description' => 'Requirement used to verify the workflow API.',
            'planned_start_date' => $activity->planned_start_date->toDateString(),
            'planned_end_date' => $activity->planned_end_date->toDateString(),
            'remarks' => 'Adding requirement for workflow verification testing.',
        ])->assertCreated();

        return ProjectRequirement::query()->findOrFail($response->json('data.project_requirement_id'));
    }
}
