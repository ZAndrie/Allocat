<?php

namespace App\Http\Requests\Api\V1\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        if ($this->has('middle_initial')) {
            $raw = $this->input('middle_initial');
            $normalized = is_string($raw) ? strtoupper(trim(str_replace('.', '', $raw))) : null;
            $updates['middle_initial'] = $normalized !== '' ? $normalized : null;
        }
        if ($this->has('first_name') && is_string($this->input('first_name'))) {
            $updates['first_name'] = trim($this->input('first_name'));
        }
        if ($this->has('last_name') && is_string($this->input('last_name'))) {
            $updates['last_name'] = trim($this->input('last_name'));
        }
        if ($this->has('display_name') && is_string($this->input('display_name'))) {
            $updates['display_name'] = trim($this->input('display_name'));
        }
        if ($this->has('contact_number') && is_string($this->input('contact_number'))) {
            $updates['contact_number'] = trim($this->input('contact_number'));
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'first_name' => ['sometimes', 'string', 'min:1', 'max:60'],
            'middle_initial' => ['sometimes', 'nullable', 'string', 'regex:/^[A-Z]{1,2}$/'],
            'last_name' => ['sometimes', 'string', 'min:1', 'max:60'],
            'display_name' => ['sometimes', 'string', 'min:1', 'max:140'],
            'contact_number' => [
                'sometimes',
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
            'currency_code' => ['sometimes', 'string', Rule::in(['PHP', 'USD', 'EUR', 'GBP', 'JPY', 'SGD', 'AUD'])],
            'tracker_preset' => ['sometimes', 'string', Rule::in(['GENERAL', 'PROFESSIONAL', 'FREELANCER', 'STUDENT', 'MINIMAL'])],
            'color_theme' => ['sometimes', 'string', Rule::in([
                'charcoal-emerald',
                'navy-sage',
                'forest-ivory',
                'espresso-linen',
                'burgundy-cream',
                'slate-cobalt',
                'plum-sand',
                'olive-parchment',
                'terracotta-oat',
                'graphite-teal',
                'midnight-dark',
                'obsidian-gold',
                'ocean-night',
                'evergreen-dark',
            ])],
            'savings_target_percent' => ['sometimes', 'integer', 'min:0', 'max:90'],
            'enabled_modules' => ['sometimes', 'nullable', 'array'],
            'allowance_cycle' => ['sometimes', 'string', Rule::in(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'IRREGULAR'])],
            'next_allowance_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'rollover_mode' => ['sometimes', 'string', Rule::in(['SPREAD_REMAINING', 'CARRY_TOMORROW'])],
            'essential_daily_floor_cents' => ['sometimes', 'integer', 'min:0'],
            'sweep_prompt_hour' => ['sometimes', 'integer', 'min:0', 'max:23'],
            'default_sweep_bucket_id' => ['sometimes', 'nullable', 'uuid'],
            'simple_wallet_mode' => ['sometimes', 'boolean'],
            'cycle_base_daily_cents' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'yesterday_rollover_cents' => ['sometimes', 'integer'],
            'last_rollover_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'onboarding_completed' => ['sometimes', 'boolean'],
        ];
    }
}
