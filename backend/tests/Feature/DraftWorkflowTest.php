<?php

namespace Tests\Feature;

use App\Models\AnnualPlanProject;
use App\Models\Project;
use App\Models\ProjectDocument;
use App\Models\ProjectMinute;
use App\Models\ProjectTransaction;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DraftWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_registration_draft_can_be_incomplete_but_submission_cannot(): void
    {
        $reviewer = $this->roleUser('Project Reviewer');
        Sanctum::actingAs($reviewer);

        $response = $this->postJson('/api/projects/register', [
            'name' => 'Partially prepared project',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'draft');

        $project = Project::query()->findOrFail($response->json('data.project_id'));
        $this->assertNull($project->category);
        $this->assertSame('new_implementation', $project->project_type->value);
        $this->assertNull($project->budget);

        $this->postJson("/api/projects/{$project->project_id}/submit", [
            'remarks' => 'Submitting an incomplete registration for validation.',
        ])->assertUnprocessable()->assertJsonValidationErrors('registration');
    }

    public function test_supplied_draft_values_are_still_validated(): void
    {
        Sanctum::actingAs($this->roleUser('Project Reviewer'));

        $this->postJson('/api/projects/register', [
            'category' => 'Unsupported',
            'budget' => -1,
        ])->assertUnprocessable()->assertJsonValidationErrors(['category', 'budget']);
    }

    public function test_incomplete_activity_and_requirement_drafts_are_blocked_at_submission_gates(): void
    {
        $reviewer = $this->roleUser('Project Reviewer');
        $planner = $this->roleUser('Project Planner');
        $pca = $this->roleUser('Project Approver', 'System');
        AnnualPlanProject::query()->create(['reference' => 'PLAN-2026', 'financial_year' => '2026/2027', 'title' => 'Annual plan for testing drafts']);
        $project = Project::query()->create([
            'annual_plan_reference' => 'PLAN-2026', 'name' => 'Draft workflow project', 'project_type' => 'new_implementation',
            'description' => 'A complete registration used to test incomplete workflow drafts.', 'category' => 'System', 'activity_name' => 'System Development',
            'budget' => 1000, 'phase' => 'planning', 'status' => 'not_started', 'reviewer_id' => $reviewer->user_id,
            'planner_id' => $planner->user_id, 'pca_id' => $pca->user_id, 'created_by' => $reviewer->user_id, 'updated_by' => $reviewer->user_id,
        ]);

        Sanctum::actingAs($planner);
        $activity = $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities", [
            'name' => 'Incomplete activity',
        ])->assertCreated()->json('data');

        $planResponse = $this->postJson("/api/projects/{$project->project_id}/implementation-plan/submit", [
            'remarks' => 'Submitting an incomplete plan for validation.',
        ]);
        $planResponse->assertUnprocessable()->assertJsonValidationErrors('activities');

        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $activity['plan_activity_id'],
            'reference' => 'REQ-DRAFT-1',
        ])->assertCreated();

        $rtmResponse = $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$activity['plan_activity_id']}/rtm/submit", [
            'remarks' => 'Submitting an incomplete RTM for validation.',
        ]);
        $rtmResponse->assertUnprocessable()->assertJsonValidationErrors('requirements');
    }

    public function test_initiating_reviewer_can_delete_a_registration_draft_and_its_files(): void
    {
        Storage::fake('local');
        $reviewer = $this->roleUser('Project Reviewer');
        $project = Project::query()->create([
            'name' => 'Duplicate draft',
            'phase' => 'registration',
            'status' => 'draft',
            'reviewer_id' => $reviewer->user_id,
            'created_by' => $reviewer->user_id,
            'updated_by' => $reviewer->user_id,
        ]);
        $path = "projects/{$project->project_id}/duplicate.pdf";
        Storage::disk('local')->put($path, 'draft document');
        ProjectDocument::query()->create([
            'project_id' => $project->project_id,
            'type' => 'concept_note',
            'name' => 'duplicate.pdf',
            'path' => $path,
            'uploaded_by' => $reviewer->user_id,
        ]);
        ProjectMinute::query()->create([
            'project_id' => $project->project_id,
            'performed_by' => $reviewer->user_id,
            'action' => 'project_registered',
            'action_title' => 'Project Registered',
            'module' => 'registration',
            'remarks' => 'This duplicate project draft was initially created.',
            'subject_type' => 'project',
            'subject_id' => $project->project_id,
        ]);
        ProjectTransaction::query()->create([
            'project_id' => $project->project_id,
            'performed_by' => $reviewer->user_id,
            'module' => 'registration',
            'action' => 'project_registered',
            'operation' => 'create',
            'status' => 'completed',
            'subject_type' => 'project',
            'subject_id' => $project->project_id,
            'remarks' => 'This duplicate project draft was initially created.',
        ]);

        Sanctum::actingAs($reviewer);
        $this->deleteJson("/api/projects/{$project->project_id}", [
            'remarks' => 'Removing an accidentally duplicated registration draft.',
        ])->assertOk()
            ->assertJsonPath('message', 'Project draft deleted');

        $this->assertDatabaseMissing('projects', ['project_id' => $project->project_id]);
        $this->assertDatabaseMissing('project_documents', ['project_id' => $project->project_id]);
        $this->assertDatabaseMissing('project_minutes', ['project_id' => $project->project_id]);
        $this->assertDatabaseMissing('project_transactions', ['project_id' => $project->project_id]);
        $this->assertDatabaseHas('audit_logs', [
            'project_id' => null,
            'object_id' => $project->project_id,
            'action' => 'delete_registration_draft',
        ]);
        Storage::disk('local')->assertMissing($path);
    }

    public function test_project_deletion_rejects_non_drafts_and_other_reviewers(): void
    {
        $owner = $this->roleUser('Project Reviewer');
        $otherReviewer = $this->roleUser('Project Reviewer');
        $draft = Project::query()->create([
            'name' => 'Owned draft', 'phase' => 'registration', 'status' => 'draft',
            'reviewer_id' => $owner->user_id, 'created_by' => $owner->user_id, 'updated_by' => $owner->user_id,
        ]);

        Sanctum::actingAs($otherReviewer);
        $this->deleteJson("/api/projects/{$draft->project_id}", [
            'remarks' => 'Attempting to remove another reviewer project draft.',
        ])->assertForbidden();

        $draft->update(['phase' => 'planning', 'status' => 'not_started']);
        Sanctum::actingAs($owner);
        $this->deleteJson("/api/projects/{$draft->project_id}", [
            'remarks' => 'Attempting to remove a submitted project record.',
        ])->assertUnprocessable();

        $this->assertDatabaseHas('projects', ['project_id' => $draft->project_id]);
    }

    private function roleUser(string $roleName, ?string $category = null): User
    {
        $user = User::factory()->create();
        $role = Role::query()->where('name', $roleName)->firstOrFail();
        $user->assignRole($role, $user->user_id, 'active', $category);

        return $user;
    }
}
