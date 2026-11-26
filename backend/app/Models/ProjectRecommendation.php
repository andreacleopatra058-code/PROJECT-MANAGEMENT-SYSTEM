<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectRecommendation extends Model
{
    protected $primaryKey = 'project_recommendation_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['decided_at' => 'datetime'];
    }
}
