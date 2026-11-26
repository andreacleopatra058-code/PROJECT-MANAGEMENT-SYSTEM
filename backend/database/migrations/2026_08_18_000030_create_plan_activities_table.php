<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plan_activities', function (Blueprint $table) {
            $table->id('plan_activity_id');
            $table->foreignId('project_id')->constrained('projects', 'project_id')->cascadeOnDelete();
            $table->string('name');
            $table->string('deliverable');
            $table->date('planned_start_date');
            $table->date('planned_end_date');
            $table->foreignId('responsible_user_id')->constrained('users', 'user_id');
            $table->date('actual_start_date')->nullable();
            $table->date('actual_end_date')->nullable();
            $table->string('status')->default('not_started');
            $table->text('remarks')->nullable();
            $table->boolean('is_key_deliverable')->default(false);
            $table->foreignId('created_by')->constrained('users', 'user_id');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('plan_activities');
    }
};
