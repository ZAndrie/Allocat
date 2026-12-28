<?php

use Illuminate\Support\Facades\Route;

// Headless API root response (keeps Azure App Service & Container Apps warmup probes fast with 200 OK)
Route::get('/', fn () => response()->json([
    'app' => 'Allocat API',
    'status' => 'ok',
    'version' => 'v1',
    'health' => '/api/v1/health',
]));
