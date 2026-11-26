<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $systemAdministratorRoleId = DB::table('roles')->where('name', 'System Administrator')->value('role_id');
        if (! $systemAdministratorRoleId) {
            $systemAdministratorRoleId = DB::table('roles')->insertGetId([
                'name' => 'System Administrator',
                'description' => 'SA: system-wide user, role, permission, and configuration administration',
                'created_at' => now(),
                'updated_at' => now(),
            ], 'role_id');
        }
        $legacyAdminRoleId = DB::table('roles')->where('name', 'admin')->value('role_id');
        $legacyUserRoleId = DB::table('roles')->where('name', 'user')->value('role_id');

        if ($systemAdministratorRoleId && $legacyAdminRoleId) {
            $legacyAssignments = DB::table('user_roles')
                ->where('role_id', $legacyAdminRoleId)
                ->where('status', 'active')
                ->whereNull('revoked_at')
                ->get();

            foreach ($legacyAssignments as $assignment) {
                $alreadyAssigned = DB::table('user_roles')
                    ->where('user_id', $assignment->user_id)
                    ->where('role_id', $systemAdministratorRoleId)
                    ->where('status', 'active')
                    ->whereNull('revoked_at')
                    ->exists();

                if (! $alreadyAssigned) {
                    DB::table('user_roles')->insert([
                        'user_id' => $assignment->user_id,
                        'role_id' => $systemAdministratorRoleId,
                        'assigned_at' => now(),
                        'assigned_by' => $assignment->assigned_by ?? $assignment->user_id,
                        'status' => 'active',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }
        }

        $legacyRoleIds = array_values(array_filter([$legacyAdminRoleId, $legacyUserRoleId]));
        if ($legacyRoleIds !== []) {
            DB::table('user_roles')->whereIn('role_id', $legacyRoleIds)->delete();
            DB::table('roles')->whereIn('role_id', $legacyRoleIds)->delete();
        }

        $this->renameSeededAccount('admin@example.com', 'sa@example.com');
        $this->renameSeededAccount('admin@nssf.go.tz', 'sa@nssf.go.tz');
    }

    public function down(): void
    {
        // Intentionally irreversible: eliminated roles and unsafe default access
        // must not be recreated by an application rollback.
    }

    private function renameSeededAccount(string $oldEmail, string $newEmail): void
    {
        if (DB::table('users')->where('email', $oldEmail)->exists()
            && ! DB::table('users')->where('email', $newEmail)->exists()) {
            DB::table('users')->where('email', $oldEmail)->update([
                'email' => $newEmail,
                'name' => 'System Administrator',
                'updated_at' => now(),
            ]);
        }
    }
};
