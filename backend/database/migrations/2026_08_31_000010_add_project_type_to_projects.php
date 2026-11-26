<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->enum('project_type', ['new_implementation', 'enhancement'])
                ->default('new_implementation')
                ->after('name');
            $table->index('project_type');
        });

        DB::table('projects')->update(['project_type' => 'new_implementation']);
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropIndex(['project_type']);
            $table->dropColumn('project_type');
        });
    }
};
