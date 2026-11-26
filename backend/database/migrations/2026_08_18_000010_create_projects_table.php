<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id('project_id');
            $table->string('annual_plan_reference')->nullable();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('category');
            $table->string('activity_name')->nullable();
            $table->decimal('budget', 18, 2)->default(0);
            $table->string('phase')->default('registration');
            $table->string('status')->default('draft');
            $table->unsignedInteger('overall_progress')->default(0);
            $table->foreignId('reviewer_id')->constrained('users', 'user_id');
            $table->foreignId('planner_id')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->foreignId('pca_id')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->foreignId('created_by')->constrained('users', 'user_id');
            $table->foreignId('updated_by')->constrained('users', 'user_id');
            $table->timestamps();
            $table->index(['phase', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
