<?php

namespace App\Services;

use App\Models\SystemError;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class ObservabilityService
{
    /**
     * Capture unexpected backend 5xx exceptions into system_errors (deduplicated)
     * and optionally send a rate-limited webhook alert (Discord / Slack / Teams).
     */
    public function captureException(Throwable $e, ?Request $request = null): void
    {
        if ($this->shouldIgnore($e)) {
            return;
        }

        $exceptionClass = $e::class;
        $file = str_replace(base_path().DIRECTORY_SEPARATOR, '', $e->getFile());
        $location = "{$file}:{$e->getLine()}";
        $route = $request ? substr($request->path(), 0, 240) : 'console';
        $method = $request ? strtoupper(substr($request->method(), 0, 12)) : 'CLI';
        $message = $this->sanitizeMessage($e->getMessage() ?: class_basename($exceptionClass));

        $this->recordError(
            source: 'backend',
            level: 'error',
            exceptionClass: $exceptionClass,
            message: $message,
            location: $location,
            route: $route,
            method: $method,
            context: [
                'env' => (string) config('app.env'),
            ]
        );
    }

    /**
     * Capture sanitized frontend runtime crashes reported by AppErrorBoundary.
     */
    public function captureClientError(
        string $name,
        string $message,
        string $route,
        ?string $componentStack = null,
        ?string $userAgent = null
    ): SystemError {
        $safeClass = substr(trim($name) ?: 'ClientError', 0, 160);
        $safeMessage = $this->sanitizeMessage($message);
        $safeRoute = substr(trim($route) ?: '/', 0, 240);
        $location = $componentStack ? substr(trim(strtok($componentStack, "\n") ?: ''), 0, 250) : null;

        return $this->recordError(
            source: 'frontend',
            level: 'error',
            exceptionClass: $safeClass,
            message: $safeMessage,
            location: $location,
            route: $safeRoute,
            method: 'CLIENT',
            context: array_filter([
                'user_agent' => $userAgent ? substr($userAgent, 0, 240) : null,
            ])
        );
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function recordError(
        string $source,
        string $level,
        string $exceptionClass,
        string $message,
        ?string $location,
        string $route,
        string $method,
        array $context = []
    ): SystemError {
        $fingerprint = hash('sha256', implode('|', [
            $source,
            $exceptionClass,
            (string) $location,
            $route,
        ]));

        $now = now('UTC');

        try {
            $existing = SystemError::query()->where('fingerprint', $fingerprint)->first();

            if ($existing) {
                $existing->forceFill([
                    'message' => $message,
                    'occurrences' => $existing->occurrences + 1,
                    'last_seen_at' => $now,
                    'resolved_at' => null,
                    'context' => $context ?: $existing->context,
                ])->save();

                $record = $existing;
            } else {
                $record = SystemError::query()->create([
                    'fingerprint' => $fingerprint,
                    'source' => $source,
                    'level' => $level,
                    'exception_class' => $exceptionClass,
                    'message' => $message,
                    'location' => $location,
                    'route' => $route,
                    'method' => $method,
                    'occurrences' => 1,
                    'first_seen_at' => $now,
                    'last_seen_at' => $now,
                    'context' => $context,
                ]);
            }

            $this->dispatchWebhookIfConfigured($record);

            return $record;
        } catch (Throwable $storageError) {
            Log::warning('ObservabilityService could not persist system error.', [
                'error' => $storageError->getMessage(),
            ]);

            return new SystemError([
                'fingerprint' => $fingerprint,
                'source' => $source,
                'level' => $level,
                'exception_class' => $exceptionClass,
                'message' => $message,
                'route' => $route,
                'occurrences' => 1,
            ]);
        }
    }

    private function shouldIgnore(Throwable $e): bool
    {
        if (
            $e instanceof ValidationException ||
            $e instanceof AuthenticationException ||
            $e instanceof AuthorizationException ||
            $e instanceof ModelNotFoundException
        ) {
            return true;
        }

        if ($e instanceof HttpExceptionInterface && $e->getStatusCode() < 500) {
            return true;
        }

        return false;
    }

    private function sanitizeMessage(string $message): string
    {
        // Strip potential bearer tokens, URL credentials, or long secrets before persisting
        $clean = preg_replace('/(Bearer\s+)[A-Za-z0-9\-._~+\/|=]+/i', '$1[REDACTED]', $message) ?? $message;
        $clean = preg_replace('/(postgresql|postgres|mysql|redis):\/\/[^@\s]+@/i', '$1://[REDACTED]@', $clean) ?? $clean;

        return substr(trim($clean), 0, 1000);
    }

    private function dispatchWebhookIfConfigured(SystemError $error): void
    {
        $webhookUrl = config('app.alert_webhook_url');
        if (! is_string($webhookUrl) || $webhookUrl === '' || ! str_starts_with($webhookUrl, 'https://')) {
            return;
        }

        // Deduplicate alerts per error fingerprint (max 1 alert every 10 minutes per issue)
        $cacheKey = 'alert_webhook_sent:'.$error->fingerprint;
        if (! Cache::add($cacheKey, true, now()->addMinutes(10))) {
            return;
        }

        $env = strtoupper((string) config('app.env', 'production'));
        $text = "[Allocat {$env}] {$error->source} error ({$error->occurrences}x): {$error->exception_class} on {$error->method} {$error->route} — {$error->message}";

        try {
            // Works with both Discord (`content`) and Slack/Teams (`text`) webhooks
            Http::timeout(3)->post($webhookUrl, [
                'content' => $text,
                'text' => $text,
            ]);
        } catch (Throwable) {
            // Never let alert delivery disrupt the primary request lifecycle
        }
    }
}
