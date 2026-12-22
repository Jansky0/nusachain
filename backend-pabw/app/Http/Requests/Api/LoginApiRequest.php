<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class LoginApiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'login' => ['required_without:email', 'nullable', 'string', 'max:255'],
            'email' => ['required_without:login', 'nullable', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ];
    }

    public function messages(): array
    {
        return [
            'login.required_without' => 'NIP atau Email dinas wajib diisi.',
            'email.required_without' => 'NIP atau Email dinas wajib diisi.',
            'password.required' => 'Kata sandi wajib diisi.',
        ];
    }
}
