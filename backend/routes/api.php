<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\ReceiptController;
use App\Http\Controllers\Api\V1\SharedPotPublicController;
use App\Http\Controllers\Api\V1\SyncController;
use App\Http\Controllers\Api\V1\TransactionController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', fn () => response()->json([
        'status' => 'ok',
        'app' => 'Allocat API',
        'laravel' => app()->version(),
    ]));

    // Unauthenticated read-only group pot transparency link
    Route::get('/public/shared-pots/{shareToken}', [SharedPotPublicController::class, 'show'])
        ->middleware('throttle:60,1');

    Route::prefix('auth')->group(function (): void {
        Route::middleware('throttle:auth')->group(function (): void {
            Route::post('/register', [AuthController::class, 'register']);
            Route::post('/login', [AuthController::class, 'login']);
            Route::post('/demo', [AuthController::class, 'demo']);
        });

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::get('/me', [AuthController::class, 'me']);
            Route::patch('/profile', [AuthController::class, 'updateProfile']);
            Route::put('/password', [AuthController::class, 'changePassword']);
            Route::delete('/account', [AuthController::class, 'deleteAccount']);
            Route::post('/logout', [AuthController::class, 'logout']);
        });
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        // Offline-first delta sync engine
        Route::post('/sync/push', [SyncController::class, 'push'])->middleware('throttle:120,1');
        Route::get('/sync/pull', [SyncController::class, 'pull'])->middleware('throttle:120,1');

        // Paginated ledger query endpoint
        Route::get('/transactions', [TransactionController::class, 'index'])->middleware('throttle:120,1');

        // Cloud receipt image upload (local public disk in dev → R2/S3 in production)
        Route::post('/receipts', [ReceiptController::class, 'store'])->middleware('throttle:30,1');

        // Shared group pot share-link generation
        Route::post('/shared-pots/{bucketId}/share-link', [SharedPotPublicController::class, 'createShareLink']);
    });
});
