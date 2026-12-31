<?php

use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\GoogleAuthController;
use App\Http\Controllers\Api\V1\GoogleSyncController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\PasswordResetAndVerificationController;
use App\Http\Controllers\Api\V1\ReceiptController;
use App\Http\Controllers\Api\V1\SecurityController;
use App\Http\Controllers\Api\V1\SharedPotPublicController;
use App\Http\Controllers\Api\V1\SyncController;
use App\Http\Controllers\Api\V1\TelemetryController;
use App\Http\Controllers\Api\V1\TransactionController;
use App\Http\Middleware\EnsureAdmin;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:api')->group(function (): void {
    Route::get('/health', HealthController::class);

    // Sanitized client runtime crash telemetry (rate-limited, zero PII)
    Route::post('/telemetry/client-error', [TelemetryController::class, 'reportClientError'])
        ->middleware('throttle:15,1');

    // Unauthenticated read-only group pot transparency link
    Route::get('/public/shared-pots/{shareToken}', [SharedPotPublicController::class, 'show'])
        ->middleware('throttle:60,1');

    Route::prefix('auth')->group(function (): void {
        Route::middleware('throttle:auth')->group(function (): void {
            Route::post('/register', [AuthController::class, 'register']);
            Route::post('/login', [AuthController::class, 'login']);
            Route::post('/google', [GoogleAuthController::class, 'authenticate']);
            Route::post('/forgot-password', [PasswordResetAndVerificationController::class, 'forgotPassword']);
            Route::post('/reset-password', [PasswordResetAndVerificationController::class, 'resetPassword']);
            Route::post('/email/verify', [PasswordResetAndVerificationController::class, 'verifyEmail']);
        });

        // Idempotent logout: revokes active token if valid, or returns 200 cleanly if already expired/revoked
        Route::post('/logout', [AuthController::class, 'logout'])->middleware('throttle:30,1');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::get('/me', [AuthController::class, 'me']);
            Route::patch('/profile', [AuthController::class, 'updateProfile'])->middleware('throttle:30,1');
            Route::put('/password', [AuthController::class, 'changePassword'])->middleware('throttle:10,1');
            Route::post('/email/verification-notification', [PasswordResetAndVerificationController::class, 'sendVerificationEmail'])
                ->middleware('throttle:6,1');
            Route::delete('/account', [AuthController::class, 'deleteAccount'])->middleware('throttle:10,1');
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

        // Stealth Admin Operations API (non-admins receive 404 Not Found)
        Route::prefix('admin')
            ->middleware([EnsureAdmin::class, 'throttle:60,1'])
            ->group(function (): void {
                Route::get('/overview', [AdminController::class, 'overview']);
                Route::get('/users', [AdminController::class, 'users']);
                Route::post('/users/{userId}/suspend', [AdminController::class, 'suspendUser']);
                Route::post('/users/{userId}/reactivate', [AdminController::class, 'reactivateUser']);
                Route::post('/users/{userId}/revoke-sessions', [AdminController::class, 'revokeUserSessions']);
                Route::post('/users/{userId}/unlock-login', [AdminController::class, 'unlockUserLogin']);
                Route::delete('/users/{userId}', [AdminController::class, 'deleteUser']);
                Route::get('/security-logs', [AdminController::class, 'securityLogs']);
                Route::get('/actions', [AdminController::class, 'actions']);
                Route::get('/errors', [AdminController::class, 'errors']);
                Route::post('/errors/{errorId}/resolve', [AdminController::class, 'resolveError'])->whereNumber('errorId');
                Route::put('/system/banner', [AdminController::class, 'updateSystemBanner']);
                Route::post('/system/prune', [AdminController::class, 'pruneMaintenance']);
            });
    });
});
