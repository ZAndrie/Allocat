<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('auth', function (Request $request): Limit {
            $email = strtolower(trim((string) $request->input('email', '')));

            return Limit::perMinute(10)->by($email !== '' ? $email.'|'.$request->ip() : (string) $request->ip());
        });

        RateLimiter::for('api', function (Request $request): Limit {
            $key = $request->user()?->id ? 'u:'.$request->user()->id : 'ip:'.$request->ip();

            return Limit::perMinute(180)->by($key);
        });

        // Enforce suspension check, hard token expiry, and desktop-web sliding idle timeout
        Sanctum::authenticateAccessTokensUsing(function (PersonalAccessToken $accessToken, bool $isValid): bool {
            if (! $isValid) {
                return false;
            }

            $owner = $accessToken->tokenable;
            if ($owner instanceof \App\Models\User && $owner->isSuspended()) {
                $accessToken->delete();

                return false;
            }

            // Personal phone, tablet, and installed PWA app sessions stay signed in
            // (subject only to their long-lived expires_at, explicit logout, or revocation).
            if (\App\Models\User::isPersistentDeviceTokenName($accessToken->name)) {
                return true;
            }

            // Desktop PC web sessions: enforce hard max lifetime (for legacy tokens without expires_at)
            $webMaxMinutes = (int) config('sanctum.web_expiration_minutes', 1440);
            if (
                $accessToken->expires_at === null &&
                $webMaxMinutes > 0 &&
                $accessToken->created_at !== null &&
                $accessToken->created_at->lt(now()->subMinutes($webMaxMinutes))
            ) {
                $accessToken->delete();

                return false;
            }

            // Desktop PC web sessions: enforce sliding idle timeout (default 10 minutes)
            $idleMinutes = (int) config('sanctum.idle_timeout_minutes', 10);
            if ($idleMinutes <= 0) {
                return true;
            }

            $lastActivity = $accessToken->last_used_at ?? $accessToken->created_at;
            if ($lastActivity !== null && $lastActivity->lt(now()->subMinutes($idleMinutes))) {
                $accessToken->delete();

                return false;
            }

            return true;
        });
    }
}
