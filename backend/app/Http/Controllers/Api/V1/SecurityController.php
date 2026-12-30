<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\SecurityEvent;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class SecurityController extends Controller
{
    public function sessions(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->pruneExpiredIdleTokens();

        $currentToken = $user->currentAccessToken();
        $currentId = $currentToken && isset($currentToken->id) ? (int) $currentToken->id : null;

        $sessions = $user->tokens()
            ->orderByDesc('last_used_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (PersonalAccessToken $token) => [
                'id' => (int) $token->id,
                'name' => $token->name ?: 'Web session',
                'is_current' => $currentId !== null && (int) $token->id === $currentId,
                'last_used_at' => $token->last_used_at?->toISOString(),
                'created_at' => $token->created_at?->toISOString(),
            ])
            ->values();

        return response()->json([
            'sessions' => $sessions,
        ]);
    }

    public function revokeSession(Request $request, int $tokenId): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $currentToken = $user->currentAccessToken();
        $currentId = $currentToken && isset($currentToken->id) ? (int) $currentToken->id : null;

        if ($currentId !== null && $tokenId === $currentId) {
            return response()->json([
                'message' => 'Use Log out to end your current session.',
            ], 422);
        }

        $deleted = $user->tokens()->where('id', $tokenId)->delete();
        if ($deleted === 0) {
            return response()->json([
                'message' => 'Session not found.',
            ], 404);
        }

        SecurityEvent::record($request, $user, 'session_revoked', 'Signed out another device session');

        return response()->json([
            'message' => 'Device session signed out.',
        ]);
    }

    public function revokeOtherSessions(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $currentToken = $user->currentAccessToken();
        $currentId = $currentToken && isset($currentToken->id) ? (int) $currentToken->id : null;

        $revoked = $user->tokens()
            ->when($currentId !== null, fn ($q) => $q->where('id', '!=', $currentId))
            ->delete();

        SecurityEvent::record(
            $request,
            $user,
            'sessions_revoked',
            $revoked > 0
                ? "Signed out {$revoked} other device".($revoked === 1 ? '' : 's')
                : 'Checked active devices (no other sessions active)',
            ['revoked_count' => $revoked]
        );

        return response()->json([
            'revoked_count' => $revoked,
            'message' => $revoked > 0
                ? "Signed out {$revoked} other device".($revoked === 1 ? '' : 's').'.'
                : 'No other devices were signed in.',
        ]);
    }

    public function activity(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $events = SecurityEvent::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(30)
            ->get()
            ->map(fn (SecurityEvent $e) => [
                'id' => $e->id,
                'event_type' => $e->event_type,
                'label' => $e->label,
                'ip_address' => $e->ip_address,
                'user_agent' => $e->user_agent,
                'created_at' => $e->created_at?->toISOString(),
            ])
            ->values();

        return response()->json([
            'events' => $events,
        ]);
    }
}
