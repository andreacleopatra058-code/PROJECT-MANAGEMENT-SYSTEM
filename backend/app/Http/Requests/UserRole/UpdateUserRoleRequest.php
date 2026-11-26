<?php

namespace App\Http\Requests\UserRole;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'user_id' => ['sometimes', 'integer', 'exists:users,user_id'],
            'role_id' => ['sometimes', 'integer', 'exists:roles,role_id'],
            'status' => ['sometimes', 'string', 'max:25'],
            'assigned_at' => ['sometimes', 'nullable', 'date'],
            'assigned_to' => ['sometimes', 'nullable', 'date'],
            'assigned_by' => ['sometimes', 'nullable', 'integer', 'exists:users,user_id'],
            'revoked_at' => ['sometimes', 'nullable', 'date'],
            'revoked_by' => ['sometimes', 'nullable', 'integer', 'exists:users,user_id'],
        ];
    }
}
