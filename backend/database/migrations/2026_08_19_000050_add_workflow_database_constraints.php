<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }
        $constraints = [
            "ALTER TABLE projects ADD CONSTRAINT projects_phase_check CHECK (phase IN ('registration','planning','execution','closure','archived'))",
            "ALTER TABLE projects ADD CONSTRAINT projects_status_check CHECK (status IN ('draft','not_started','planning','ongoing','ready_for_closure','closed'))",
            'ALTER TABLE projects ADD CONSTRAINT projects_progress_check CHECK (overall_progress BETWEEN 0 AND 100)',
            "ALTER TABLE plan_activities ADD CONSTRAINT plan_activity_status_check CHECK (status IN ('not_started','ongoing','completed'))",
            'ALTER TABLE plan_activities ADD CONSTRAINT plan_activity_dates_check CHECK (planned_end_date >= planned_start_date AND (actual_end_date IS NULL OR actual_start_date IS NOT NULL))',
            "ALTER TABLE project_requirements ADD CONSTRAINT project_requirement_status_check CHECK (status IN ('pending','ongoing','completed','rejected'))",
            "ALTER TABLE requirement_tests ADD CONSTRAINT requirement_test_type_check CHECK (type IN ('FAT','SAT','UAT'))",
            "ALTER TABLE requirement_tests ADD CONSTRAINT requirement_test_result_check CHECK (result IN ('pass','fail'))",
        ];
        foreach ($constraints as $statement) {
            DB::statement($statement);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }
        foreach (['projects_phase_check', 'projects_status_check', 'projects_progress_check'] as $name) {
            DB::statement("ALTER TABLE projects DROP CONSTRAINT IF EXISTS $name");
        }
        foreach (['plan_activity_status_check', 'plan_activity_dates_check'] as $name) {
            DB::statement("ALTER TABLE plan_activities DROP CONSTRAINT IF EXISTS $name");
        }
        DB::statement('ALTER TABLE project_requirements DROP CONSTRAINT IF EXISTS project_requirement_status_check');
        foreach (['requirement_test_type_check', 'requirement_test_result_check'] as $name) {
            DB::statement("ALTER TABLE requirement_tests DROP CONSTRAINT IF EXISTS $name");
        }
    }
};
