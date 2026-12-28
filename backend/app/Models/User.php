<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'id',
    'first_name',
    'middle_initial',
    'last_name',
    'display_name',
    'email',
    'contact_number',
    'password',
    'is_demo',
    'currency_code',
    'tracker_preset',
    'color_theme',
    'savings_target_percent',
    'enabled_modules',
    'allowance_cycle',
    'next_allowance_date',
    'rollover_mode',
    'essential_daily_floor_cents',
    'sweep_prompt_hour',
    'default_sweep_bucket_id',
    'simple_wallet_mode',
    'cycle_base_daily_cents',
    'yesterday_rollover_cents',
    'last_rollover_date',
    'onboarding_completed',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasUuids, Notifiable;

    /**
     * Compose the formatted display name from structured name parts.
     */
    public static function composeDisplayName(
        string $firstName,
        ?string $middleInitial,
        string $lastName
    ): string {
        $first = trim($firstName);
        $last = trim($lastName);
        $middle = strtoupper(trim(str_replace('.', '', (string) $middleInitial)));

        return $middle !== ''
            ? "{$first} {$middle}. {$last}"
            : "{$first} {$last}";
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_demo' => 'boolean',
            'savings_target_percent' => 'integer',
            'enabled_modules' => 'array',
            'essential_daily_floor_cents' => 'integer',
            'sweep_prompt_hour' => 'integer',
            'simple_wallet_mode' => 'boolean',
            'cycle_base_daily_cents' => 'integer',
            'yesterday_rollover_cents' => 'integer',
            'onboarding_completed' => 'boolean',
        ];
    }
}
