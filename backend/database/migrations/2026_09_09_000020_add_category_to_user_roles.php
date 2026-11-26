<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_roles', function (Blueprint $table) {
            $table->string('category', 40)->nullable()->after('role_id');
            $table->index(['role_id', 'category', 'status'], 'user_roles_role_category_status_index');
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("CREATE UNIQUE INDEX user_roles_one_active_pca_per_category ON user_roles (category) WHERE category IS NOT NULL AND status = 'active' AND revoked_at IS NULL");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS user_roles_one_active_pca_per_category');
        }
        Schema::table('user_roles', function (Blueprint $table) {
            $table->dropIndex('user_roles_role_category_status_index');
            $table->dropColumn('category');
        });
    }
};
