<?php

namespace Tests\Feature;

use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OperationalFeaturesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_api_validation_errors_use_the_standard_envelope(): void
    {
        $reviewer = $this->roleUser('Project Reviewer');
        Sanctum::actingAs($reviewer);
        $this->postJson('/api/projects/register', ['category' => 'invalid', 'budget' => -1])
            ->assertUnprocessable()->assertJsonPath('success', false)->assertJsonStructure(['message', 'errors']);
    }

    public function test_only_canonical_nssf_roles_are_seeded(): void
    {
        $this->assertDatabaseMissing('roles', ['name' => 'admin']);
        $this->assertDatabaseMissing('roles', ['name' => 'user']);
        $this->assertDatabaseHas('roles', ['role_id' => 1, 'name' => 'Project Reviewer']);
        $this->assertDatabaseHas('roles', ['role_id' => 2, 'name' => 'Project Planner']);
        $this->assertDatabaseHas('roles', ['role_id' => 3, 'name' => 'Project Approver']);
        $this->assertDatabaseHas('roles', ['role_id' => 4, 'name' => 'Project Admin']);
        $this->assertDatabaseHas('roles', ['role_id' => 5, 'name' => 'System Auditor']);
    }

    public function test_annual_plan_accepts_financial_year_and_rejects_invalid_or_duplicate_data(): void
    {
        $admin = $this->roleUser('Project Admin');
        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/annual-plan', [
            'reference' => 'DICT-001',
            'financial_year' => '2025/2026',
            'title' => 'DICT ANNUAL PLAN FOR FINANCIAL YEAR 2025/2026',
        ])->assertCreated()
            ->assertJsonPath('data.reference', 'DICT-001')
            ->assertJsonPath('data.financial_year', '2025/2026')
            ->assertJsonPath('data.title', 'DICT ANNUAL PLAN FOR FINANCIAL YEAR 2025/2026');

        $this->postJson('/api/admin/annual-plan', [
            'reference' => 'DICT-001',
            'financial_year' => '2025/2026',
            'title' => 'Duplicate annual plan',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('reference')
            ->assertJsonPath('errors.reference.0', 'An annual plan with this reference and financial year already exists.');

        $this->postJson('/api/admin/annual-plan', [
            'reference' => 'DICT-001',
            'financial_year' => '2026/2027',
            'title' => 'DICT ANNUAL PLAN FOR FINANCIAL YEAR 2026/2027',
        ])->assertCreated();

        $this->postJson('/api/admin/annual-plan', [
            'reference' => 'DICT-002',
            'financial_year' => '2025/2027',
            'title' => 'Invalid non-consecutive financial year',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('financial_year');

        $this->postJson('/api/admin/annual-plan', [
            'reference' => 'DICT-002',
            'financial_year' => '2025/2026',
            'title' => 'Valid title',
            'name' => 'Unexpected old field',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('fields');
    }

    public function test_notifications_are_computed_without_a_notifications_table(): void
    {
        $planner = $this->roleUser('Project Planner');
        $reviewer = $this->roleUser('Project Reviewer');
        $project = Project::query()->create(['name' => 'Pending Project', 'category' => 'System', 'budget' => 0, 'phase' => 'planning', 'status' => 'not_started', 'reviewer_id' => $reviewer->user_id, 'planner_id' => $planner->user_id, 'created_by' => $reviewer->user_id, 'updated_by' => $reviewer->user_id]);

        Sanctum::actingAs($planner);
        $this->getJson('/api/notifications')->assertOk()
            ->assertJsonFragment(['id' => "project-plan-{$project->project_id}", 'action_url' => "/api/projects/{$project->project_id}/implementation-plan"]);
        $this->assertFalse(Schema::hasTable('notifications'));
    }

    public function test_auditor_dedicated_api_is_read_only(): void
    {
        $auditor = $this->roleUser('System Auditor');
        Sanctum::actingAs($auditor);
        $this->getJson('/api/audit/projects')->assertOk();
        $this->postJson('/api/projects/register', [])->assertForbidden();
    }

    public function test_implementation_plan_report_downloads_as_excel(): void
    {
        $reviewer = $this->roleUser('Project Reviewer');
        $planner = $this->roleUser('Project Planner');
        $project = Project::query()->create(['name' => 'Report Project', 'category' => 'System', 'budget' => 0, 'reviewer_id' => $reviewer->user_id, 'created_by' => $reviewer->user_id, 'updated_by' => $reviewer->user_id]);
        PlanActivity::query()->create([
            'project_id' => $project->project_id,
            'name' => 'Configure reporting',
            'deliverable' => 'Approved implementation report',
            'planned_start_date' => '2026-08-01',
            'planned_end_date' => '2026-08-20',
            'responsible_user_id' => $planner->user_id,
            'is_key_deliverable' => true,
            'created_by' => $planner->user_id,
        ]);
        Sanctum::actingAs($reviewer);
        $this->get("/api/reports/projects/{$project->project_id}/implementation-plan/excel")
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.ms-excel')
            ->assertHeader('content-disposition', "attachment; filename=project-{$project->project_id}-implementation-plan.xls")
            ->assertSee('Responsible Person', false)
            ->assertSee('Configure reporting', false)
            ->assertSee($planner->name, false);
    }

    public function test_implementation_plan_pdf_contains_every_activity_across_multiple_pages(): void
    {
        $reviewer = $this->roleUser('Project Reviewer');
        $planner = $this->roleUser('Project Planner');
        $project = Project::query()->create(['name' => 'Long Report Project', 'category' => 'System', 'budget' => 0, 'reviewer_id' => $reviewer->user_id, 'created_by' => $reviewer->user_id, 'updated_by' => $reviewer->user_id]);

        foreach (range(1, 20) as $number) {
            PlanActivity::query()->create([
                'project_id' => $project->project_id,
                'name' => "Implementation activity {$number}",
                'deliverable' => "Verified deliverable {$number}",
                'planned_start_date' => '2026-08-01',
                'planned_end_date' => '2026-08-20',
                'responsible_user_id' => $planner->user_id,
                'is_key_deliverable' => $number % 2 === 0,
                'created_by' => $planner->user_id,
            ]);
        }

        Sanctum::actingAs($reviewer);
        $response = $this->get("/api/reports/projects/{$project->project_id}/implementation-plan/pdf")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf')
            ->assertHeader('content-disposition', "attachment; filename=project-{$project->project_id}-implementation_plan.pdf");

        $pdf = $response->getContent();
        $this->assertStringStartsWith('%PDF-1.4', $pdf);
        $this->assertStringContainsString('/Count 3', $pdf);
        $this->assertStringContainsString('Implementation activity 1', $pdf);
        $this->assertStringContainsString('Implementation activity 20', $pdf);
        $this->assertStringContainsString($planner->name, $pdf);
    }

    private function roleUser(string $roleName): User
    {
        $user = User::factory()->create();
        $user->assignRole(Role::query()->where('name', $roleName)->firstOrFail(), $user->user_id, 'active', $roleName === 'Project Approver' ? 'System' : null);

        return $user;
    }
}
