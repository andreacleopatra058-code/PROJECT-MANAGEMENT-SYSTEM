<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Services\AuditService;
use App\Services\ProjectAuthorizationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProjectTeamController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly AuditService $audit) {}

    public function assignPlanner(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'assign', ['PR']);
        $data = $request->validate(['planner_id' => ['required', 'integer', 'exists:users,user_id']]);
        $oldPlannerId = $project->planner_id;
        DB::transaction(function () use ($project, $data, $request) {
            $project->members()->where('project_role', 'PP')->whereNull('removed_at')->update(['removed_at' => now()]);
            $project->update(['planner_id' => $data['planner_id'], 'updated_by' => $request->user()->user_id]);
            ProjectMember::query()->updateOrCreate(['project_id' => $project->project_id, 'user_id' => $data['planner_id'], 'project_role' => 'PP'], ['assigned_by' => $request->user()->user_id, 'assigned_at' => now(), 'removed_at' => null]);
        });
        $this->audit->record($request->user(), 'assign_planner', $project, $project, ['planner_id' => $oldPlannerId], ['planner_id' => $data['planner_id']]);

        return $this->success($project->fresh('planner'), 'Planner assigned');
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'assign', ['PR']);
        $data = $request->validate(['user_id' => ['required', 'integer', 'exists:users,user_id'], 'project_role' => ['required', Rule::in(['PR', 'PP', 'TEAM'])]]);
        $member = ProjectMember::query()->updateOrCreate(['project_id' => $project->project_id, 'user_id' => $data['user_id'], 'project_role' => $data['project_role']], ['assigned_by' => $request->user()->user_id, 'assigned_at' => now(), 'removed_at' => null]);
        $this->audit->record($request->user(), 'assign_member', $member, $project, null, $member->toArray());

        return $this->success($member, 'Team member assigned', 201);
    }

    public function destroy(Request $request, Project $project, ProjectMember $member): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'assign', ['PR']);
        abort_unless($member->project_id === $project->project_id, 404);
        $member->update(['removed_at' => now()]);
        $this->audit->record($request->user(), 'remove_member', $member, $project, null, ['removed_at' => $member->removed_at]);

        return $this->success(null, 'Team member removed');
    }
}
