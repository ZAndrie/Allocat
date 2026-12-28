<?php

namespace App\Http\Requests\Api\V1\Sync;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SyncPushRequest extends FormRequest
{
    public const SUPPORTED_ENTITIES = [
        'user_profile',
        'accounts',
        'buckets',
        'categories',
        'transactions',
        'split_rules',
        'quick_log_presets',
        'fixed_obligations',
        'debts',
        'streaks',
        'daily_snapshots',
        'shared_pot_contributors',
    ];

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
            'mutations' => ['required', 'array', 'max:500'],
            'mutations.*.seq' => ['nullable', 'integer', 'min:0'],
            'mutations.*.entity_type' => ['required', 'string', Rule::in(self::SUPPORTED_ENTITIES)],
            'mutations.*.entity_id' => ['required', 'uuid'],
            'mutations.*.operation' => ['required', 'string', Rule::in(['UPSERT', 'DELETE'])],
            'mutations.*.payload' => ['required', 'array'],
        ];
    }
}
