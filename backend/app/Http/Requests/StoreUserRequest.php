<?php

namespace App\Http\Requests;

use App\Enums\ProjectCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:50'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'status' => ['sometimes', Rule::in(['0', '1'])],
            'roles' => ['sometimes', 'array'],
            'roles.*' => ['integer', 'exists:roles,role_id'],
            'category' => ['nullable', Rule::enum(ProjectCategory::class)],
        ];
    }
}
