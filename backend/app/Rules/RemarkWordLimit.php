<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class RemarkWordLimit implements ValidationRule
{
    public function __construct(private readonly int $minimum = 4, private readonly int $maximum = 150) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            $fail('The :attribute must be a string.');

            return;
        }

        preg_match_all('/[\p{L}\p{N}]+(?:[\'’\-][\p{L}\p{N}]+)*/u', trim($value), $words);
        $wordCount = count($words[0]);

        if ($wordCount < $this->minimum || $wordCount > $this->maximum) {
            $fail("The :attribute must contain between {$this->minimum} and {$this->maximum} words.");
        }
    }
}
