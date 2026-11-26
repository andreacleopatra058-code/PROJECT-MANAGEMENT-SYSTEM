<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activity_rtms', function (Blueprint $table) {
            $table->id('activity_rtm_id');
            $table->foreignId('project_id')->constrained('projects', 'project_id')->cascadeOnDelete();
            $table->foreignId('plan_activity_id')->unique()->constrained('plan_activities', 'plan_activity_id')->cascadeOnDelete();
            $table->string('status')->default('draft')->index();
            $table->unsignedInteger('current_cycle')->default(0);
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('submitted_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->text('decision_remarks')->nullable();
            $table->timestamps();
            $table->index(['project_id', 'status']);
        });

        Schema::create('activity_rtm_cycles', function (Blueprint $table) {
            $table->id('activity_rtm_cycle_id');
            $table->foreignId('activity_rtm_id')->constrained('activity_rtms', 'activity_rtm_id')->cascadeOnDelete();
            $table->unsignedInteger('cycle_number');
            $table->timestamp('submitted_at');
            $table->foreignId('submitted_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->text('submission_remarks');
            $table->string('decision')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->text('review_remarks')->nullable();
            $table->timestamps();
            $table->unique(['activity_rtm_id', 'cycle_number']);
        });

        $now = now();
        DB::table('plan_activities')->orderBy('plan_activity_id')->get()->each(function ($activity) use ($now): void {
            $requirements = DB::table('project_requirements')->where('project_id', $activity->project_id)->where('plan_activity_id', $activity->plan_activity_id);
            $count = (clone $requirements)->count();
            $rejected = (clone $requirements)->where('review_status', 'rejected')->exists();
            $allApproved = $count > 0 && ! (clone $requirements)->where(function ($query) {
                $query->whereNull('review_status')->orWhere('review_status', '!=', 'approved');
            })->exists();
            $project = DB::table('projects')->where('project_id', $activity->project_id)->first();
            $selected = isset($project->rtm_activity_id) && (int) $project->rtm_activity_id === (int) $activity->plan_activity_id;
            $status = $allApproved ? 'approved' : ($rejected ? 'returned' : 'draft');
            if ($selected && in_array($project->rtm_status, ['under_review', 'returned'], true)) {
                $status = $project->rtm_status;
            }

            DB::table('activity_rtms')->insert([
                'project_id' => $activity->project_id,
                'plan_activity_id' => $activity->plan_activity_id,
                'status' => $status,
                'current_cycle' => $selected && $project->rtm_submitted_at ? 1 : 0,
                'submitted_at' => $selected ? $project->rtm_submitted_at : null,
                'submitted_by' => $selected ? $project->rtm_submitted_by : null,
                'reviewed_at' => $allApproved ? (clone $requirements)->max('reviewed_at') : null,
                'reviewed_by' => $allApproved ? (clone $requirements)->orderByDesc('reviewed_at')->value('reviewed_by') : null,
                'decision_remarks' => $allApproved ? 'Migrated from approved requirement reviews.' : null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_rtm_cycles');
        Schema::dropIfExists('activity_rtms');
    }
};
