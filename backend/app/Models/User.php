<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'first_name',
    'middle_initial',
    'last_name',
    'display_name',
    'email',
    'avatar_url',
    'contact_number',
    'password',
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
#[Hidden(['password', 'remember_token', 'google_access_token', 'google_refresh_token'])]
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
     * Opportunistically prune this user's personal access tokens that have
     * already exceeded the configured sliding idle timeout.
     */
    public function pruneExpiredIdleTokens(): void
    {
        $idleMinutes = (int) config('sanctum.idle_timeout_minutes', 10);
        if ($idleMinutes <= 0) {
            return;
        }

        $cutoff = now()->subMinutes($idleMinutes);

        $this->tokens()
            ->where(function ($query) use ($cutoff): void {
                $query
                    ->where(function ($q) use ($cutoff): void {
                        $q->whereNotNull('last_used_at')->where('last_used_at', '<', $cutoff);
                    })
                    ->orWhere(function ($q) use ($cutoff): void {
                        $q->whereNull('last_used_at')->where('created_at', '<', $cutoff);
                    });
            })
            ->delete();
    }

    public function isAdmin(): bool
    {
        if ((bool) ($this->is_admin ?? false)) {
            return true;
        }

        $allowlist = config('app.admin_emails', []);

        return is_array($allowlist) && in_array(strtolower((string) $this->email), $allowlist, true);
    }

    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }

    public function accounts(): HasMany
    {
        return $this->hasMany(Account::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function securityEvents(): HasMany
    {
        return $this->hasMany(SecurityEvent::class);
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
            'terms_accepted_at' => 'datetime',
            'password' => 'hashed',
            'has_password' => 'boolean',
            'is_demo' => 'boolean',
            'is_admin' => 'boolean',
            'suspended_at' => 'datetime',
            'savings_target_percent' => 'integer',
            'enabled_modules' => 'array',
            'essential_daily_floor_cents' => 'integer',
            'sweep_prompt_hour' => 'integer',
            'simple_wallet_mode' => 'boolean',
            'cycle_base_daily_cents' => 'integer',
            'yesterday_rollover_cents' => 'integer',
            'onboarding_completed' => 'boolean',
            'google_access_token' => 'encrypted',
            'google_refresh_token' => 'encrypted',
            'google_token_expires_at' => 'datetime',
            'google_scopes' => 'array',
            'google_last_synced_at' => 'datetime',
        ];
    }
}
