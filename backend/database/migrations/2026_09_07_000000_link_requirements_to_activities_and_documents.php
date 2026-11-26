<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_requirements', function (Blueprint $table): void {
            $table->foreignId('plan_activity_id')->nullable()->after('project_id')->constrained('plan_activities', 'plan_activity_id')->restrictOnDelete();
            $table->date('planned_start_date')->nullable()->after('description');
            $table->date('planned_end_date')->nullable()->after('planned_start_date');
            $table->index(['plan_activity_id', 'reference']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement(<<<'SQL'
                UPDATE project_requirements AS requirement
                SET plan_activity_id = activity.plan_activity_id,
                    reference = regexp_replace(requirement.reference, '^act:[0-9]+::', ''),
                    planned_start_date = activity.planned_start_date,
                    planned_end_date = activity.planned_end_date
                FROM plan_activities AS activity
                WHERE requirement.reference ~ '^act:[0-9]+::'
                  AND activity.plan_activity_id = substring(requirement.reference from '^act:([0-9]+)::')::bigint
                  AND activity.project_id = requirement.project_id
            SQL);

            DB::statement('CREATE UNIQUE INDEX project_requirements_activity_reference_unique ON project_requirements (plan_activity_id, LOWER(reference)) WHERE plan_activity_id IS NOT NULL');
        }

        Schema::table('project_documents', function (Blueprint $table): void {
            $table->foreignId('project_requirement_id')->nullable()->after('plan_activity_id')->constrained('project_requirements', 'project_requirement_id')->nullOnDelete();
            $table->index(['project_requirement_id', 'type', 'version']);
        });
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS project_requirements_activity_reference_unique');
        }

        Schema::table('project_documents', function (Blueprint $table): void {
            $table->dropForeign(['project_requirement_id']);
            $table->dropIndex(['project_requirement_id', 'type', 'version']);
            $table->dropColumn('project_requirement_id');
        });

        Schema::table('project_requirements', function (Blueprint $table): void {
            $table->dropForeign(['plan_activity_id']);
            $table->dropIndex(['plan_activity_id', 'reference']);
            $table->dropColumn(['plan_activity_id', 'planned_start_date', 'planned_end_date']);
        });
    }
};
