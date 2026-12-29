<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $payload = [
            'status' => 'ok',
            'app' => 'Allocat API',
        ];

        // Omit exact framework version in production to reduce fingerprinting surface
        if (! app()->isProduction()) {
            $payload['laravel'] = app()->version();
        }

        // Optional lightweight DB wake-up ping (?warm=1) triggered silently on login/register pages
        // so serverless Postgres (Neon) wakes while the user is typing their credentials.
        if ($request->boolean('warm')) {
            try {
                DB::select('SELECT 1');
                $payload['db'] = 'ok';
            } catch (Throwable) {
                $payload['db'] = 'waking';
            }
        }

        return response()->json($payload);
    }
}
