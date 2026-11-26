<?php

namespace App\Http\Requests\UserRole;

use Illuminate\Foundation\Http\FormRequest;

class StoreUserRoleRequest extends FormRequest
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
            'user_id' => ['required', 'integer', 'exists:users,user_id'],
            'role_id' => ['required', 'integer', 'exists:roles,role_id'],
            'status' => ['sometimes', 'string', 'max:25'],
            'assigned_at' => ['sometimes', 'nullable', 'date'],
            'assigned_to' => ['sometimes', 'nullable', 'date'],
            'assigned_by' => ['sometimes', 'nullable', 'integer', 'exists:users,user_id'],
        ];
    }
}
