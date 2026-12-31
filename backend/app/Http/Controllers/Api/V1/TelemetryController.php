<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ObservabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TelemetryController extends Controller
{
    public function __construct(private readonly ObservabilityService $observability) {}

    /**
     * Accept sanitized frontend crash reports from AppErrorBoundary.
     * Rate-limited and never stores financial data or tokens.
     */
    public function reportClientError(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'message' => ['required', 'string', 'max:800'],
            'route' => ['nullable', 'string', 'max:240'],
            'component_stack' => ['nullable', 'string', 'max:1500'],
        ]);

        $this->observability->captureClientError(
            name: $validated['name'],
            message: $validated['message'],
            route: (string) ($validated['route'] ?? '/'),
            componentStack: $validated['component_stack'] ?? null,
            userAgent: $request->userAgent(),
        );

        return response()->json(['recorded' => true], 202);
    }
}
