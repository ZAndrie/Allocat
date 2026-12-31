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

        // Enforce sliding idle session timeout (default 10 minutes) and account suspension check
        Sanctum::authenticateAccessTokensUsing(function (PersonalAccessToken $accessToken, bool $isValid): bool {
            if (! $isValid) {
                return false;
            }

            $owner = $accessToken->tokenable;
            if ($owner instanceof \App\Models\User && $owner->isSuspended()) {
                $accessToken->delete();

                return false;
            }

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
