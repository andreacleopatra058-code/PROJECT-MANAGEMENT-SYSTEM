<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_documents', function (Blueprint $table) {
            $table->id('project_document_id');
            $table->foreignId('project_id')->constrained('projects', 'project_id')->cascadeOnDelete();
            $table->foreignId('plan_activity_id')->nullable()->constrained('plan_activities', 'plan_activity_id')->nullOnDelete();
            $table->string('type');
            $table->string('name');
            $table->string('path');
            $table->unsignedInteger('version')->default(1);
            $table->string('review_status')->default('pending');
            $table->foreignId('uploaded_by')->constrained('users', 'user_id');
            $table->foreignId('reviewed_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->text('review_comments')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('superseded_at')->nullable();
            $table->timestamps();
            $table->index(['project_id', 'type', 'version']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_documents');
    }
};
