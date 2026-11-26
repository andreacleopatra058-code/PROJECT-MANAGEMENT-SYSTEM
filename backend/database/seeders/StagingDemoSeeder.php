<?php

namespace Database\Seeders;

use App\Enums\ImplementationPlanStatus;
use App\Enums\ProjectPhase;
use App\Enums\ProjectStatus;
use App\Enums\ProjectType;
use App\Enums\RtmStatus;
use App\Models\ActivityRemarkHistory;
use App\Models\AnnualPlanProject;
use App\Models\AuditLog;
use App\Models\PlanActivity;
use App\Models\ActivityRtm;
use App\Models\ActivityRtmCycle;
use App\Models\Project;
use App\Models\ProjectActivityCatalogue;
use App\Models\ProjectApproval;
use App\Models\ProjectDocument;
use App\Models\ProjectMember;
use App\Models\ProjectRecommendation;
use App\Models\ProjectRequirement;
use App\Models\RequirementTest;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class StagingDemoSeeder extends Seeder
{
    private const ANNUAL_PLAN_REFERENCE = 'NSSF-DEMO-PLAN-2027';

    private const USERS = [
        'sa' => ['name' => 'Demo Project Admin', 'email' => 'demo.sa@nssf.test', 'role' => 'Project Admin'],
        'pr' => ['name' => 'Demo Project Reviewer', 'email' => 'demo.pr@nssf.test', 'role' => 'Project Reviewer'],
        'pp' => ['name' => 'Demo Project Planner', 'email' => 'demo.pp@nssf.test', 'role' => 'Project Planner'],
        'pca_system' => ['name' => 'Demo System Approver', 'email' => 'demo.pca.system@nssf.test', 'role' => 'Project Approver', 'category' => 'System'],
        'pca_infrastructure' => ['name' => 'Demo Infrastructure Approver', 'email' => 'demo.pca.infrastructure@nssf.test', 'role' => 'Project Approver', 'category' => 'Infrastructure'],
        'pca_security' => ['name' => 'Demo Security Approver', 'email' => 'demo.pca.security@nssf.test', 'role' => 'Project Approver', 'category' => 'Security'],
        'aud' => ['name' => 'Demo System Auditor', 'email' => 'demo.aud@nssf.test', 'role' => 'System Auditor'],
        'team' => ['name' => 'Demo Technical Team Member', 'email' => 'demo.team@nssf.test', 'role' => null],
    ];

    public function run(): void
    {
        $this->assertExplicitlyEnabled();

        $password = (string) config('demo.user_password');
        if (mb_strlen($password) < 12) {
            throw new RuntimeException('DEMO_USER_PASSWORD must contain at least 12 characters.');
        }

        $this->call([RoleSeeder::class, PermissionSeeder::class]);

        $users = $this->createUsers($password);
        $this->createMasterData($users['sa']);

        $scenarios = [
            'registration' => ['name' => 'DEMO-REG-001 Registration Draft', 'phase' => ProjectPhase::Registration, 'status' => ProjectStatus::Draft, 'category' => 'System', 'budget' => 120000000],
            'planning' => ['name' => 'DEMO-PLAN-001 Planning Required', 'phase' => ProjectPhase::Planning, 'status' => ProjectStatus::NotStarted, 'category' => 'Infrastructure', 'budget' => 250000000],
            'approval' => ['name' => 'DEMO-APPROVAL-001 Awaiting PR Approval', 'phase' => ProjectPhase::Planning, 'status' => ProjectStatus::Planning, 'category' => 'Security', 'budget' => 180000000],
            'recommendation' => ['name' => 'DEMO-RECOMMEND-001 Awaiting PCA Recommendation', 'phase' => ProjectPhase::Planning, 'status' => ProjectStatus::Planning, 'category' => 'System', 'budget' => 200000000],
            'execution' => ['name' => 'DEMO-EXEC-001 Execution Ongoing', 'phase' => ProjectPhase::Execution, 'status' => ProjectStatus::Ongoing, 'category' => 'System', 'budget' => 320000000],
            'closure' => ['name' => 'DEMO-CLOSURE-001 Closure Review Pending', 'phase' => ProjectPhase::Execution, 'status' => ProjectStatus::ReadyForClosure, 'category' => 'Infrastructure', 'budget' => 210000000],
            'archived' => ['name' => 'DEMO-ARCHIVED-001 Closed Project', 'phase' => ProjectPhase::Archived, 'status' => ProjectStatus::Closed, 'category' => 'Security', 'budget' => 150000000],
        ];

        foreach ($scenarios as $key => $scenario) {
            $this->createScenario($key, $scenario, $users);
        }

        $this->command?->newLine();
        $this->command?->info('Staging demonstration data is ready.');
        $this->command?->table(
            ['Role', 'Email'],
            collect(self::USERS)->map(fn (array $user, string $key) => [strtoupper($key), $user['email']])->values()->all(),
        );
        $this->command?->warn('Keep DEMO_USER_PASSWORD private and disable ALLOW_DEMO_SEEDING after this command.');
    }

    private function assertExplicitlyEnabled(): void
    {
        if (! config('demo.seeding_enabled')) {
            throw new RuntimeException('Demo seeding is disabled. Set ALLOW_DEMO_SEEDING=true explicitly.');
        }
    }

    private function createUsers(string $password): array
    {
        $users = [];
        $admin = User::query()->firstOrCreate(
            ['email' => self::USERS['sa']['email']],
            ['name' => self::USERS['sa']['name'], 'password' => $password, 'status' => '1', 'created_by' => 0, 'updated_by' => 0],
        );
        $admin->forceFill([
            'name' => self::USERS['sa']['name'],
            'password' => $password,
            'status' => '1',
            'created_by' => $admin->user_id,
            'updated_by' => $admin->user_id,
        ])->save();
        $this->ensureRole($admin, self::USERS['sa']['role'], $admin);
        $users['sa'] = $admin;

        foreach (array_diff_key(self::USERS, ['sa' => true]) as $key => $definition) {
            $user = User::query()->firstOrCreate(
                ['email' => $definition['email']],
                [
                    'name' => $definition['name'],
                    'password' => $password,
                    'status' => '1',
                    'created_by' => $admin->user_id,
                    'updated_by' => $admin->user_id,
                ],
            );
            $user->forceFill([
                'name' => $definition['name'],
                'password' => $password,
                'status' => '1',
                'updated_by' => $admin->user_id,
            ])->save();

            if ($definition['role']) {
                $this->ensureRole($user, $definition['role'], $admin, $definition['category'] ?? null);
            }

            $users[$key] = $user;
        }

        return $users;
    }

    private function ensureRole(User $user, string $roleName, User $admin, ?string $category = null): void
    {
        $role = Role::query()->where('name', $roleName)->firstOrFail();
        $activeAssignment = UserRole::query()
            ->where('user_id', $user->user_id)
            ->where('role_id', $role->role_id)
            ->where('status', 'active')
            ->whereNull('revoked_at')
            ->first();

        if (! $activeAssignment) {
            $user->assignRole($role, $admin->user_id, 'active', $category);
        } elseif ($activeAssignment->category !== $category) {
            $activeAssignment->update(['category' => $category]);
        }
    }

    private function createMasterData(User $admin): void
    {
        AnnualPlanProject::query()->updateOrCreate(
            ['reference' => self::ANNUAL_PLAN_REFERENCE, 'financial_year' => '2026/2027'],
            ['title' => 'NSSF DEMONSTRATION ANNUAL PLAN FOR FINANCIAL YEAR 2026/2027'],
        );

        foreach ([
            ['category' => 'System', 'name' => 'Enterprise Information System Development'],
            ['category' => 'Infrastructure', 'name' => 'Data Centre Infrastructure Upgrade'],
            ['category' => 'Security', 'name' => 'Cybersecurity Controls Improvement'],
        ] as $activity) {
            ProjectActivityCatalogue::query()->updateOrCreate($activity, ['active' => true]);
        }

        foreach ([
            ['key' => 'deadline_alert_days', 'value' => '7', 'type' => 'integer', 'description' => 'Days before an activity deadline to notify the planner'],
            ['key' => 'organization_name', 'value' => 'NSSF', 'type' => 'string', 'description' => 'Organization name used in reports'],
        ] as $setting) {
            SystemSetting::query()->updateOrCreate(
                ['key' => $setting['key']],
                $setting + ['updated_by' => $admin->user_id],
            );
        }
    }

    private function createScenario(string $key, array $scenario, array $users): void
    {
        DB::transaction(function () use ($key, $scenario, $users): void {
            $pca = $users[$this->pcaKey($scenario['category'])];
            $project = Project::query()->firstOrCreate(
                ['name' => $scenario['name']],
                [
                    'annual_plan_reference' => self::ANNUAL_PLAN_REFERENCE,
                    'project_type' => in_array($key, ['approval', 'execution', 'archived'], true) ? ProjectType::Enhancement->value : ProjectType::NewImplementation->value,
                    'description' => "Frontend demonstration project for the {$key} workflow state.",
                    'category' => $scenario['category'],
                    'activity_name' => $this->activityName($scenario['category']),
                    'budget' => $scenario['budget'],
                    'phase' => $scenario['phase']->value,
                    'status' => $scenario['status']->value,
                    'implementation_plan_status' => match ($key) {
                        'approval' => ImplementationPlanStatus::UnderReview->value,
                        'recommendation', 'execution', 'closure', 'archived' => ImplementationPlanStatus::Approved->value,
                        default => ImplementationPlanStatus::Draft->value,
                    },
                    'rtm_status' => in_array($key, ['recommendation', 'execution', 'closure', 'archived'], true) ? RtmStatus::Approved->value : RtmStatus::Draft->value,
                    'overall_progress' => $key === 'archived' ? 100 : ($key === 'closure' ? 100 : ($key === 'execution' ? 50 : 0)),
                    'reviewer_id' => $users['pr']->user_id,
                    'planner_id' => $users['pp']->user_id,
                    'pca_id' => $pca->user_id,
                    'submitted_at' => $key === 'registration' ? null : now()->subDays(50),
                    'plan_submitted_at' => in_array($key, ['approval', 'recommendation', 'execution', 'closure', 'archived'], true) ? now()->subDays(48) : null,
                    'plan_submitted_by' => in_array($key, ['approval', 'recommendation', 'execution', 'closure', 'archived'], true) ? $users['pp']->user_id : null,
                    'rtm_submitted_at' => in_array($key, ['recommendation', 'execution', 'closure', 'archived'], true) ? now()->subDays(47) : null,
                    'rtm_submitted_by' => in_array($key, ['recommendation', 'execution', 'closure', 'archived'], true) ? $users['pp']->user_id : null,
                    'closed_at' => $key === 'archived' ? now()->subDays(2) : null,
                    'archived_at' => $key === 'archived' ? now()->subDays(2) : null,
                    'created_by' => $users['pr']->user_id,
                    'updated_by' => $users['pr']->user_id,
                ],
            );

            if (! $project->wasRecentlyCreated) {
                $this->command?->line("Reused {$scenario['name']} without changing its workflow state.");

                return;
            }

            $this->createMembers($project, $users, $pca);
            $this->audit($project, $users['pr'], 'demo_project_created', $project);

            if ($key === 'registration') {
                return;
            }

            $this->createInitialDocuments($project, $users['pr']);

            if ($key === 'planning') {
                return;
            }

            $completed = in_array($key, ['closure', 'archived'], true);
            $activity = $this->createActivity($project, $users['pp'], $completed, $key === 'execution');

            if ($key === 'approval') {
                return;
            }

            $this->createPlanApproval($project, $users['pr']);
            $requirement = $this->createApprovedRtm($project, $activity, $users);

            if ($key === 'recommendation') {
                return;
            }

            $this->createRecommendation($project, $pca);
            $this->createDeliverableDocument($project, $activity, $users['pp']);

            if (in_array($key, ['execution', 'closure', 'archived'], true)) {
                $this->createExecutionData($project, $requirement, $users, $completed);
            }

            if (in_array($key, ['closure', 'archived'], true)) {
                $this->createClosureDocument($project, $users, $key === 'archived');
            }
        });
    }

    private function createMembers(Project $project, array $users, User $pca): void
    {
        foreach ([[$users['pr'], 'PR'], [$users['pp'], 'PP'], [$pca, 'PCA'], [$users['team'], 'TEAM']] as [$user, $role]) {
            ProjectMember::query()->firstOrCreate(
                ['project_id' => $project->project_id, 'user_id' => $user->user_id, 'project_role' => $role],
                ['assigned_by' => $users['sa']->user_id, 'assigned_at' => now(), 'removed_at' => null],
            );
        }
    }

    private function createInitialDocuments(Project $project, User $reviewer): void
    {
        foreach ([
            'concept_note' => 'Demo Concept Note.pdf',
            'ega_letter' => 'Demo eGA Letter.pdf',
            'feasibility_study' => 'Demo Feasibility Study.pdf',
        ] as $type => $name) {
            $this->createDocument($project, $reviewer, $type, $name);
        }
    }

    private function createActivity(Project $project, User $planner, bool $completed, bool $ongoing): PlanActivity
    {
        $activity = PlanActivity::query()->create([
            'project_id' => $project->project_id,
            'name' => 'Configure, verify, and deploy the demonstration solution',
            'deliverable' => 'Configured solution, acceptance evidence, and deployment report',
            'planned_start_date' => now()->subDays(45)->toDateString(),
            'planned_end_date' => ($project->phase === ProjectPhase::Planning ? now()->addDays(5) : now()->subDays(10))->toDateString(),
            'responsible_user_id' => $planner->user_id,
            'actual_start_date' => ($completed || $ongoing) ? now()->subDays(44)->toDateString() : null,
            'actual_end_date' => $completed ? now()->subDays(10)->toDateString() : null,
            'status' => $completed ? 'completed' : ($ongoing ? 'ongoing' : 'not_started'),
            'remarks' => $completed ? 'All planned demonstration work was completed.' : ($ongoing ? 'Demonstration execution is in progress.' : null),
            'is_key_deliverable' => true,
            'created_by' => $planner->user_id,
        ]);

        if ($activity->remarks) {
            ActivityRemarkHistory::query()->create([
                'plan_activity_id' => $activity->plan_activity_id,
                'remarks' => $activity->remarks,
                'created_by' => $planner->user_id,
            ]);
        }

        $this->audit($project, $planner, 'demo_activity_created', $activity);
        ActivityRtm::query()->firstOrCreate(
            ['plan_activity_id' => $activity->plan_activity_id],
            ['project_id' => $project->project_id, 'status' => RtmStatus::Draft],
        );

        return $activity;
    }

    private function createPlanApproval(Project $project, User $reviewer): void
    {
        $approval = ProjectApproval::query()->create([
            'project_id' => $project->project_id,
            'type' => 'implementation_plan',
            'decision' => 'approved',
            'remarks' => 'Implementation Plan approved for the demonstration workflow.',
            'actor_id' => $reviewer->user_id,
        ]);
        $this->audit($project, $reviewer, 'approve_plan', $approval);
    }

    private function createRecommendation(Project $project, User $pca): void
    {
        $recommendation = ProjectRecommendation::query()->create([
            'project_id' => $project->project_id,
            'category' => 'DICT',
            'remarks' => 'Recommended for the demonstration execution workflow.',
            'decision' => 'approved',
            'pca_id' => $pca->user_id,
            'decided_at' => now()->subDays(46),
        ]);
        $this->audit($project, $pca, 'approved_recommendation', $recommendation);
    }

    private function createDeliverableDocument(Project $project, PlanActivity $activity, User $planner): void
    {
        $this->createDocument($project, $planner, 'activity_deliverable', 'Demo Activity Deliverable.pdf', $activity, 'approved');
    }

    private function createApprovedRtm(Project $project, PlanActivity $activity, array $users): ProjectRequirement
    {
        $reference = 'DEMO-FR-'.$project->project_id;
        $requirement = ProjectRequirement::query()->create([
            'project_id' => $project->project_id,
            'plan_activity_id' => $activity->plan_activity_id,
            'reference' => $reference,
            'description' => 'The solution shall provide role-based project workflow dashboards and reports.',
            'planned_start_date' => $activity->planned_start_date,
            'planned_end_date' => $activity->planned_end_date,
            'status' => 'not_started',
            'review_status' => 'approved',
            'review_remarks' => 'Requirement reviewed and approved for implementation.',
            'reviewed_by' => $users['pr']->user_id,
            'reviewed_at' => now()->subDays(47),
            'remarks' => 'Requirement prepared and scheduled during implementation planning.',
        ]);
        $this->audit($project, $users['pp'], 'demo_requirement_created', $requirement);

        $activityRtm = ActivityRtm::query()->updateOrCreate(
            ['plan_activity_id' => $activity->plan_activity_id],
            ['project_id' => $project->project_id, 'status' => RtmStatus::Approved, 'current_cycle' => 1, 'submitted_at' => now()->subDays(48), 'submitted_by' => $users['pp']->user_id, 'reviewed_at' => now()->subDays(47), 'reviewed_by' => $users['pr']->user_id, 'decision_remarks' => 'Activity RTM approved for the demonstration workflow.'],
        );
        ActivityRtmCycle::query()->updateOrCreate(
            ['activity_rtm_id' => $activityRtm->activity_rtm_id, 'cycle_number' => 1],
            ['submitted_at' => now()->subDays(48), 'submitted_by' => $users['pp']->user_id, 'submission_remarks' => 'Activity RTM submitted for demonstration review.', 'decision' => 'approved', 'reviewed_at' => now()->subDays(47), 'reviewed_by' => $users['pr']->user_id, 'review_remarks' => 'Activity RTM approved for the demonstration workflow.'],
        );

        $approval = ProjectApproval::query()->create([
            'project_id' => $project->project_id,
            'type' => 'rtm',
            'decision' => 'approved',
            'remarks' => 'RTM approved for the demonstration workflow.',
            'actor_id' => $users['pr']->user_id,
        ]);
        $this->audit($project, $users['pr'], 'approve_rtm', $approval);

        return $requirement;
    }

    private function createExecutionData(Project $project, ProjectRequirement $requirement, array $users, bool $completed): void
    {
        $requirement->update(['status' => $completed ? 'completed' : 'ongoing']);
        $this->createRequirementTest($project, $requirement, $users['pp'], 'FAT', 'pass', false);
        $this->createRequirementTest($project, $requirement, $users['pp'], 'SAT', 'pass', false);

        if ($completed) {
            $this->createRequirementTest($project, $requirement, $users['pp'], 'UAT', 'pass', true, $users['pr']);
        }
    }

    private function createRequirementTest(Project $project, ProjectRequirement $requirement, User $planner, string $type, string $result, bool $finalized, ?User $reviewer = null): void
    {
        $path = "demo/projects/{$project->project_id}/evidence/".strtolower($type).'.pdf';
        Storage::disk('local')->put($path, $this->demoPdf("{$type} Evidence"));

        $test = RequirementTest::query()->create([
            'project_requirement_id' => $requirement->project_requirement_id,
            'type' => $type,
            'result' => $result,
            'remarks' => "{$type} completed successfully for demonstration.",
            'evidence_path' => $path,
            'evidence_name' => "Demo {$type} Evidence.pdf",
            'evidence_mime' => 'application/pdf',
            'tested_by' => $planner->user_id,
            'tested_at' => now()->subDays(8)->toDateString(),
            'finalized_at' => $finalized ? now()->subDays(7) : null,
            'finalized_by' => $finalized ? $reviewer?->user_id : null,
        ]);
        $this->audit($project, $planner, 'record_'.$type, $test);
    }

    private function createClosureDocument(Project $project, array $users, bool $approved): void
    {
        $document = $this->createDocument(
            $project,
            $users['pp'],
            'closure_report',
            'Demo Closure Report.pdf',
            null,
            $approved ? 'approved' : 'pending',
        );

        if ($approved) {
            $document->update([
                'reviewed_by' => $users['pr']->user_id,
                'review_remarks' => 'Closure report approved for the archived demonstration project.',
                'reviewed_at' => now()->subDays(3),
            ]);
            $this->audit($project, $users['pr'], 'review_document', $document);
        }
    }

    private function createDocument(Project $project, User $uploader, string $type, string $name, ?PlanActivity $activity = null, string $reviewStatus = 'pending'): ProjectDocument
    {
        $path = "demo/projects/{$project->project_id}/documents/{$type}.pdf";
        Storage::disk('local')->put($path, $this->demoPdf(str_replace('_', ' ', ucfirst($type))));

        $document = ProjectDocument::query()->create([
            'project_id' => $project->project_id,
            'plan_activity_id' => $activity?->plan_activity_id,
            'type' => $type,
            'name' => $name,
            'path' => $path,
            'version' => 1,
            'review_status' => $reviewStatus,
            'uploaded_by' => $uploader->user_id,
        ]);
        $this->audit($project, $uploader, 'upload_document', $document);

        return $document;
    }

    private function audit(Project $project, User $actor, string $action, object $object): void
    {
        AuditLog::query()->firstOrCreate(
            [
                'project_id' => $project->project_id,
                'actor_id' => $actor->user_id,
                'action' => $action,
                'object_type' => class_basename($object),
                'object_id' => $object->getKey(),
            ],
            ['new_values' => method_exists($object, 'toArray') ? $object->toArray() : null, 'reason' => 'Created by the opt-in staging demonstration seeder.'],
        );
    }

    private function activityName(string $category): string
    {
        return match ($category) {
            'Infrastructure' => 'Data Centre Infrastructure Upgrade',
            'Security' => 'Cybersecurity Controls Improvement',
            default => 'Enterprise Information System Development',
        };
    }

    private function pcaKey(string $category): string
    {
        return match ($category) {
            'Infrastructure' => 'pca_infrastructure',
            'Security' => 'pca_security',
            default => 'pca_system',
        };
    }

    private function demoPdf(string $title): string
    {
        $safeTitle = str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $title);
        $stream = "BT /F1 16 Tf 72 760 Td (NSSF DEMONSTRATION DOCUMENT) Tj 0 -30 Td /F1 12 Tf ({$safeTitle}) Tj 0 -24 Td (Generated for staging and frontend integration testing.) Tj ET";
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
            '<< /Length '.strlen($stream).">>\nstream\n{$stream}\nendstream",
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];
        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $index => $object) {
            $offsets[] = strlen($pdf);
            $number = $index + 1;
            $pdf .= "{$number} 0 obj\n{$object}\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 6\n0000000000 65535 f \n";
        foreach (array_slice($offsets, 1) as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf."trailer << /Size 6 /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF";
    }
}
