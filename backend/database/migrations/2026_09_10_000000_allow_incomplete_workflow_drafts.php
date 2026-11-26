<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table): void {
            $table->string('name')->nullable()->change();
            $table->string('category')->nullable()->change();
            $table->decimal('budget', 18, 2)->nullable()->default(null)->change();
        });

        Schema::table('plan_activities', function (Blueprint $table): void {
            $table->string('name')->nullable()->change();
            $table->string('deliverable')->nullable()->change();
            $table->date('planned_start_date')->nullable()->change();
            $table->date('planned_end_date')->nullable()->change();
            $table->foreignId('responsible_user_id')->nullable()->change();
        });

        Schema::table('project_requirements', function (Blueprint $table): void {
            $table->string('reference')->nullable()->change();
            $table->text('description')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table): void {
            $table->string('name')->nullable(false)->change();
            $table->string('category')->nullable(false)->change();
            $table->decimal('budget', 18, 2)->nullable(false)->default(0)->change();
        });

        Schema::table('plan_activities', function (Blueprint $table): void {
            $table->string('name')->nullable(false)->change();
            $table->string('deliverable')->nullable(false)->change();
            $table->date('planned_start_date')->nullable(false)->change();
            $table->date('planned_end_date')->nullable(false)->change();
            $table->foreignId('responsible_user_id')->nullable(false)->change();
        });

        Schema::table('project_requirements', function (Blueprint $table): void {
            $table->string('reference')->nullable(false)->change();
            $table->text('description')->nullable(false)->change();
        });
    }
};
