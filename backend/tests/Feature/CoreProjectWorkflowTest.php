<?php

namespace Tests\Feature;

use App\Enums\ProjectType;
use App\Models\AnnualPlanProject;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CoreProjectWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(PermissionSeeder::class);
    }

    public function test_registration_gate_requires_all_initial_documents(): void
    {
        [$reviewer,$planner,$pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $project = $this->register($planner, $pca);
        $this->postJson("/api/projects/{$project->project_id}/submit", ['remarks' => 'Submitting registration for document validation.'])->assertUnprocessable()->assertJsonValidationErrors('documents');
    }

    public function test_complete_registration_enters_fixed_planning_phase(): void
    {
        Storage::fake('local');
        [$reviewer,$planner,$pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $project = $this->register($planner, $pca);
        foreach (['concept_note', 'ega_letter'] as $type) {
            $this->postJson("/api/projects/{$project->project_id}/documents/initial", ['type' => $type, 'file' => UploadedFile::fake()->create("$type.pdf", 20, 'application/pdf'), 'remarks' => 'Uploading required initial project document.'])->assertCreated();
        }
        $this->postJson("/api/projects/{$project->project_id}/submit", ['remarks' => 'Registration documents completed and submitted.'])->assertOk()->assertJsonPath('data.phase', 'planning')->assertJsonPath('data.status', 'not_started');
    }

    public function test_project_registration_draft_allows_a_missing_project_type_but_rejects_an_invalid_one(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);

        $draft = $this->postJson('/api/projects/register', [
            'name' => 'Missing Type Project',
            'category' => 'System',
            'budget' => 1000,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
        ])->assertCreated();
        $draft->assertJsonPath('data.project_type', ProjectType::NewImplementation->value);

        $this->postJson('/api/projects/register', [
            'name' => 'Invalid Type Project',
            'project_type' => 'maintenance',
            'category' => 'System',
            'budget' => 1000,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'remarks' => 'Registering project with invalid type.',
        ])->assertUnprocessable()->assertJsonValidationErrors('project_type');

        $response = $this->postJson('/api/projects/register', [
            'name' => 'Enhancement Project',
            'project_type' => ProjectType::Enhancement->value,
            'category' => 'System',
            'budget' => 1000,
            'planner_id' => $planner->user_id,
            'pca_id' => $pca->user_id,
            'remarks' => 'Registering a new enhancement project.',
        ])->assertCreated()->assertJsonPath('data.project_type', 'enhancement');

        $project = Project::query()->findOrFail($response->json('data.project_id'));
        $this->assertSame(ProjectType::Enhancement, $project->project_type);
        $this->putJson("/api/projects/{$project->project_id}/details", [
            'project_type' => ProjectType::NewImplementation->value,
            'remarks' => 'Updating project type during registration.',
        ])->assertOk()->assertJsonPath('data.project_type', 'new_implementation');
    }

    public function test_project_document_upload_rejects_non_pdf_files(): void
    {
        Storage::fake('local');
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $project = $this->register($planner, $pca);

        $this->postJson("/api/projects/{$project->project_id}/documents/initial", [
            'type' => 'concept_note',
            'file' => UploadedFile::fake()->create('concept-note.docx', 20, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
            'remarks' => 'Uploading the initial concept document.',
        ])->assertUnprocessable()->assertJsonValidationErrors('file');

        $this->assertDatabaseCount('project_documents', 0);
    }

    public function test_requirement_test_evidence_rejects_non_pdf_files(): void
    {
        Storage::fake('local');
        [$reviewer, $planner, $pca] = $this->users();
        Sanctum::actingAs($reviewer);
        $project = $this->register($planner, $pca);
        $project->update(['phase' => 'execution', 'status' => 'ongoing']);
        $requirement = ProjectRequirement::query()->create([
            'project_id' => $project->project_id,
            'reference' => 'REQ-001',
            'description' => 'Evidence validation requirement',
        ]);
        Sanctum::actingAs($planner);

        $this->postJson("/api/projects/{$project->project_id}/rtm/requirements/{$requirement->project_requirement_id}/tests", [
            'type' => 'FAT',
            'result' => 'pass',
            'tested_at' => now()->toDateString(),
            'evidence' => UploadedFile::fake()->create('evidence.png', 20, 'image/png'),
            'remarks' => 'Recording test evidence for this requirement.',
        ])->assertUnprocessable()->assertJsonValidationErrors('evidence');

        $this->assertDatabaseCount('requirement_tests', 0);
    }

    public function test_planner_cannot_modify_an_unassigned_project(): void
    {
        [$reviewer, $planner, $pca] = $this->users();
        $outsider = $this->roleUser('Project Planner');
        Sanctum::actingAs($reviewer);
        $project = $this->register($planner, $pca);
        $project->update(['phase' => 'planning', 'status' => 'not_started']);
        Sanctum::actingAs($outsider);
        $this->postJson("/api/projects/{$project->project_id}/implementation-plan/activities", ['name' => 'Build', 'deliverable' => 'Release', 'planned_start_date' => now()->toDateString(), 'planned_end_date' => now()->addDay()->toDateString(), 'responsible_user_id' => $planner->user_id, 'remarks' => 'Creating an unauthorized project activity.'])->assertForbidden();
    }

    public function test_auditor_cannot_write(): void
    {
        $auditor = $this->roleUser('System Auditor');
        Sanctum::actingAs($auditor);
        $this->postJson('/api/projects/register', [])->assertForbidden();
    }

    private function users(): array
    {
        return [$this->roleUser('Project Reviewer'), $this->roleUser('Project Planner'), $this->roleUser('Project Approver')];
    }

    private function roleUser(string $name): User
    {
        $user = User::factory()->create();
        $user->assignRole(Role::query()->where('name', $name)->firstOrFail(), $user->user_id, 'active', $name === 'Project Approver' ? 'System' : null);

        return $user;
    }

    private function register(User $planner, User $pca): Project
    {
        AnnualPlanProject::query()->firstOrCreate(
            ['reference' => 'CORE-PLAN', 'financial_year' => '2026/2027'],
            ['title' => 'Core workflow annual plan'],
        );
        $response = $this->postJson('/api/projects/register', ['annual_plan_reference' => 'CORE-PLAN', 'name' => 'Core System', 'project_type' => ProjectType::NewImplementation->value, 'description' => 'Core system workflow project.', 'category' => 'System', 'activity_name' => 'Enterprise System Development', 'budget' => 1000, 'planner_id' => $planner->user_id, 'pca_id' => $pca->user_id])->assertCreated();

        return Project::query()->findOrFail($response->json('data.project_id'));
    }
}
