<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::query()->firstOrCreate(
            ['email' => 'admin@example.com'],
            [
                'name' => 'System Admin',
                'status' => '1',
                'password' => 'password',
                'created_by' => 0,
                'updated_by' => 0,
            ],
        );

        if ((int) $admin->created_by === 0) {
            $admin->forceFill([
                'created_by' => $admin->user_id,
                'updated_by' => $admin->user_id,
            ])->save();
        }

        $adminRole = Role::query()->where('name', 'admin')->first();

        if ($adminRole && ! $admin->hasRole('admin')) {
            $admin->assignRole($adminRole, $admin->user_id);
        }
    }
}
