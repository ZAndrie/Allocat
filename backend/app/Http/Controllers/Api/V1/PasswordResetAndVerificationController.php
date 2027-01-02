<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\UserResource;
use App\Mail\PasswordResetMail;
use App\Mail\VerifyEmailMail;
use App\Models\SecurityEvent;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

class PasswordResetAndVerificationController extends Controller
{
    private const RESET_TTL_MINUTES = 60;

    private const VERIFY_TTL_HOURS = 24;

    public static function buildVerificationUrl(User $user): string
    {
        $expires = now('UTC')->addHours(self::VERIFY_TTL_HOURS)->timestamp;
        $hash = hash('sha256', strtolower((string) $user->email));
        $signature = self::signVerificationPayload((string) $user->id, $hash, $expires);
        $frontend = rtrim((string) config('app.frontend_url', 'https://allocat-ph.vercel.app'), '/');

        return $frontend.'/verify-email?'.http_build_query([
            'id' => $user->id,
            'hash' => $hash,
            'expires' => $expires,
            'signature' => $signature,
        ]);
    }

    public static function sendVerificationSafely(User $user): void
    {
        if ($user->email_verified_at !== null) {
            return;
        }

        try {
            $url = self::buildVerificationUrl($user);
            Mail::to($user->email)->send(new VerifyEmailMail($user->display_name, $url));
        } catch (Throwable $e) {
            Log::warning('Could not send email verification message.', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:160'],
        ], [
            'email.required' => 'Please enter your email address.',
            'email.email' => 'Please enter a valid email address.',
        ]);

        $email = strtolower(trim($validated['email']));
        $genericResponse = response()->json([
            'message' => 'If an account matches that email, we have sent password reset instructions.',
        ]);

        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();
        if (! $user || $user->isSuspended()) {
            return $genericResponse;
        }

        $plainToken = Str::random(64);
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            [
                'token' => Hash::make($plainToken),
                'created_at' => now('UTC'),
            ]
        );

        $frontend = rtrim((string) config('app.frontend_url', 'https://allocat-ph.vercel.app'), '/');
        $resetUrl = $frontend.'/reset-password?'.http_build_query([
            'token' => $plainToken,
            'email' => $email,
        ]);

        try {
            Mail::to($user->email)->send(
                new PasswordResetMail($user->display_name, $resetUrl, self::RESET_TTL_MINUTES)
            );
        } catch (Throwable $e) {
            Log::error('Password reset email dispatch failed.', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);

            // Return the same generic 200 response even if mail fails so outages cannot be
            // used to enumerate which email addresses have registered accounts.
            return $genericResponse;
        }

        SecurityEvent::record($request, $user, 'password_reset_requested', 'Requested a password reset email');

        return $genericResponse;
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:160'],
            'token' => ['required', 'string', 'min:32', 'max:128'],
            'password' => ['required', 'string', Password::min(8)->letters()->numbers(), 'confirmed'],
        ], [
            'password.min' => 'Password must be at least 8 characters and include letters and numbers.',
            'password.letters' => 'Password must include at least one letter.',
            'password.numbers' => 'Password must include at least one number.',
            'password.confirmed' => 'Passwords do not match.',
        ]);

        $email = strtolower(trim($validated['email']));
        $row = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $row || ! is_string($row->token) || ! Hash::check($validated['token'], $row->token)) {
            throw ValidationException::withMessages([
                'token' => ['This password reset link is invalid or has already been used.'],
            ]);
        }

        $createdAt = $row->created_at ? \Illuminate\Support\Carbon::parse($row->created_at, 'UTC') : null;
        if (! $createdAt || $createdAt->lt(now('UTC')->subMinutes(self::RESET_TTL_MINUTES))) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            throw ValidationException::withMessages([
                'token' => ['This password reset link has expired. Please request a new one.'],
            ]);
        }

        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();
        if (! $user) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            throw ValidationException::withMessages([
                'token' => ['This password reset link is no longer valid.'],
            ]);
        }

        $user->forceFill([
            'password' => $validated['password'],
            'has_password' => true,
            'auth_provider' => $user->google_id ? 'both' : 'email',
            'email_verified_at' => $user->email_verified_at ?? now('UTC'),
        ])->save();

        // Revoke all existing sessions and clear reset token + any login lockout
        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('email', $email)->delete();
        RateLimiter::clear('login_lock:'.$email.'|'.(string) $request->ip());

        SecurityEvent::record(
            $request,
            $user,
            'password_reset_completed',
            'Reset password via email link and signed out all devices'
        );

        return response()->json([
            'message' => 'Your password has been reset. You can now sign in with your new password.',
        ]);
    }

    public function sendVerificationEmail(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user()->refresh();

        if ($user->email_verified_at !== null) {
            return response()->json([
                'message' => 'Your email address is already verified.',
                'email_verified' => true,
            ]);
        }

        $url = self::buildVerificationUrl($user);

        try {
            Mail::to($user->email)->send(new VerifyEmailMail($user->display_name, $url));
        } catch (Throwable $e) {
            Log::error('Email verification dispatch failed.', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Email delivery is currently unavailable. Please try again later.',
            ], 503);
        }

        SecurityEvent::record($request, $user, 'verification_email_sent', 'Requested email verification link');

        return response()->json([
            'message' => 'Verification link sent! Please check your inbox.',
            'email_verified' => false,
        ]);
    }

    public function verifyEmail(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['required', 'uuid'],
            'hash' => ['required', 'string', 'size:64'],
            'expires' => ['required', 'integer'],
            'signature' => ['required', 'string', 'size:64'],
        ]);

        if ((int) $validated['expires'] < now('UTC')->timestamp) {
            return response()->json([
                'message' => 'This verification link has expired. Please request a fresh one from Settings.',
            ], 422);
        }

        $expectedSig = self::signVerificationPayload(
            $validated['id'],
            $validated['hash'],
            (int) $validated['expires']
        );

        if (! hash_equals($expectedSig, $validated['signature'])) {
            return response()->json([
                'message' => 'This verification link is invalid.',
            ], 422);
        }

        /** @var User|null $user */
        $user = User::query()->find($validated['id']);
        if (! $user) {
            return response()->json([
                'message' => 'Account not found.',
            ], 404);
        }

        $expectedHash = hash('sha256', strtolower((string) $user->email));
        if (! hash_equals($expectedHash, $validated['hash'])) {
            return response()->json([
                'message' => 'This verification link does not match the account email.',
            ], 422);
        }

        if ($user->email_verified_at === null) {
            $user->forceFill(['email_verified_at' => now('UTC')])->save();
            SecurityEvent::record($request, $user, 'email_verified', 'Verified email address');
        }

        return response()->json([
            'message' => 'Your email address has been verified.',
            'user' => (new UserResource($user->refresh()))->resolve($request),
        ]);
    }

    private static function signVerificationPayload(string $userId, string $hash, int $expires): string
    {
        $key = (string) config('app.key', '');

        return hash_hmac('sha256', "{$userId}|{$hash}|{$expires}", $key);
    }
}
