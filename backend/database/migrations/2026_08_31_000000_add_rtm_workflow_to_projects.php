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
            $table->string('rtm_status')->default('draft')->after('implementation_plan_status');
            $table->timestamp('rtm_submitted_at')->nullable()->after('plan_submitted_at');
            $table->foreignId('rtm_submitted_by')->nullable()->after('rtm_submitted_at')->constrained('users', 'user_id')->nullOnDelete();
            $table->index('rtm_status');
        });

        DB::table('projects')
            ->whereExists(function ($query) {
                $query->selectRaw('1')
                    ->from('project_approvals')
                    ->whereColumn('project_approvals.project_id', 'projects.project_id')
                    ->where('type', 'rtm')
                    ->where('decision', 'approved')
                    ->whereNull('invalidated_at');
            })
            ->update(['rtm_status' => 'approved']);
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropForeign(['rtm_submitted_by']);
            $table->dropIndex(['rtm_status']);
            $table->dropColumn(['rtm_status', 'rtm_submitted_at', 'rtm_submitted_by']);
        });
    }
};
