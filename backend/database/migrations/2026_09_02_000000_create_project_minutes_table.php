<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_minutes', function (Blueprint $table): void {
            $table->id('project_minute_id');
            $table->foreignId('project_id')->constrained('projects', 'project_id')->restrictOnDelete();
            $table->foreignId('performed_by')->constrained('users', 'user_id')->restrictOnDelete();
            $table->string('action', 100);
            $table->string('action_title', 150);
            $table->string('module', 80);
            $table->text('remarks');
            $table->string('subject_type', 80);
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('previous_status', 100)->nullable();
            $table->string('new_status', 100)->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['project_id', 'created_at']);
            $table->index(['project_id', 'action']);
            $table->index(['project_id', 'module']);
            $table->index(['subject_type', 'subject_id']);
        });

        Schema::table('project_approvals', function (Blueprint $table): void {
            $table->renameColumn('comments', 'remarks');
        });
        Schema::table('project_recommendations', function (Blueprint $table): void {
            $table->renameColumn('comments', 'remarks');
        });
        Schema::table('requirement_tests', function (Blueprint $table): void {
            $table->renameColumn('comments', 'remarks');
        });
        Schema::table('project_documents', function (Blueprint $table): void {
            $table->renameColumn('review_comments', 'review_remarks');
        });
    }

    public function down(): void
    {
        Schema::table('project_documents', function (Blueprint $table): void {
            $table->renameColumn('review_remarks', 'review_comments');
        });
        Schema::table('requirement_tests', function (Blueprint $table): void {
            $table->renameColumn('remarks', 'comments');
        });
        Schema::table('project_recommendations', function (Blueprint $table): void {
            $table->renameColumn('remarks', 'comments');
        });
        Schema::table('project_approvals', function (Blueprint $table): void {
            $table->renameColumn('remarks', 'comments');
        });
        Schema::dropIfExists('project_minutes');
    }
};
