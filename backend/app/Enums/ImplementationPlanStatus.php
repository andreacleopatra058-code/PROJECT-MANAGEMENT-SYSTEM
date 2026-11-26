<?php

namespace App\Enums;

enum ImplementationPlanStatus: string
{
    case Draft = 'draft';
    case UnderReview = 'under_review';
    case Returned = 'returned';
    case Approved = 'approved';
}
