<?php

namespace App\Http\Requests\Role;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRoleRequest extends FormRequest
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
        $roleId = $this->route('role');

        return [
            'name' => [
                'sometimes',
                'string',
                'max:50',
                Rule::unique('roles', 'name')->ignore($roleId, 'role_id'),
            ],
            'description' => ['sometimes', 'string', 'max:2000'],
        ];
    }
}
