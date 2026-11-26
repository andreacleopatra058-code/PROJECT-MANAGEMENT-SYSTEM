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
            $table->string('review_status')->default('pending')->after('status');
            $table->text('review_remarks')->nullable()->after('review_status');
            $table->foreignId('reviewed_by')->nullable()->after('review_remarks')->constrained('users', 'user_id')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable()->after('reviewed_by');
            $table->index(['project_id', 'review_status']);
        });

        DB::table('project_requirements')
            ->where('status', 'rejected')
            ->update(['review_status' => 'rejected']);

        DB::table('project_requirements')
            ->whereIn('project_id', DB::table('projects')->where('rtm_status', 'approved')->select('project_id'))
            ->update(['review_status' => 'approved']);

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE project_requirements DROP CONSTRAINT IF EXISTS project_requirement_status_check');
        }

        DB::table('project_requirements')
            ->whereIn('status', ['pending', 'rejected'])
            ->update(['status' => 'not_started']);

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE project_requirements ALTER COLUMN status SET DEFAULT 'not_started'");
            DB::statement("ALTER TABLE project_requirements ADD CONSTRAINT project_requirement_status_check CHECK (status IN ('not_started','ongoing','completed'))");
            DB::statement("ALTER TABLE project_requirements ADD CONSTRAINT project_requirement_review_status_check CHECK (review_status IN ('pending','approved','rejected'))");
        } else {
            Schema::table('project_requirements', function (Blueprint $table): void {
                $table->string('status')->default('not_started')->change();
            });
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE project_requirements DROP CONSTRAINT IF EXISTS project_requirement_review_status_check');
            DB::statement('ALTER TABLE project_requirements DROP CONSTRAINT IF EXISTS project_requirement_status_check');
            DB::statement("ALTER TABLE project_requirements ALTER COLUMN status SET DEFAULT 'pending'");
        } else {
            Schema::table('project_requirements', function (Blueprint $table): void {
                $table->string('status')->default('pending')->change();
            });
        }

        DB::table('project_requirements')->where('status', 'not_started')->update(['status' => 'pending']);

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE project_requirements ADD CONSTRAINT project_requirement_status_check CHECK (status IN ('pending','ongoing','completed','rejected'))");
        }

        Schema::table('project_requirements', function (Blueprint $table): void {
            $table->dropForeign(['reviewed_by']);
            $table->dropIndex(['project_id', 'review_status']);
            $table->dropColumn(['review_status', 'review_remarks', 'reviewed_by', 'reviewed_at']);
        });
    }
};
