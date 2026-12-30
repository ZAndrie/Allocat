<?php

namespace App\Http\Requests\Api\V1\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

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
            'password' => ['required', 'string', Password::min(8)->letters()->numbers(), 'confirmed'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'current_password.required' => 'Please enter your current password.',
            'password.min' => 'New password must be at least 8 characters and include letters and numbers.',
            'password.letters' => 'New password must include at least one letter.',
            'password.numbers' => 'New password must include at least one number.',
            'password.confirmed' => 'New passwords do not match.',
        ];
    }
}
