<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class UserDeletionService
{
    /** @return array<string, int> */
    public function dependencies(User $user): array
    {
        $userId = $user->user_id;
        $checks = [
            'role assignments' => ['user_roles' => ['user_id']],
            'other user administration' => ['users' => ['created_by', 'updated_by']],
            'projects' => ['projects' => ['reviewer_id', 'planner_id', 'pca_id', 'created_by', 'updated_by', 'plan_submitted_by', 'rtm_submitted_by']],
            'project memberships' => ['project_members' => ['user_id', 'assigned_by']],
            'implementation-plan activities' => ['plan_activities' => ['responsible_user_id', 'created_by']],
            'project documents' => ['project_documents' => ['uploaded_by', 'reviewed_by', 'deleted_by']],
            'project approvals' => ['project_approvals' => ['actor_id', 'invalidated_by']],
            'project recommendations' => ['project_recommendations' => ['pca_id']],
            'requirement reviews' => ['project_requirements' => ['reviewed_by']],
            'requirement tests' => ['requirement_tests' => ['tested_by', 'finalized_by']],
            'activity remarks' => ['activity_remark_history' => ['created_by']],
            'requirement remarks' => ['requirement_remark_history' => ['created_by']],
            'project minutes' => ['project_minutes' => ['performed_by']],
            'project transactions' => ['project_transactions' => ['performed_by', 'reviewed_by']],
            'activity RTM history' => [
                'activity_rtms' => ['submitted_by', 'reviewed_by'],
                'activity_rtm_cycles' => ['submitted_by', 'reviewed_by'],
            ],
            'audit activity' => ['audit_logs' => ['actor_id']],
            'system settings' => ['system_settings' => ['updated_by']],
        ];

        $dependencies = [];
        foreach ($checks as $label => $tables) {
            $count = 0;
            foreach ($tables as $table => $columns) {
                $count += DB::table($table)
                    ->where(function ($query) use ($columns, $userId) {
                        foreach ($columns as $column) {
                            $query->orWhere($column, $userId);
                        }
                    })
                    ->when($table === 'users', fn ($query) => $query->where('user_id', '!=', $userId))
                    ->count();
            }

            if ($count > 0) {
                $dependencies[$label] = $count;
            }
        }

        return $dependencies;
    }
}
