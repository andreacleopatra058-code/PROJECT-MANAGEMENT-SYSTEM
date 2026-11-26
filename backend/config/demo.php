<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Opt-in staging demonstration data
    |--------------------------------------------------------------------------
    |
    | Staging data is never created by the default DatabaseSeeder. Both values
    | must be provided explicitly when StagingDemoSeeder or StagingUserSeeder
    | is invoked.
    |
    */

    'seeding_enabled' => (bool) env('ALLOW_DEMO_SEEDING', false),

    'user_password' => env('DEMO_USER_PASSWORD'),
];
