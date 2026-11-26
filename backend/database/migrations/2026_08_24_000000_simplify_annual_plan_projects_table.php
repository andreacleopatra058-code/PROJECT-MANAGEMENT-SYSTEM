<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropUnique(['reference']);
        });

        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->renameColumn('financial_year', 'year');
        });

        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropColumn(['name', 'description', 'category', 'budget', 'active']);
            $table->unique(['reference', 'year']);
        });
    }

    public function down(): void
    {
        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropUnique(['reference', 'year']);
            $table->string('name')->nullable();
            $table->text('description')->nullable();
            $table->string('category')->nullable();
            $table->decimal('budget', 18, 2)->default(0);
            $table->boolean('active')->default(true);
        });

        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->renameColumn('year', 'financial_year');
        });

        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->unique('reference');
        });
    }
};
