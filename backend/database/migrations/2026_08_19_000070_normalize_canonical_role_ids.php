<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Keep the five canonical roles on stable, documented identifiers while
     * preserving all existing user assignments and permission mappings.
     */
    public function up(): void
    {
        $canonicalRoles = [
            1 => ['name' => 'Project Reviewer', 'description' => 'PR: registers, reviews, and closes authorized projects'],
            2 => ['name' => 'Project Planner', 'description' => 'PP: plans and executes assigned projects'],
            3 => ['name' => 'Project Coordinator / Approver', 'description' => 'PCA: recommends and approves the same routed projects'],
            4 => ['name' => 'System Administrator', 'description' => 'SA: system-wide user, role, permission, and configuration administration'],
            5 => ['name' => 'System Auditor', 'description' => 'AUD: strictly read-only audit and project access'],
        ];

        DB::transaction(function () use ($canonicalRoles): void {
            $canonicalNames = collect($canonicalRoles)->pluck('name')->all();
            $roles = DB::table('roles')
                ->whereIn('name', $canonicalNames)
                ->get()
                ->keyBy('name');

            foreach ($canonicalRoles as $targetId => $definition) {
                if (! $roles->has($definition['name'])) {
                    DB::table('roles')->insert([
                        'role_id' => 800000000 + $targetId,
                        'name' => $definition['name'],
                        'description' => $definition['description'],
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }

            $roles = DB::table('roles')
                ->whereIn('name', $canonicalNames)
                ->get()
                ->keyBy('name');

            $occupiedByOtherRoles = DB::table('roles')
                ->whereIn('role_id', array_keys($canonicalRoles))
                ->whereNotIn('name', $canonicalNames)
                ->pluck('name');

            if ($occupiedByOtherRoles->isNotEmpty()) {
                throw new RuntimeException(
                    'Cannot normalize role IDs because IDs 1-5 are occupied by non-canonical roles: '
                    .$occupiedByOtherRoles->implode(', ')
                );
            }

            foreach ($canonicalRoles as $targetId => $definition) {
                $role = $roles->get($definition['name']);
                $temporaryId = 900000000 + $targetId;

                if (DB::table('roles')->where('role_id', $temporaryId)->exists()) {
                    throw new RuntimeException("Temporary role ID {$temporaryId} is already in use.");
                }

                DB::table('roles')->insert([
                    'role_id' => $temporaryId,
                    'name' => "__role_id_migration_{$targetId}",
                    'description' => $role->description,
                    'created_at' => $role->created_at,
                    'updated_at' => $role->updated_at,
                ]);

                DB::table('user_roles')
                    ->where('role_id', $role->role_id)
                    ->update(['role_id' => $temporaryId]);
                DB::table('role_permissions')
                    ->where('role_id', $role->role_id)
                    ->update(['role_id' => $temporaryId]);
            }

            DB::table('roles')
                ->whereIn('name', $canonicalNames)
                ->delete();

            foreach ($canonicalRoles as $targetId => $definition) {
                $role = $roles->get($definition['name']);

                DB::table('roles')->insert([
                    'role_id' => $targetId,
                    'name' => $definition['name'],
                    'description' => $role->description,
                    'created_at' => $role->created_at,
                    'updated_at' => now(),
                ]);

                $temporaryId = 900000000 + $targetId;
                DB::table('user_roles')
                    ->where('role_id', $temporaryId)
                    ->update(['role_id' => $targetId]);
                DB::table('role_permissions')
                    ->where('role_id', $temporaryId)
                    ->update(['role_id' => $targetId]);
                DB::table('roles')->where('role_id', $temporaryId)->delete();
            }

            $this->resetRoleIdSequence();
        });
    }

    public function down(): void
    {
        // The normalized IDs are a permanent public contract. Reversing them
        // would make API payloads and existing integrations ambiguous.
    }

    private function resetRoleIdSequence(): void
    {
        $driver = DB::connection()->getDriverName();

        if ($driver === 'pgsql') {
            DB::statement(
                "SELECT setval(pg_get_serial_sequence('roles', 'role_id'), (SELECT MAX(role_id) FROM roles))"
            );
        } elseif ($driver === 'mysql') {
            DB::statement('ALTER TABLE roles AUTO_INCREMENT = 6');
        } elseif ($driver === 'sqlite') {
            DB::table('sqlite_sequence')->updateOrInsert(
                ['name' => 'roles'],
                ['seq' => DB::table('roles')->max('role_id')]
            );
        }
    }
};
