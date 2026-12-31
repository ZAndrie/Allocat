<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReceiptStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function __construct(private readonly ReceiptStorageService $receiptStorage) {}

    public function __invoke(Request $request): JsonResponse
    {
        $payload = [
            'status' => 'ok',
            'app' => 'Allocat API',
            'timestamp' => now('UTC')->toISOString(),
        ];

        // Omit exact framework version in production to reduce fingerprinting surface
        if (! app()->isProduction()) {
            $payload['laravel'] = app()->version();
        }

        // Deep uptime probe (?deep=1) for UptimeRobot / Better Stack / Azure Health Probes:
        // returns HTTP 503 if Neon PostgreSQL is unreachable so uptime alerts fire immediately.
        if ($request->boolean('deep')) {
            $startedAt = microtime(true);
            try {
                DB::select('SELECT 1');
                $payload['db'] = 'ok';
                $payload['db_latency_ms'] = (int) round((microtime(true) - $startedAt) * 1000);
            } catch (Throwable) {
                $payload['status'] = 'degraded';
                $payload['db'] = 'unreachable';

                return response()->json($payload, 503);
            }

            $storage = $this->receiptStorage->status();
            $payload['receipt_storage_persistent'] = $storage['persistent'] && $storage['configured'];

            return response()->json($payload, 200);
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
