<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectCategory;
use App\Enums\ProjectPhase;
use App\Enums\ProjectStatus;
use App\Enums\ProjectType;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Rules\RemarkWordLimit;
use App\Services\AuditService;
use App\Services\PcaCategoryService;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectWorkflowService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProjectRegistrationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectWorkflowService $workflow, private readonly AuditService $audit, private readonly PcaCategoryService $pcaCategories) {}

    public function store(Request $request): JsonResponse
    {
        abort_unless($this->authorization->hasRole($request->user(), 'PR'), 403, 'Only a Project Reviewer may register projects.');
        $data = $request->validate([
            'annual_plan_reference' => ['nullable', 'string', 'max:255', 'exists:annual_plan_projects,reference'], 'name' => ['nullable', 'string', 'max:255'], 'project_type' => ['nullable', Rule::enum(ProjectType::class)],
            'description' => ['nullable', 'string'], 'category' => ['nullable', Rule::enum(ProjectCategory::class)],
            'activity_name' => ['nullable', 'string', 'max:255'], 'budget' => ['nullable', 'numeric', 'min:0'],
            'planner_id' => ['nullable', 'integer', 'exists:users,user_id'],
        ]);
        $project = DB::transaction(function () use ($data, $request) {
            $user = $request->user();
            $pca = filled($data['category'] ?? null) ? $this->pcaCategories->assignedPca($data['category']) : null;
            $project = Project::query()->create($data + ['reviewer_id' => $user->user_id, 'pca_id' => $pca?->user_id, 'created_by' => $user->user_id, 'updated_by' => $user->user_id]);
            foreach (['reviewer_id' => 'PR', 'planner_id' => 'PP', 'pca_id' => 'PCA'] as $field => $role) {
                if ($project->{$field}) {
                    ProjectMember::query()->create(['project_id' => $project->project_id, 'user_id' => $project->{$field}, 'project_role' => $role, 'assigned_by' => $user->user_id]);
                }
            }
            $this->audit->record($user, 'create', $project, $project, null, $project->toArray());

            return $project;
        });

        return $this->success($project->fresh()->load(['reviewer', 'planner', 'pca', 'members']), 'Project draft saved', 201);
    }

    public function update(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'update', ['PR']);
        abort_unless($project->phase === ProjectPhase::Registration, 422, 'Registration details cannot change after submission.');
        $data = $request->validate(['annual_plan_reference' => ['sometimes', 'nullable', 'string', 'max:255', 'exists:annual_plan_projects,reference'], 'project_type' => ['sometimes', 'nullable', Rule::enum(ProjectType::class)], 'category' => ['sometimes', 'nullable', Rule::enum(ProjectCategory::class)], 'activity_name' => ['sometimes', 'nullable', 'string', 'max:255'], 'name' => ['sometimes', 'nullable', 'string', 'max:255'], 'description' => ['sometimes', 'nullable', 'string'], 'budget' => ['sometimes', 'nullable', 'numeric', 'min:0'], 'planner_id' => ['sometimes', 'nullable', 'integer', 'exists:users,user_id']]);
        $old = $project->toArray();
        if (filled($data['category'] ?? null) && $data['category'] !== $project->category) {
            $data['pca_id'] = $this->pcaCategories->assignedPca($data['category'])->user_id;
        }
        DB::transaction(function () use ($project, $data, $request): void {
            if (isset($data['pca_id']) && $data['pca_id'] !== $project->pca_id) {
                $project->members()->where('project_role', 'PCA')->whereNull('removed_at')->update(['removed_at' => now()]);
                ProjectMember::query()->updateOrCreate(
                    ['project_id' => $project->project_id, 'user_id' => $data['pca_id'], 'project_role' => 'PCA'],
                    ['assigned_by' => $request->user()->user_id, 'assigned_at' => now(), 'removed_at' => null],
                );
            }
            if (array_key_exists('category', $data) && $data['category'] === null && $project->pca_id) {
                $project->members()->where('project_role', 'PCA')->whereNull('removed_at')->update(['removed_at' => now()]);
                $data['pca_id'] = null;
            }
            if (array_key_exists('planner_id', $data) && $data['planner_id'] !== $project->planner_id) {
                $project->members()->where('project_role', 'PP')->whereNull('removed_at')->update(['removed_at' => now()]);
                if ($data['planner_id']) {
                    ProjectMember::query()->updateOrCreate(
                        ['project_id' => $project->project_id, 'user_id' => $data['planner_id'], 'project_role' => 'PP'],
                        ['assigned_by' => $request->user()->user_id, 'assigned_at' => now(), 'removed_at' => null],
                    );
                }
            }
            $project->update($data + ['updated_by' => $request->user()->user_id]);
        });
        $this->audit->record($request->user(), 'update_registration', $project, $project, $old, $project->fresh()->toArray());

        return $this->success($project->fresh(), 'Project details updated');
    }

    public function submit(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'submit', ['PR']);

        return $this->success($this->workflow->submit($project, $request->user()), 'Registration submitted; planning phase opened');
    }

    public function destroy(Request $request, Project $project): JsonResponse
    {
        if (! $this->authorization->hasRole($request->user(), 'SA')) {
            $this->authorization->authorize($request->user(), $project, 'update', ['PR']);
        }

        abort_unless(
            $project->phase === ProjectPhase::Registration && $project->status === ProjectStatus::Draft,
            422,
            'Only registration drafts may be deleted.',
        );

        $data = $request->validate([
            'remarks' => ['bail', 'required', 'string', new RemarkWordLimit],
        ]);
        $snapshot = $project->toArray();
        $projectId = $project->project_id;

        DB::transaction(function () use ($project, $request, $data, $snapshot): void {
            // These immutable history tables restrict project deletion, so remove
            // their draft-only records explicitly before the project cascades.
            $project->minutes()->getQuery()->delete();
            $project->transactions()->getQuery()->delete();

            // Requirements restrict deletion of their parent activities. Removing
            // them first keeps deletion order deterministic on PostgreSQL.
            $project->requirements()->delete();

            $this->audit->record(
                $request->user(),
                'delete_registration_draft',
                $project,
                $project,
                $snapshot,
                null,
                $data['remarks'],
            );
            $project->delete();
        });

        Storage::disk('local')->deleteDirectory("projects/{$projectId}");

        return $this->success(null, 'Project draft deleted');
    }

    public function validateInitialDocuments(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);

        return $this->success($this->workflow->initialGate($project), 'Initial-document gate evaluated');
    }
}
