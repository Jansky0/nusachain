<?php

namespace Modules\UserManagement\Http\Requests;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function rules(): array
    {
        $param = $this->route('user') ?? $this->route('id');
        $targetUser = $param instanceof User ? $param : User::find($param);
        $isEditingOwnAccount = $targetUser?->is($this->user()) ?? false;
        $isUpdate = $this->isMethod('PATCH') || $this->isMethod('PUT');
        $req = $isUpdate ? ['sometimes', 'required'] : ['required'];

        return [
            'nip' => [
                'sometimes',
                'nullable',
                'string',
                'max:30',
                Rule::unique('users', 'nip')->ignore($targetUser?->id),
            ],
            'name' => [...$req, 'string', 'max:100'],
            'email' => [
                ...$req,
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($targetUser?->id),
            ],
            'role' => [
                ...$req,
                Rule::enum(UserRole::class),
                Rule::when($isEditingOwnAccount, Rule::in([UserRole::Admin->value])),
            ],
            'instansi' => ['sometimes', 'nullable', 'string', 'max:120'],
            'wilayah_kerja' => ['sometimes', 'nullable', 'string', 'max:100'],
            'is_active' => [
                'sometimes',
                'boolean',
                Rule::when($isEditingOwnAccount, Rule::in([true, 1, '1'])),
            ],
            'password' => ['sometimes', 'nullable', 'string', 'min:8'],
        ];
    }

    public function messages(): array
    {
        return [
            'role.in' => 'Anda tidak dapat menurunkan role akun Anda sendiri.',
            'is_active.in' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
        ];
    }

    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }
}
