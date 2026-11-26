<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RequirementTest extends Model
{
    protected $primaryKey = 'requirement_test_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['tested_at' => 'date', 'finalized_at' => 'datetime'];
    }
}
