<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\SecurityEvent;
use App\Models\User;
use App\Services\GoogleWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class GoogleAuthController extends Controller
{
    public function __construct(private readonly GoogleWorkspaceService $google) {}

    /**
     * Sign in or register via Google Account (GIS popup code or ID token).
     * Automatically links an existing email account with the same verified email.
     */
    public function authenticate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:2048'],
            'credential' => ['nullable', 'string', 'max:4096'],
            'device_name' => ['nullable', 'string', 'max:80'],
            'accepted_terms' => ['nullable', 'boolean'],
            'terms_version' => ['nullable', 'string', 'max:32'],
        ]);

        $code = isset($validated['code']) ? trim($validated['code']) : '';
        $credential = isset($validated['credential']) ? trim($validated['credential']) : '';

        if ($code === '' && $credential === '') {
            throw ValidationException::withMessages([
                'google' => ['Missing Google sign-in authorization code or credential.'],
            ]);
        }

        try {
            $tokens = null;
            if ($code !== '') {
                $tokens = $this->google->exchangeAuthCode($code);
                $profile = $this->google->fetchVerifiedProfile(
                    $tokens['access_token'],
                    $tokens['id_token'],
                    true
                );
            } else {
                $profile = $this->google->fetchVerifiedProfile(null, $credential, false);
            }
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }

        $isNewUser = false;

        /** @var User|null $user */
        $user = User::query()
            ->where('google_id', $profile['google_id'])
            ->orWhere('email', $profile['email'])
            ->first();

        if (! $user) {
            $isNewUser = true;
            $termsVersion = trim((string) ($validated['terms_version'] ?? '')) ?: '2026-12-31';
            $user = new User;
            $user->forceFill([
                'first_name' => $profile['first_name'],
                'middle_initial' => null,
                'last_name' => $profile['last_name'],
                'display_name' => $profile['display_name'],
                'email' => $profile['email'],
                'google_id' => $profile['google_id'],
                'google_email' => $profile['email'],
                'avatar_url' => $profile['avatar_url'],
                'auth_provider' => 'google',
                'contact_number' => '',
                'email_verified_at' => now(),
                'terms_accepted_at' => now(),
                'terms_version' => $termsVersion,
                'password' => Str::password(48),
                'has_password' => false,
                'is_demo' => false,
            ])->save();
        } else {
            if ($user->isSuspended()) {
                SecurityEvent::record($request, $user, 'login_blocked_suspended', 'Google sign-in blocked (account suspended)');

                return response()->json([
                    'message' => 'This account has been suspended. Please contact support if you think this is a mistake.',
                ], 403);
            }

            $wasUnverifiedPreRegistered = ($user->google_id === null || $user->google_id === '')
                && $user->email_verified_at === null;

            $updates = [
                'google_id' => $profile['google_id'],
                'google_email' => $profile['email'],
                'avatar_url' => $profile['avatar_url'] ?? $user->avatar_url,
            ];

            if ($wasUnverifiedPreRegistered) {
                // Pre-account takeover defense: an unverified email/password signup cannot retain
                // password access or active sessions once the verified Google owner signs in.
                $updates['password'] = Str::password(48);
                $updates['has_password'] = false;
                $updates['auth_provider'] = 'google';
                $updates['email_verified_at'] = now();
            } else {
                $updates['auth_provider'] = $user->has_password ? 'both' : 'google';
                if ($user->email_verified_at === null) {
                    $updates['email_verified_at'] = now();
                }
            }

            $user->forceFill($updates)->save();

            if ($wasUnverifiedPreRegistered) {
                $user->tokens()->delete();
                SecurityEvent::record(
                    $request,
                    $user,
                    'unverified_password_cleared',
                    'Cleared unverified password and revoked prior sessions upon verified Google sign-in'
                );
            }
        }

        if (is_array($tokens)) {
            $this->google->persistTokens($user, $tokens);
        }

        $user->pruneExpiredIdleTokens();
        $tokenName = trim((string) ($validated['device_name'] ?? 'allocat-web')) ?: 'allocat-web';
        $sanctumToken = $user->issueDeviceToken($tokenName)->plainTextToken;

        SecurityEvent::record(
            $request,
            $user,
            'google_login',
            $isNewUser
                ? "Created account with Google ({$tokenName})"
                : "Signed in with Google ({$tokenName})",
            ['device_name' => $tokenName]
        );

        return response()->json([
            'token' => $sanctumToken,
            'is_new_user' => $isNewUser,
            'user' => (new UserResource($user->refresh()))->resolve($request),
        ]);
    }
}
