<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('annual_plan_projects', function (Blueprint $table) {
            $table->id('annual_plan_project_id');
            $table->string('reference')->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('category');
            $table->decimal('budget', 18, 2)->default(0);
            $table->unsignedSmallInteger('financial_year');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('project_activity_catalogues', function (Blueprint $table) {
            $table->id('project_activity_catalogue_id');
            $table->string('category');
            $table->string('name');
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->unique(['category', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_activity_catalogues');
        Schema::dropIfExists('annual_plan_projects');
    }
};
