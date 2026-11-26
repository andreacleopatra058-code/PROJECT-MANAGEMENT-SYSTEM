<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropUnique(['reference', 'year']);
            $table->string('financial_year', 9)->nullable();
            $table->string('title')->nullable();
        });

        DB::table('annual_plan_projects')
            ->select(['annual_plan_project_id', 'year'])
            ->orderBy('annual_plan_project_id')
            ->each(function (object $annualPlan): void {
                $financialYear = ($annualPlan->year - 1).'/'.$annualPlan->year;

                DB::table('annual_plan_projects')
                    ->where('annual_plan_project_id', $annualPlan->annual_plan_project_id)
                    ->update([
                        'financial_year' => $financialYear,
                        'title' => "DICT ANNUAL PLAN FOR FINANCIAL YEAR {$financialYear}",
                    ]);
            });

        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropColumn('year');
            $table->string('financial_year', 9)->nullable(false)->change();
            $table->string('title')->nullable(false)->change();
            $table->unique(['reference', 'financial_year']);
        });
    }

    public function down(): void
    {
        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropUnique(['reference', 'financial_year']);
            $table->unsignedSmallInteger('year')->nullable();
        });

        DB::table('annual_plan_projects')
            ->select(['annual_plan_project_id', 'financial_year'])
            ->orderBy('annual_plan_project_id')
            ->each(function (object $annualPlan): void {
                DB::table('annual_plan_projects')
                    ->where('annual_plan_project_id', $annualPlan->annual_plan_project_id)
                    ->update(['year' => (int) substr($annualPlan->financial_year, 5, 4)]);
            });

        Schema::table('annual_plan_projects', function (Blueprint $table) {
            $table->dropColumn(['financial_year', 'title']);
            $table->unsignedSmallInteger('year')->nullable(false)->change();
            $table->unique(['reference', 'year']);
        });
    }
};
