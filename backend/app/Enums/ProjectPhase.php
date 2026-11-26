<?php

namespace App\Enums;

enum ProjectPhase: string
{
    case Registration = 'registration';
    case Planning = 'planning';
    case Execution = 'execution';
    case Closure = 'closure';
    case Archived = 'archived';
}
