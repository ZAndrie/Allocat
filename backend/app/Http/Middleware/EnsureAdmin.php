<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Stealth admin gate: rejects non-admin requests with a plain 404 Not Found
 * so regular users and scanners cannot enumerate or confirm admin endpoints.
 */
class EnsureAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user || ! $user->isAdmin() || $user->isSuspended()) {
            return response()->json(['message' => 'Not Found.'], 404);
        }

        return $next($request);
    }
}
