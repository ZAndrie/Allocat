<?php

use App\Http\Middleware\AddSecurityHeaders;
use App\Services\ObservabilityService;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Trust X-Forwarded-* headers from Azure Container Apps, Nginx, Render, Railway, or Cloudflare
        $middleware->trustProxies(at: '*');
        $middleware->append(AddSecurityHeaders::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->report(function (\Throwable $e): void {
            if (app()->runningUnitTests()) {
                return;
            }
            $request = app()->bound('request') ? app('request') : null;
            app(ObservabilityService::class)->captureException(
                $e,
                $request instanceof Request ? $request : null
            );
        });
    })->create();
