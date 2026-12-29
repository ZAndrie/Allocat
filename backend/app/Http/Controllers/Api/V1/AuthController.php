<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Auth\ChangePasswordRequest;
use App\Http\Requests\Api\V1\Auth\LoginRequest;
use App\Http\Requests\Api\V1\Auth\RegisterRequest;
use App\Http\Requests\Api\V1\Auth\UpdateProfileRequest;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::query()->create([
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
            'is_demo' => false,
        ]);

        $tokenName = $validated['device_name'] ?? 'allocat-web';
        $token = $user->createToken($tokenName)->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => (new UserResource($user))->resolve($request),
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();

        /** @var User|null $user */
        $user = User::query()->where('email', $validated['email'])->first();

        if ($user && ! $user->has_password && $user->google_id) {
            throw ValidationException::withMessages([
                'email' => ['This account uses Google Sign-In. Click "Continue with Google" to sign in.'],
            ]);
        }

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Invalid email or password.'],
            ]);
        }

        $user->pruneExpiredIdleTokens();
        $tokenName = $validated['device_name'] ?? 'allocat-web';
        $token = $user->createToken($tokenName)->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => (new UserResource($user))->resolve($request),
        ]);
    }

    public function demo(Request $request): JsonResponse
    {
        if (! config('app.demo_enabled', false)) {
            return response()->json([
                'message' => 'Demo authentication is disabled in this environment.',
            ], 404);
        }

        $user = User::query()->firstOrCreate(
            ['email' => DatabaseSeeder::DEMO_EMAIL],
            [
                'id' => DatabaseSeeder::DEMO_USER_ID,
                'first_name' => 'Alex',
                'middle_initial' => null,
                'last_name' => 'Reyes',
                'display_name' => 'Alex Reyes',
                'contact_number' => '0917 123 4567',
                'password' => DatabaseSeeder::DEMO_PASSWORD,
                'is_demo' => true,
                'onboarding_completed' => true,
            ]
        );

        $deviceName = is_string($request->input('device_name'))
            ? substr(trim($request->input('device_name')), 0, 80)
            : 'allocat-demo';

        $token = $user->createToken($deviceName ?: 'allocat-demo')->plainTextToken;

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

        if ($user->is_demo) {
            throw ValidationException::withMessages([
                'current_password' => ['The built-in Demo Account password cannot be changed.'],
            ]);
        }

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

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }

    public function deleteAccount(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->is_demo) {
            throw ValidationException::withMessages([
                'password' => ['The built-in Demo Account cannot be deleted.'],
            ]);
        }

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
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Signed out successfully.',
        ]);
    }
}
