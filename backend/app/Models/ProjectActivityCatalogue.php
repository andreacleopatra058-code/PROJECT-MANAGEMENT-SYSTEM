<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectActivityCatalogue extends Model
{
    protected $primaryKey = 'project_activity_catalogue_id';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['active' => 'boolean'];
    }
}
