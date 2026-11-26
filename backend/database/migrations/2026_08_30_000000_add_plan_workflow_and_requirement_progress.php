<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->string('implementation_plan_status')->default('draft')->after('status');
            $table->timestamp('plan_submitted_at')->nullable()->after('submitted_at');
            $table->foreignId('plan_submitted_by')->nullable()->after('plan_submitted_at')->constrained('users', 'user_id')->nullOnDelete();
            $table->index('implementation_plan_status');
        });

        DB::table('projects')
            ->whereExists(function ($query) {
                $query->selectRaw('1')
                    ->from('project_approvals')
                    ->whereColumn('project_approvals.project_id', 'projects.project_id')
                    ->where('type', 'implementation_plan')
                    ->where('decision', 'approved')
                    ->whereNull('invalidated_at');
            })
            ->update(['implementation_plan_status' => 'approved']);

        Schema::table('project_requirements', function (Blueprint $table) {
            $table->date('actual_start_date')->nullable()->after('status');
            $table->date('actual_end_date')->nullable()->after('actual_start_date');
            $table->text('remarks')->nullable()->after('actual_end_date');
        });

        Schema::create('requirement_remark_history', function (Blueprint $table) {
            $table->id('requirement_remark_history_id');
            $table->foreignId('project_requirement_id')->constrained('project_requirements', 'project_requirement_id')->cascadeOnDelete();
            $table->text('remarks');
            $table->foreignId('created_by')->constrained('users', 'user_id');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('requirement_remark_history');

        Schema::table('project_requirements', function (Blueprint $table) {
            $table->dropColumn(['actual_start_date', 'actual_end_date', 'remarks']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->dropForeign(['plan_submitted_by']);
            $table->dropIndex(['implementation_plan_status']);
            $table->dropColumn(['implementation_plan_status', 'plan_submitted_at', 'plan_submitted_by']);
        });
    }
};
