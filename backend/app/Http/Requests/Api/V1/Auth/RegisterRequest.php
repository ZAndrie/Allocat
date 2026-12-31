<?php

namespace App\Http\Requests\Api\V1\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $middle = $this->input('middle_initial');
        $normalizedMiddle = is_string($middle)
            ? strtoupper(trim(str_replace('.', '', $middle)))
            : null;

        $this->merge([
            'last_name' => is_string($this->input('last_name')) ? trim($this->input('last_name')) : $this->input('last_name'),
            'first_name' => is_string($this->input('first_name')) ? trim($this->input('first_name')) : $this->input('first_name'),
            'middle_initial' => $normalizedMiddle !== '' ? $normalizedMiddle : null,
            'email' => is_string($this->input('email')) ? strtolower(trim($this->input('email'))) : $this->input('email'),
            'contact_number' => is_string($this->input('contact_number')) ? trim($this->input('contact_number')) : $this->input('contact_number'),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'last_name' => ['required', 'string', 'max:60'],
            'first_name' => ['required', 'string', 'max:60'],
            'middle_initial' => ['nullable', 'string', 'regex:/^[A-Z]{1,2}$/'],
            'email' => ['required', 'string', 'email', 'max:160', Rule::unique('users', 'email')],
            'contact_number' => [
                'required',
                'string',
                'max:32',
                'regex:/^[\d+\-\s()]+$/',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $digits = preg_replace('/\D+/', '', (string) $value) ?? '';
                    if (strlen($digits) < 7 || strlen($digits) > 15) {
                        $fail('Please enter a valid contact number.');
                    }
                },
            ],
            'password' => ['required', 'string', Password::min(8)->letters()->numbers(), 'confirmed'],
            'accepted_terms' => ['required', 'accepted'],
            'terms_version' => ['nullable', 'string', 'max:32'],
            'auto_login' => ['nullable', 'boolean'],
            'device_name' => ['nullable', 'string', 'max:80'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'last_name.required' => 'Please enter your last name.',
            'first_name.required' => 'Please enter your first name.',
            'middle_initial.regex' => 'Middle initial should contain letters only (e.g., M).',
            'email.required' => 'Please enter your email address.',
            'email.email' => 'Please enter a valid email address.',
            'email.unique' => 'An account with this email already exists. Try signing in instead.',
            'contact_number.required' => 'Please enter your contact number.',
            'contact_number.regex' => 'Please enter a valid contact number.',
            'password.min' => 'Password must be at least 8 characters and include letters and numbers.',
            'password.letters' => 'Password must include at least one letter.',
            'password.numbers' => 'Password must include at least one number.',
            'password.confirmed' => 'Passwords do not match.',
            'accepted_terms.required' => 'Please read and accept the Terms of Service and Privacy Policy.',
            'accepted_terms.accepted' => 'Please read and accept the Terms of Service and Privacy Policy.',
        ];
    }
}
