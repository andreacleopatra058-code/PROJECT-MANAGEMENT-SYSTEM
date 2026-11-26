<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_transactions', function (Blueprint $table): void {
            $table->id('project_transaction_id');
            $table->foreignId('project_id')->constrained('projects', 'project_id')->restrictOnDelete();
            $table->foreignId('performed_by')->constrained('users', 'user_id')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users', 'user_id')->restrictOnDelete();
            $table->string('module', 80);
            $table->string('action', 100);
            $table->string('operation', 30);
            $table->string('status', 30)->default('completed');
            $table->string('subject_type', 80);
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('previous_data')->nullable();
            $table->json('proposed_data')->nullable();
            $table->text('remarks');
            $table->text('review_remarks')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('applied_at')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'created_at']);
            $table->index(['project_id', 'module', 'status']);
            $table->index(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_transactions');
    }
};
