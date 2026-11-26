<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectApproval extends Model
{
    protected $primaryKey = 'project_approval_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['invalidated_at' => 'datetime'];
    }
}
