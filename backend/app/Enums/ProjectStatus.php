<?php

namespace App\Enums;

enum ProjectStatus: string
{
    case Draft = 'draft';
    case NotStarted = 'not_started';
    case Planning = 'planning';
    case Ongoing = 'ongoing';
    case ReadyForClosure = 'ready_for_closure';
    case Closed = 'closed';
}
