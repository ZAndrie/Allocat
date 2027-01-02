<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Auth\ChangePasswordRequest;
use App\Http\Requests\Api\V1\Auth\LoginRequest;
use App\Http\Requests\Api\V1\Auth\RegisterRequest;
use App\Http\Requests\Api\V1\Auth\UpdateProfileRequest;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\SecurityEvent;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $termsVersion = trim((string) ($validated['terms_version'] ?? '')) ?: '2026-12-31';

        $user = new User;
        $user->forceFill([
            'first_name' => $validated['first_name'],
            'middle_initial' => $validated['middle_initial'] ?? null,
            'last_name' => $validated['last_name'],
            'display_name' => User::composeDisplayName(
                $validated['first_name'],
                $validated['middle_initial'] ?? null,
                $validated['last_name']
            ),
            'email' => $validated['email'],
            'contact_number' => $validated['contact_number'],
            'password' => $validated['password'],
            'has_password' => true,
            'auth_provider' => 'email',
            'is_demo' => false,
            'terms_accepted_at' => now(),
            'terms_version' => $termsVersion,
        ])->save();

        $autoLogin = array_key_exists('auto_login', $validated)
            ? (bool) $validated['auto_login']
            : true;

        $token = null;
        if ($autoLogin) {
            $tokenName = $validated['device_name'] ?? 'allocat-web';
            $token = $user->issueDeviceToken($tokenName)->plainTextToken;
        }

        SecurityEvent::record($request, $user, 'account_registered', 'Created account');
        PasswordResetAndVerificationController::sendVerificationSafely($user);

        return response()->json([
            'token' => $token,
            'user' => (new UserResource($user))->resolve($request),
            'message' => $autoLogin
                ? 'Account created successfully.'
                : 'Account created successfully. Please sign in to continue.',
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $lockKey = 'login_lock:'.strtolower($validated['email']).'|'.(string) $request->ip();

        if (RateLimiter::tooManyAttempts($lockKey, 5)) {
            $seconds = RateLimiter::availableIn($lockKey);
            $lockedUser = User::query()->where('email', $validated['email'])->first();
            if ($lockedUser) {
                SecurityEvent::record(
                    $request,
                    $lockedUser,
                    'login_locked',
                    'Sign-in temporarily locked after repeated wrong passwords'
                );
            }

            return response()->json([
                'message' => "Too many failed sign-in attempts. Please wait {$seconds} seconds before trying again.",
            ], 429)->header('Retry-After', (string) $seconds);
        }

        /** @var User|null $user */
        $user = User::query()->where('email', $validated['email'])->first();

        if ($user && ! $user->has_password && $user->google_id) {
            throw ValidationException::withMessages([
                'email' => ['This account uses Google Sign-In. Click "Continue with Google" to sign in.'],
            ]);
        }

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            RateLimiter::hit($lockKey, 300);
            if ($user) {
                SecurityEvent::record($request, $user, 'login_failed', 'Failed sign-in attempt (wrong password)');
            }

            throw ValidationException::withMessages([
                'email' => ['Invalid email or password.'],
            ]);
        }

        if ($user->isSuspended()) {
            SecurityEvent::record($request, $user, 'login_blocked_suspended', 'Sign-in blocked (account suspended)');

            return response()->json([
                'message' => 'This account has been suspended. Please contact support if you think this is a mistake.',
            ], 403);
        }

        RateLimiter::clear($lockKey);
        $user->pruneExpiredIdleTokens();
        $tokenName = $validated['device_name'] ?? 'allocat-web';
        $token = $user->issueDeviceToken($tokenName)->plainTextToken;

        SecurityEvent::record(
            $request,
            $user,
            'login_success',
            "Signed in with email and password ({$tokenName})",
            ['device_name' => $tokenName]
        );

        return response()->json([
            'token' => $token,
            'user' => (new UserResource($user))->resolve($request),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'user' => (new UserResource($user))->resolve($request),
            'system_notice' => SystemSetting::getAnnouncementBanner(),
        ]);
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $validated = $request->validated();

        $user->fill($validated);

        if (
            ! array_key_exists('display_name', $validated) &&
            (
                array_key_exists('first_name', $validated) ||
                array_key_exists('middle_initial', $validated) ||
                array_key_exists('last_name', $validated)
            )
        ) {
            $user->display_name = User::composeDisplayName(
                $user->first_name,
                $user->middle_initial,
                $user->last_name
            );
        }

        $user->save();

        return response()->json([
            'user' => (new UserResource($user->refresh()))->resolve($request),
        ]);
    }

    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $validated = $request->validated();

        if ($user->has_password && ! Hash::check((string) ($validated['current_password'] ?? ''), $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Current password is incorrect.'],
            ]);
        }

        $user->forceFill([
            'password' => $validated['password'],
            'has_password' => true,
            'auth_provider' => $user->google_id ? 'both' : 'email',
        ])->save();

        // OWASP session hygiene: invalidate all other active device tokens on password change
        $currentToken = $user->currentAccessToken();
        $currentTokenId = $currentToken && isset($currentToken->id) ? $currentToken->id : null;
        $user->tokens()
            ->when($currentTokenId !== null, fn ($q) => $q->where('id', '!=', $currentTokenId))
            ->delete();

        SecurityEvent::record($request, $user, 'password_changed', 'Changed password and signed out other devices');

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }

    public function deleteAccount(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $password = (string) $request->input('password', '');
        if ($user->has_password) {
            if ($password === '' || ! Hash::check($password, $user->password)) {
                throw ValidationException::withMessages([
                    'password' => ['Please enter your current password to confirm account deletion.'],
                ]);
            }
        } elseif (strtolower(trim($password)) !== strtolower($user->email) && strtoupper(trim($password)) !== 'DELETE') {
            throw ValidationException::withMessages([
                'password' => ['Please type DELETE or your email address to confirm account deletion.'],
            ]);
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->json([
            'message' => 'Account deleted permanently.',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $bearer = $request->bearerToken();
        if (is_string($bearer) && $bearer !== '') {
            PersonalAccessToken::findToken($bearer)?->delete();
        } else {
            $request->user()?->currentAccessToken()?->delete();
        }

        return response()->json([
            'message' => 'Signed out successfully.',
        ]);
    }
}
