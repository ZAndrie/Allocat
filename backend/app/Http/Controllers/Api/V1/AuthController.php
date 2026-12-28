<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Auth\LoginRequest;
use App\Http\Requests\Api\V1\Auth\RegisterRequest;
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

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Invalid email or password.'],
            ]);
        }

        $tokenName = $validated['device_name'] ?? 'allocat-web';
        $token = $user->createToken($tokenName)->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => (new UserResource($user))->resolve($request),
        ]);
    }

    public function demo(Request $request): JsonResponse
    {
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

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Signed out successfully.',
        ]);
    }
}
