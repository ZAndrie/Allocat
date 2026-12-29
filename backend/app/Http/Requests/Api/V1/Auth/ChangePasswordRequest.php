<?php

namespace App\Http\Requests\Api\V1\Auth;

use Illuminate\Foundation\Http\FormRequest;

class ChangePasswordRequest extends FormRequest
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
        $hasPassword = (bool) ($this->user()?->has_password ?? true);

        return [
            'current_password' => $hasPassword ? ['required', 'string'] : ['nullable', 'string'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'current_password.required' => 'Please enter your current password.',
            'password.min' => 'New password must be at least 6 characters.',
            'password.confirmed' => 'New passwords do not match.',
        ];
    }
}
