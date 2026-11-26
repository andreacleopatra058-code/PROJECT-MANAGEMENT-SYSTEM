<?php

namespace Tests\Feature;

use App\Enums\ProjectPhase;
use App\Enums\ProjectStatus;
use App\Models\Project;
use App\Models\ProjectDocument;
use App\Models\ProjectRequirement;
use App\Models\RequirementTest;
use App\Models\User;
use App\Models\UserRole;
use App\Services\NotificationService;
use Database\Seeders\StagingDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class StagingDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_seeder_refuses_to_run_without_explicit_permission(): void
    {
        config([
            'demo.seeding_enabled' => false,
            'demo.user_password' => 'StrongDemoPassword123!',
        ]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Demo seeding is disabled');

        $this->seed(StagingDemoSeeder::class);
    }

    public function test_demo_seeder_creates_valid_repeatable_workflow_data(): void
    {
        Storage::fake('local');
        config([
            'demo.seeding_enabled' => true,
            'demo.user_password' => 'StrongDemoPassword123!',
        ]);

        $this->seed(StagingDemoSeeder::class);

        $projects = Project::query()->where('name', 'like', 'DEMO-%')->get()->keyBy('name');
        $this->assertCount(7, $projects);
        $this->assertProjectState($projects['DEMO-REG-001 Registration Draft'], ProjectPhase::Registration, ProjectStatus::Draft);
        $this->assertProjectState($projects['DEMO-PLAN-001 Planning Required'], ProjectPhase::Planning, ProjectStatus::NotStarted);
        $this->assertProjectState($projects['DEMO-APPROVAL-001 Awaiting PR Approval'], ProjectPhase::Planning, ProjectStatus::Planning);
        $this->assertProjectState($projects['DEMO-RECOMMEND-001 Awaiting PCA Recommendation'], ProjectPhase::Planning, ProjectStatus::Planning);
        $this->assertProjectState($projects['DEMO-EXEC-001 Execution Ongoing'], ProjectPhase::Execution, ProjectStatus::Ongoing);
        $this->assertProjectState($projects['DEMO-CLOSURE-001 Closure Review Pending'], ProjectPhase::Execution, ProjectStatus::ReadyForClosure);
        $this->assertProjectState($projects['DEMO-ARCHIVED-001 Closed Project'], ProjectPhase::Archived, ProjectStatus::Closed);
        $this->assertTrue($projects['DEMO-ARCHIVED-001 Closed Project']->isArchived());

        $pcaAssignments = UserRole::query()
            ->with('user')
            ->whereNotNull('category')
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->get()
            ->keyBy('category');
        $this->assertCount(3, $pcaAssignments);
        foreach ($projects as $project) {
            $this->assertSame(
                $pcaAssignments[$project->category]->user_id,
                $project->pca_id,
                "{$project->name} must be routed to the PCA assigned to {$project->category}.",
            );
            $this->assertTrue($project->members()->where('user_id', $project->pca_id)->where('project_role', 'PCA')->whereNull('removed_at')->exists());
        }

        $projectIds = $projects->pluck('project_id');
        $documents = ProjectDocument::query()->whereIn('project_id', $projectIds)->get();
        $this->assertNotEmpty($documents);
        foreach ($documents as $document) {
            Storage::disk('local')->assertExists($document->path);
            $this->assertStringStartsWith('%PDF-1.4', Storage::disk('local')->get($document->path));
        }

        $requirementIds = ProjectRequirement::query()->whereIn('project_id', $projectIds)->pluck('project_requirement_id');
        $tests = RequirementTest::query()->whereIn('project_requirement_id', $requirementIds)->get();
        $this->assertNotEmpty($tests);
        foreach ($tests as $test) {
            Storage::disk('local')->assertExists($test->evidence_path);
            $this->assertSame('application/pdf', $test->evidence_mime);
        }

        $notifications = app(NotificationService::class);
        $this->assertContains(
            'implementation_plan_pending',
            $notifications->forUser($this->demoUser('demo.pp@nssf.test'))->pluck('type')->all(),
        );
        $this->assertContains(
            'plan_review_pending',
            $notifications->forUser($this->demoUser('demo.pr@nssf.test'))->pluck('type')->all(),
        );
        $this->assertContains(
            'recommendation_pending',
            $notifications->forUser($this->demoUser('demo.pca.system@nssf.test'))->pluck('type')->all(),
        );

        $countsBeforeSecondRun = $this->demoRecordCounts();
        $this->seed(StagingDemoSeeder::class);
        $this->assertSame($countsBeforeSecondRun, $this->demoRecordCounts());
    }

    private function assertProjectState(Project $project, ProjectPhase $phase, ProjectStatus $status): void
    {
        $this->assertSame($phase, $project->phase);
        $this->assertSame($status, $project->status);
    }

    private function demoUser(string $email): User
    {
        return User::query()->where('email', $email)->firstOrFail();
    }

    private function demoRecordCounts(): array
    {
        return collect([
            'users',
            'user_roles',
            'projects',
            'project_members',
            'project_documents',
            'plan_activities',
            'activity_rtms',
            'activity_rtm_cycles',
            'project_approvals',
            'project_recommendations',
            'project_requirements',
            'requirement_tests',
            'activity_remark_history',
            'audit_logs',
        ])->mapWithKeys(fn (string $table) => [$table => DB::table($table)->count()])->all();
    }
}
