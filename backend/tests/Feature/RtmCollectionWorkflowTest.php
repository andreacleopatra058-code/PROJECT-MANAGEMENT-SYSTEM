<?php

namespace Tests\Feature;

use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\ProjectApproval;
use App\Models\ProjectRequirement;
use App\Models\RequirementRemarkHistory;
use App\Models\RequirementTest;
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

class RtmCollectionWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_rtm_endpoint_returns_the_complete_normalized_matrix(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        $activity = $this->activity($project);
        $requirement = ProjectRequirement::query()->create([
            'project_id' => $project->project_id,
            'plan_activity_id' => $activity->plan_activity_id,
            'reference' => 'SRS-FR-001',
            'description' => 'The system shall provide an RTM collection.',
            'planned_start_date' => $activity->planned_start_date,
            'planned_end_date' => $activity->planned_end_date,
            'status' => 'completed',
            'review_status' => 'approved',
            'actual_start_date' => now()->subDays(2)->toDateString(),
            'actual_end_date' => now()->subDay()->toDateString(),
            'remarks' => 'Requirement completed.',
        ]);
        RequirementRemarkHistory::query()->create([
            'project_requirement_id' => $requirement->project_requirement_id,
            'remarks' => 'Requirement completed.',
            'created_by' => $planner->user_id,
        ]);
        foreach (['FAT', 'SAT', 'UAT'] as $type) {
            RequirementTest::query()->create([
                'project_requirement_id' => $requirement->project_requirement_id,
                'type' => $type,
                'result' => 'pass',
                'tested_at' => now()->subDay()->toDateString(),
                'tested_by' => $planner->user_id,
                'evidence_path' => "evidence/{$type}.pdf",
                'evidence_name' => "{$type}.pdf",
                'evidence_mime' => 'application/pdf',
                'finalized_at' => $type === 'UAT' ? now() : null,
                'finalized_by' => $type === 'UAT' ? $reviewer->user_id : null,
            ]);
        }

        Sanctum::actingAs($planner);
        $this->getJson("/api/projects/{$project->project_id}/rtm")
            ->assertOk()
            ->assertJsonPath('data.rtm.status', 'draft')
            ->assertJsonPath('data.summary.total_requirements', 1)
            ->assertJsonPath('data.summary.fully_traced', 1)
            ->assertJsonPath('data.summary.closure_ready', true)
            ->assertJsonPath('data.requirements.0.reference', 'SRS-FR-001')
            ->assertJsonPath('data.requirements.0.plan_activity_id', $activity->plan_activity_id)
            ->assertJsonPath('data.requirements.0.activity.name', 'RTM parent activity')
            ->assertJsonPath('data.requirements.0.planned_start_date', $activity->planned_start_date->toDateString())
            ->assertJsonPath('data.requirements.0.tests.uat.finalized_by', $reviewer->user_id)
            ->assertJsonPath('data.requirements.0.tests.fat.has_evidence', true)
            ->assertJsonMissingPath('data.requirements.0.tests.fat.evidence_path')
            ->assertJsonCount(1, 'data.requirements.0.remark_history');
    }

    public function test_requirements_are_scoped_to_activities_and_must_fit_their_schedules(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        $firstActivity = $this->activity($project);
        $secondActivity = PlanActivity::query()->create([
            'project_id' => $project->project_id,
            'name' => 'Second RTM parent activity',
            'deliverable' => 'Second set of requirements implemented',
            'planned_start_date' => now()->addMonth()->toDateString(),
            'planned_end_date' => now()->addMonths(2)->toDateString(),
            'responsible_user_id' => $planner->user_id,
            'created_by' => $planner->user_id,
        ]);
        Sanctum::actingAs($planner);

        $first = $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $firstActivity->plan_activity_id,
            'reference' => 'SHARED-001',
            'description' => 'First activity requirement.',
            'planned_start_date' => $firstActivity->planned_start_date->toDateString(),
            'planned_end_date' => $firstActivity->planned_end_date->toDateString(),
            'remarks' => 'Creating the first activity requirement.',
        ])->assertCreated();

        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $firstActivity->plan_activity_id,
            'reference' => 'shared-001',
            'description' => 'Duplicate reference in the same activity.',
            'planned_start_date' => $firstActivity->planned_start_date->toDateString(),
            'planned_end_date' => $firstActivity->planned_end_date->toDateString(),
            'remarks' => 'Attempting a duplicate activity requirement.',
        ])->assertUnprocessable()->assertJsonValidationErrors('reference');

        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $secondActivity->plan_activity_id,
            'reference' => 'SHARED-001',
            'description' => 'The same reference in a different activity.',
            'planned_start_date' => $secondActivity->planned_start_date->toDateString(),
            'planned_end_date' => $secondActivity->planned_end_date->toDateString(),
            'remarks' => 'Creating requirement under another activity.',
        ])->assertCreated();

        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $firstActivity->plan_activity_id,
            'reference' => 'OUTSIDE-001',
            'description' => 'Requirement outside its activity schedule.',
            'planned_start_date' => $firstActivity->planned_start_date->subDay()->toDateString(),
            'planned_end_date' => $firstActivity->planned_end_date->toDateString(),
            'remarks' => 'Testing the activity schedule boundary rule.',
        ])->assertUnprocessable()->assertJsonValidationErrors('planned_dates');

        $requirementId = $first->json('data.project_requirement_id');
        $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirementId}", [
            'actual_start_date' => now()->toDateString(),
            'remarks' => 'Actual dates cannot be entered during planning.',
        ])->assertUnprocessable()->assertJsonValidationErrors('actual_start_date');

        $this->putJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$firstActivity->plan_activity_id}", [
            'planned_end_date' => $firstActivity->planned_end_date->subDay()->toDateString(),
            'remarks' => 'Attempting to shrink the parent activity schedule.',
        ])->assertUnprocessable()->assertJsonValidationErrors('planned_dates');
    }

    public function test_requirement_remarks_and_srs_documents_are_returned_in_the_rtm(): void
    {
        Storage::fake('local');
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        Sanctum::actingAs($planner);
        $requirement = $this->createRequirement($project, 'SRS-DOC-001');

        $this->postJson("/api/projects/{$project->project_id}/documents", [
            'type' => 'srs',
            'file' => UploadedFile::fake()->create('orphan-srs.pdf', 20, 'application/pdf'),
            'remarks' => 'Attempting an SRS upload without its requirement.',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('project_requirement_id')
            ->assertJsonPath('errors.project_requirement_id.0', 'Create the requirement successfully before uploading its SRS document.');

        $this->postJson("/api/projects/{$project->project_id}/documents", [
            'type' => 'srs',
            'project_requirement_id' => $requirement->project_requirement_id,
            'file' => UploadedFile::fake()->create('requirement-srs.pdf', 20, 'application/pdf'),
            'remarks' => 'Uploading the requirement specification document.',
        ])->assertCreated()
            ->assertJsonPath('data.plan_activity_id', $requirement->plan_activity_id)
            ->assertJsonPath('data.project_requirement_id', $requirement->project_requirement_id);

        $this->assertDatabaseHas('requirement_remark_history', [
            'project_requirement_id' => $requirement->project_requirement_id,
            'remarks' => 'Adding requirement to complete project RTM.',
        ]);
        $this->getJson("/api/projects/{$project->project_id}/rtm")
            ->assertOk()
            ->assertJsonPath('data.requirements.0.documents.0.type', 'srs')
            ->assertJsonPath('data.requirements.0.documents.0.name', 'requirement-srs.pdf');
    }

    public function test_complete_rtm_can_be_submitted_returned_revised_resubmitted_and_approved(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        Sanctum::actingAs($planner);

        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", ['remarks' => 'Submitting the empty RTM for review.'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('requirements');

        $requirement = $this->createRequirement($project, 'SRS-FR-001');
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", [
            'remarks' => 'Complete RTM is ready for review.',
        ])->assertOk()
            ->assertJsonPath('data.rtm.status', 'under_review')
            ->assertJsonPath('data.summary.total_requirements', 1);

        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'reference' => 'SRS-FR-002',
            'description' => 'Review-time addition.',
            'remarks' => 'Attempting requirement addition during review.',
        ])->assertUnprocessable()->assertJsonValidationErrors('plan_activity_id');
        $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}", [
            'description' => 'Review-time edit.',
            'remarks' => 'Attempting requirement changes during review.',
        ])->assertUnprocessable()->assertJsonValidationErrors('rtm');

        Sanctum::actingAs($reviewer);
        $this->getJson('/api/notifications')->assertOk()->assertJsonFragment([
            'id' => "rtm-review-{$project->project_id}",
            'type' => 'rtm_review_pending',
            'action_url' => "/api/projects/{$project->project_id}/rtm",
        ]);
        $this->postJson("/api/projects/{$project->project_id}/rtm/approve", [
            'remarks' => 'Attempting whole RTM approval before individual review.',
        ])->assertUnprocessable()->assertJsonValidationErrors('requirements');
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/review", [
            'decision' => 'rejected',
            'remarks' => 'The requirement description must be clarified first.',
        ])->assertOk()
            ->assertJsonPath('data.review_status', 'rejected')
            ->assertJsonPath('data.activity.plan_activity_id', $requirement->plan_activity_id)
            ->assertJsonFragment(['remarks' => 'The requirement description must be clarified first.']);
        $this->postJson("/api/projects/{$project->project_id}/rtm/approve", [
            'remarks' => 'Attempting whole RTM approval with a rejected requirement.',
        ])->assertUnprocessable()->assertJsonValidationErrors('requirements');
        $this->postJson("/api/projects/{$project->project_id}/rtm/return")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('remarks');
        $this->postJson("/api/projects/{$project->project_id}/rtm/return", [
            'remarks' => 'Please clarify the first requirement description.',
        ])->assertOk()->assertJsonPath('data.rtm.status', 'returned');

        Sanctum::actingAs($planner);
        $this->getJson('/api/notifications')->assertOk()->assertJsonFragment([
            'id' => "rtm-returned-{$project->project_id}",
            'type' => 'rtm_returned',
        ]);
        $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}", [
            'description' => 'Clarified requirement.',
            'remarks' => 'Clarified the returned requirement description.',
        ])->assertOk()->assertJsonPath('data.review_status', 'pending');
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", ['remarks' => 'Resubmitting the corrected RTM for review.'])->assertOk();

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/review", [
            'decision' => 'approved',
            'remarks' => 'The clarified requirement is individually approved.',
        ])->assertOk()->assertJsonPath('data.review_status', 'approved');
        $this->assertSame('under_review', $project->fresh()->rtm_status->value);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$requirement->plan_activity_id}/rtm/approve", [
            'remarks' => 'Every requirement is approved for this activity.',
        ])->assertOk();
        $this->assertSame('approved', $project->fresh()->rtm_status->value);
        $this->assertDatabaseHas('project_approvals', [
            'project_id' => $project->project_id,
            'type' => 'rtm',
            'decision' => 'approved',
        ]);
    }

    public function test_resubmitting_a_returned_rtm_resets_rejected_requirements_to_pending(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        Sanctum::actingAs($planner);
        $requirement = $this->createRequirement($project, 'SRS-RESET-001');
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", [
            'remarks' => 'Submitting the RTM for individual requirement review.',
        ])->assertOk();

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/review", [
            'decision' => 'rejected',
            'remarks' => 'The requirement needs another review cycle.',
        ])->assertOk();
        $this->postJson("/api/projects/{$project->project_id}/rtm/return", [
            'remarks' => 'Returning the RTM for another submission cycle.',
        ])->assertOk();

        Sanctum::actingAs($planner);
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", [
            'remarks' => 'Resubmitting the returned RTM for fresh review.',
        ])->assertOk()
            ->assertJsonPath('data.requirements.0.review_status', 'pending')
            ->assertJsonPath('data.requirements.0.review_remarks', null)
            ->assertJsonPath('data.summary.review_pending', 1);
    }

    public function test_changing_an_approved_rtm_creates_a_pending_transaction_without_changing_the_official_requirement(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        Sanctum::actingAs($planner);
        $requirement = $this->createRequirement($project, 'SRS-FR-001');
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", ['remarks' => 'Submitting complete RTM for formal review.'])->assertOk();

        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/review", [
            'decision' => 'approved',
            'remarks' => 'The requirement is individually approved for implementation.',
        ])->assertOk();
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$requirement->plan_activity_id}/rtm/approve", [
            'remarks' => 'Every requirement is approved for this activity.',
        ])->assertOk();
        $this->assertSame('approved', $project->fresh()->rtm_status->value);

        Sanctum::actingAs($planner);
        $response = $this->putJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}", [
            'description' => 'Material change after approval.',
            'remarks' => 'Updating requirement after RTM approval.',
        ])->assertStatus(202)->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('projects', [
            'project_id' => $project->project_id,
            'rtm_status' => 'approved',
        ]);
        $this->assertDatabaseHas('project_approvals', [
            'project_id' => $project->project_id,
            'type' => 'rtm',
            'decision' => 'approved',
            'invalidated_at' => null,
        ]);
        $this->assertSame('Requirement included in the complete RTM.', $requirement->fresh()->description);
        $this->assertDatabaseHas('project_transactions', [
            'project_transaction_id' => $response->json('data.project_transaction_id'),
            'status' => 'pending',
            'operation' => 'update',
        ]);
    }

    public function test_activity_rtms_require_explicit_approval_and_gate_recommendations(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        $project->update(['implementation_plan_status' => 'approved']);
        Sanctum::actingAs($planner);
        $first = $this->createRequirement($project, 'FIRST');
        $secondActivity = $this->activity($project)->replicate();
        $secondActivity->name = 'Second activity';
        $secondActivity->save();

        Sanctum::actingAs($pca);
        $this->postJson("/api/projects/{$project->project_id}/recommendation", ['category' => 'DICT', 'remarks' => 'This activity is ready for review.'])->assertUnprocessable();
        Sanctum::actingAs($planner);
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", ['plan_activity_id' => $first->plan_activity_id, 'remarks' => 'This activity is ready for review.'])->assertOk();
        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$first->project_requirement_id}/review", ['decision' => 'approved', 'remarks' => 'This activity is ready for review.'])->assertOk();
        $this->assertDatabaseHas('activity_rtms', ['plan_activity_id' => $first->plan_activity_id, 'status' => 'under_review']);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$first->plan_activity_id}/rtm/approve", ['remarks' => 'Every requirement is approved for this activity.'])->assertOk();
        $this->assertSame('draft', $project->fresh()->rtm_status->value);
        $this->assertFalse(app(ProjectWorkflowService::class)->executionGate($project->fresh())['rtmApproved']);

        Sanctum::actingAs($planner);
        $second = $first->replicate();
        $second->plan_activity_id = $secondActivity->plan_activity_id;
        $second->reference = 'SECOND';
        $second->review_status = 'pending';
        $second->save();
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", ['plan_activity_id' => $secondActivity->plan_activity_id, 'remarks' => 'This activity is ready for review.'])->assertOk();
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", ['remarks' => 'This activity is ready for review.'])->assertUnprocessable();
        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$first->project_requirement_id}/review", ['decision' => 'rejected', 'remarks' => 'This activity is ready for review.'])->assertUnprocessable();
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$second->project_requirement_id}/review", ['decision' => 'approved', 'remarks' => 'This activity is ready for review.'])->assertOk();
        $this->assertDatabaseHas('activity_rtms', ['plan_activity_id' => $secondActivity->plan_activity_id, 'status' => 'under_review']);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$secondActivity->plan_activity_id}/rtm/approve", ['remarks' => 'Every requirement is approved for this activity.'])->assertOk();
        $this->assertSame('approved', $project->fresh()->rtm_status->value);
        $this->assertSame('approved', $first->fresh()->review_status);
        $this->assertTrue(app(ProjectWorkflowService::class)->executionGate($project->fresh())['rtmApproved']);
        $this->assertDatabaseHas('project_approvals', ['project_id' => $project->project_id, 'type' => 'rtm', 'decision' => 'approved']);
        Sanctum::actingAs($pca);
        $this->postJson("/api/projects/{$project->project_id}/recommendation", ['category' => 'DICT', 'remarks' => 'This activity is ready for review.'])->assertCreated();
    }

    public function test_empty_and_partially_covered_projects_cannot_pass_the_gate_even_with_legacy_approval(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        $project->update(['rtm_status' => 'approved']);
        ProjectApproval::query()->create(['project_id' => $project->project_id, 'type' => 'rtm', 'decision' => 'approved', 'remarks' => 'This activity is ready for review.', 'actor_id' => $reviewer->user_id]);
        $this->assertFalse(app(ProjectWorkflowService::class)->executionGate($project)['rtmApproved']);
        $this->activity($project);
        $this->assertFalse(app(ProjectWorkflowService::class)->executionGate($project)['rtmApproved']);
    }

    public function test_activity_rtm_submissions_are_independent_and_return_history_is_preserved(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $project = $this->project($reviewer, $planner, $pca);
        Sanctum::actingAs($planner);
        $first = $this->createRequirement($project, 'FIRST');
        $activity = $this->activity($project)->replicate();
        $activity->name = 'Another activity';
        $activity->save();
        $second = $first->replicate();
        $second->reference = 'SECOND';
        $second->plan_activity_id = $activity->plan_activity_id;
        $second->save();
        $remarks = ['remarks' => 'Please review this activity RTM.'];
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", $remarks)->assertUnprocessable()->assertJsonValidationErrors('plan_activity_id');
        $otherProject = $this->project($reviewer, $planner, $pca);
        $foreignActivity = $this->activity($otherProject);
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", $remarks + ['plan_activity_id' => $foreignActivity->plan_activity_id])->assertUnprocessable();
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", $remarks + ['plan_activity_id' => $first->plan_activity_id])->assertOk();
        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$first->project_requirement_id}/review", $remarks + ['decision' => 'rejected'])->assertOk();
        $this->postJson("/api/projects/{$project->project_id}/rtm/return", $remarks)->assertOk();
        Sanctum::actingAs($planner);
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", $remarks + ['plan_activity_id' => $second->plan_activity_id])->assertOk();
        $this->postJson("/api/projects/{$project->project_id}/rtm/submit", $remarks)->assertOk()
            ->assertJsonPath('data.rtm.activities.0.plan_activity_id', $first->plan_activity_id)
            ->assertJsonPath('data.rtm.activities.0.status', 'under_review');
        $this->assertSame('pending', $first->fresh()->review_status);
        Sanctum::actingAs($reviewer);
        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$first->project_requirement_id}/review", $remarks + ['decision' => 'approved'])->assertOk();
        $this->assertDatabaseHas('activity_rtms', ['plan_activity_id' => $first->plan_activity_id, 'status' => 'under_review', 'current_cycle' => 2]);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities/{$first->plan_activity_id}/rtm/approve", $remarks)->assertOk();
        $this->assertSame('under_review', $project->fresh()->rtm_status->value);
        $this->assertSame('pending', $second->fresh()->review_status);
        $this->assertDatabaseHas('activity_rtms', ['plan_activity_id' => $first->plan_activity_id, 'status' => 'approved', 'current_cycle' => 2]);
        $this->assertDatabaseHas('activity_rtms', ['plan_activity_id' => $second->plan_activity_id, 'status' => 'under_review', 'current_cycle' => 1]);
        $this->assertDatabaseHas('activity_rtm_cycles', ['cycle_number' => 1, 'decision' => 'returned']);
        $this->assertDatabaseHas('activity_rtm_cycles', ['cycle_number' => 2, 'decision' => 'approved']);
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

    private function project(User $reviewer, User $planner, User $pca): Project
    {
        return Project::query()->create([
            'name' => 'RTM collection test '.fake()->uuid(),
            'category' => 'System',
            'budget' => 1000,
            'phase' => 'planning',
            'status' => 'planning',
            'reviewer_id' => $reviewer->user_id,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'created_by' => $reviewer->user_id,
            'updated_by' => $reviewer->user_id,
        ]);
    }

    private function createRequirement(Project $project, string $reference): ProjectRequirement
    {
        $activity = $this->activity($project);
        $response = $this->postJson("/api/projects/{$project->project_id}/rtm/requirements", [
            'plan_activity_id' => $activity->plan_activity_id,
            'reference' => $reference,
            'description' => 'Requirement included in the complete RTM.',
            'planned_start_date' => $activity->planned_start_date->toDateString(),
            'planned_end_date' => $activity->planned_end_date->toDateString(),
            'remarks' => 'Adding requirement to complete project RTM.',
        ])->assertCreated();

        return ProjectRequirement::query()->findOrFail($response->json('data.project_requirement_id'));
    }

    private function activity(Project $project): PlanActivity
    {
        return $project->activities()->firstOrCreate(
            ['name' => 'RTM parent activity'],
            [
                'deliverable' => 'Requirements implemented',
                'planned_start_date' => now()->toDateString(),
                'planned_end_date' => now()->addMonth()->toDateString(),
                'responsible_user_id' => $project->planner_id,
                'created_by' => $project->planner_id,
            ],
        );
    }
}
