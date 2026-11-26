<?php

namespace App\Enums;

enum ProjectCategory: string
{
    case System = 'System';
    case Infrastructure = 'Infrastructure';
    case Security = 'Security';
}
