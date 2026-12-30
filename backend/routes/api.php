<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\GoogleAuthController;
use App\Http\Controllers\Api\V1\GoogleSyncController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\ReceiptController;
use App\Http\Controllers\Api\V1\SecurityController;
use App\Http\Controllers\Api\V1\SharedPotPublicController;
use App\Http\Controllers\Api\V1\SyncController;
use App\Http\Controllers\Api\V1\TransactionController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:api')->group(function (): void {
    Route::get('/health', HealthController::class);

    // Unauthenticated read-only group pot transparency link
    Route::get('/public/shared-pots/{shareToken}', [SharedPotPublicController::class, 'show'])
        ->middleware('throttle:60,1');

    Route::prefix('auth')->group(function (): void {
        Route::middleware('throttle:auth')->group(function (): void {
            Route::post('/register', [AuthController::class, 'register']);
            Route::post('/login', [AuthController::class, 'login']);
            Route::post('/google', [GoogleAuthController::class, 'authenticate']);
        });

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::get('/me', [AuthController::class, 'me']);
            Route::patch('/profile', [AuthController::class, 'updateProfile'])->middleware('throttle:30,1');
            Route::put('/password', [AuthController::class, 'changePassword'])->middleware('throttle:10,1');
            Route::delete('/account', [AuthController::class, 'deleteAccount'])->middleware('throttle:10,1');
            Route::post('/logout', [AuthController::class, 'logout']);
        });
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        // Google Account linking & Google Workspace sync (Drive, Sheets, Calendar)
        Route::prefix('google')->group(function (): void {
            Route::get('/status', [GoogleSyncController::class, 'status']);
            Route::post('/connect', [GoogleSyncController::class, 'connect'])->middleware('throttle:10,1');
            Route::post('/disconnect', [GoogleSyncController::class, 'disconnect'])->middleware('throttle:10,1');
            Route::post('/sync/drive', [GoogleSyncController::class, 'syncDrive'])->middleware('throttle:20,1');
            Route::post('/sync/sheets', [GoogleSyncController::class, 'syncSheets'])->middleware('throttle:20,1');
            Route::post('/sync/calendar', [GoogleSyncController::class, 'syncCalendar'])->middleware('throttle:20,1');
            Route::post('/sync/all', [GoogleSyncController::class, 'syncAll'])->middleware('throttle:20,1');
        });
        // Offline-first delta sync engine
        Route::post('/sync/push', [SyncController::class, 'push'])->middleware('throttle:120,1');
        Route::get('/sync/pull', [SyncController::class, 'pull'])->middleware('throttle:120,1');
        Route::post('/sync/reset', [SyncController::class, 'reset'])->middleware('throttle:10,1');
        Route::post('/sync/hard-delete', [SyncController::class, 'hardDelete'])->middleware('throttle:30,1');

        // Paginated ledger query endpoint
        Route::get('/transactions', [TransactionController::class, 'index'])->middleware('throttle:120,1');

        // Cloud receipt image upload (local public disk in dev → R2/S3 in production)
        Route::post('/receipts', [ReceiptController::class, 'store'])->middleware('throttle:30,1');

        // Account security: active device sessions & security audit activity
        Route::prefix('security')->group(function (): void {
            Route::get('/sessions', [SecurityController::class, 'sessions']);
            Route::delete('/sessions/{tokenId}', [SecurityController::class, 'revokeSession'])
                ->whereNumber('tokenId')
                ->middleware('throttle:20,1');
            Route::post('/sessions/revoke-others', [SecurityController::class, 'revokeOtherSessions'])
                ->middleware('throttle:10,1');
            Route::get('/activity', [SecurityController::class, 'activity']);
        });

        // Shared group pot share-link generation & revocation
        Route::post('/shared-pots/{bucketId}/share-link', [SharedPotPublicController::class, 'createShareLink'])
            ->middleware('throttle:20,1');
        Route::delete('/shared-pots/{bucketId}/share-link', [SharedPotPublicController::class, 'revokeShareLink'])
            ->middleware('throttle:20,1');
    });
});
