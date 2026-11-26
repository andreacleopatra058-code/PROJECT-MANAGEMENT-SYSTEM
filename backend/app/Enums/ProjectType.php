<?php

namespace App\Enums;

enum ProjectType: string
{
    case NewImplementation = 'new_implementation';
    case Enhancement = 'enhancement';

    public function label(): string
    {
        return match ($this) {
            self::NewImplementation => 'New Implementation',
            self::Enhancement => 'Enhancement',
        };
    }
}
