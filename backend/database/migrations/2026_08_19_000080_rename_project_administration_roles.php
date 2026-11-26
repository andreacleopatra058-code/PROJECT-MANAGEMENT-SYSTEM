<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('roles')
            ->where('name', 'Project Coordinator / Approver')
            ->update([
                'name' => 'Project Approver',
                'description' => 'PCA: recommends and approves or rejects routed projects',
                'updated_at' => now(),
            ]);

        DB::table('roles')
            ->where('name', 'System Administrator')
            ->update([
                'name' => 'Project Admin',
                'description' => 'SA: system-wide user, role, permission, and configuration administration',
                'updated_at' => now(),
            ]);

        DB::table('users')
            ->where('name', 'System Administrator')
            ->whereIn('email', ['sa@example.com', 'sa@nssf.go.tz'])
            ->update(['name' => 'Project Admin', 'updated_at' => now()]);
    }

    public function down(): void
    {
        DB::table('roles')->where('name', 'Project Approver')->update([
            'name' => 'Project Coordinator / Approver',
            'updated_at' => now(),
        ]);
        DB::table('roles')->where('name', 'Project Admin')->update([
            'name' => 'System Administrator',
            'updated_at' => now(),
        ]);
    }
};
