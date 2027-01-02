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
     * Personal phone, tablet, and installed PWA app tokens stay signed in across
     * idle periods until explicitly signed out or revoked (unlike shared PC web sessions).
     */
    public static function isPersistentDeviceTokenName(?string $name): bool
    {
        $normalized = strtolower(trim((string) $name));

        return str_starts_with($normalized, 'allocat-mobile')
            || str_starts_with($normalized, 'allocat-app');
    }

    /**
     * Issue a Sanctum personal access token with device-appropriate lifetime
     * and enforce a per-account maximum active session cap (pruning oldest).
     */
    public function issueDeviceToken(string $deviceName): \Laravel\Sanctum\NewAccessToken
    {
        $cleanName = trim($deviceName) !== '' ? substr(trim($deviceName), 0, 80) : 'allocat-web';

        // Enforce a reasonable per-user cap on concurrent active sessions (max 10)
        $maxSessions = max(1, (int) config('sanctum.max_active_sessions', 10));
        $existingIds = $this->tokens()
            ->orderByDesc('last_used_at')
            ->orderByDesc('created_at')
            ->pluck('id')
            ->all();

        if (count($existingIds) >= $maxSessions) {
            $idsToRemove = array_slice($existingIds, $maxSessions - 1);
            if ($idsToRemove !== []) {
                $this->tokens()->whereIn('id', $idsToRemove)->delete();
            }
        }

        $expiresAt = self::isPersistentDeviceTokenName($cleanName)
            ? now()->addDays(max(1, (int) config('sanctum.mobile_expiration_days', 90)))
            : now()->addMinutes(max(1, (int) config('sanctum.web_expiration_minutes', 1440)));

        return $this->createToken($cleanName, ['*'], $expiresAt);
    }

    /**
     * Opportunistically prune expired tokens and desktop-web tokens that have
     * exceeded the configured sliding idle timeout. Personal mobile/app tokens
     * remain active until explicitly revoked or expired.
     */
    public function pruneExpiredIdleTokens(): void
    {
        $now = now();

        // 1. Always prune tokens whose explicit expires_at has passed
        $this->tokens()
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', $now)
            ->delete();

        // 2. Prune desktop-web tokens that exceeded the 10-minute sliding idle timeout
        $idleMinutes = (int) config('sanctum.idle_timeout_minutes', 10);
        if ($idleMinutes <= 0) {
            return;
        }

        $cutoff = $now->copy()->subMinutes($idleMinutes);

        $this->tokens()
            ->where(function ($query): void {
                $query
                    ->whereNull('name')
                    ->orWhere(function ($q): void {
                        $q->where('name', 'not like', 'allocat-mobile%')
                            ->where('name', 'not like', 'allocat-app%');
                    });
            })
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
