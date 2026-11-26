<?php

namespace Database\Seeders;

use App\Models\ProjectActivityCatalogue;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Database\Seeder;

class OperationalConfigurationSeeder extends Seeder
{
    public function run(): void
    {
        foreach ([
            'System' => ['Requirements Analysis', 'Software Development', 'System Integration'],
            'Infrastructure' => ['Network Deployment', 'Server Installation', 'Data Centre Upgrade'],
            'Security' => ['Security Assessment', 'Penetration Testing', 'Control Remediation'],
        ] as $category => $activities) {
            foreach ($activities as $name) {
                ProjectActivityCatalogue::query()->firstOrCreate(compact('category', 'name'), ['active' => true]);
            }
        }

        $admin = User::query()->orderBy('user_id')->first();
        if ($admin) {
            foreach ([
                ['key' => 'deadline_alert_days', 'value' => '7', 'type' => 'integer', 'description' => 'Days before an activity deadline to notify the planner'],
                ['key' => 'organization_name', 'value' => 'NSSF', 'type' => 'string', 'description' => 'Organization name used in reports'],
            ] as $setting) {
                SystemSetting::query()->firstOrCreate(['key' => $setting['key']], $setting + ['updated_by' => $admin->user_id]);
            }
        }
    }
}
