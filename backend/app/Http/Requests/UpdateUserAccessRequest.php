<?php

namespace App\Http\Requests;

use App\Enums\ProjectCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserAccessRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'action' => ['required', 'string', 'in:assign,revoke'],
            'role_id' => ['required', 'integer', 'exists:roles,role_id'],
            'category' => ['nullable', Rule::enum(ProjectCategory::class)],
            'assigned_by' => ['nullable', 'integer', 'exists:users,user_id'],
            'assigned_to' => ['nullable', 'date'],
            'revoked_by' => ['nullable', 'integer', 'exists:users,user_id'],
        ];
    }
}
