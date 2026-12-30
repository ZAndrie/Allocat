<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\SecurityEvent;
use App\Models\User;
use App\Services\GoogleWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class GoogleSyncController extends Controller
{
    public function __construct(private readonly GoogleWorkspaceService $google) {}

    public function status(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json($this->formatStatus($user));
    }

    /**
     * Link a Google Account and/or grant Google Drive, Sheets, and Calendar permissions.
     */
    public function connect(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:2048'],
        ]);

        try {
            $tokens = $this->google->exchangeAuthCode(trim($validated['code']));
            $profile = $this->google->fetchVerifiedProfile(
                $tokens['access_token'],
                $tokens['id_token'],
                true
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        // Prevent linking a Google account that already belongs to another Allocat user
        $conflict = User::query()
            ->where('google_id', $profile['google_id'])
            ->where('id', '!=', $user->id)
            ->exists();

        if ($conflict) {
            return response()->json([
                'message' => 'This Google account is already connected to another Allocat account.',
            ], 409);
        }

        $user->forceFill([
            'google_id' => $profile['google_id'],
            'google_email' => $profile['email'],
            'avatar_url' => $profile['avatar_url'] ?? $user->avatar_url,
            'auth_provider' => $user->has_password ? 'both' : 'google',
        ])->save();

        $this->google->persistTokens($user, $tokens);

        SecurityEvent::record($request, $user, 'google_linked', 'Connected Google Account & Workspace sync');

        return response()->json([
            'message' => 'Google account and sync services connected.',
            'status' => $this->formatStatus($user->refresh()),
            'user' => (new UserResource($user))->resolve($request),
        ]);
    }

    /**
     * Disconnect Google Workspace sync tokens (and optionally unlink Google Sign-In if a password is set).
     */
    public function disconnect(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $unlinkAuth = $request->boolean('unlink_auth', false);

        if ($unlinkAuth && ! $user->has_password) {
            return response()->json([
                'message' => 'Set an account password in Settings before unlinking Google Sign-In.',
            ], 422);
        }

        $this->google->revokeServiceTokens($user);

        if ($unlinkAuth) {
            $user->forceFill([
                'google_id' => null,
                'google_email' => null,
                'avatar_url' => null,
                'auth_provider' => 'email',
            ])->save();
        }

        SecurityEvent::record(
            $request,
            $user,
            'google_unlinked',
            $unlinkAuth ? 'Unlinked Google Account completely' : 'Disconnected Google Workspace sync'
        );

        return response()->json([
            'message' => $unlinkAuth
                ? 'Google account and sync services disconnected.'
                : 'Google Drive, Sheets, and Calendar permissions disconnected.',
            'status' => $this->formatStatus($user->refresh()),
            'user' => (new UserResource($user))->resolve($request),
        ]);
    }

    public function syncDrive(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        try {
            $result = $this->google->syncDriveBackup($user);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Backup saved to Google Drive.',
            'drive' => $result,
            'status' => $this->formatStatus($user->refresh()),
        ]);
    }

    public function syncSheets(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        try {
            $result = $this->google->syncGoogleSheet($user);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Ledger synced to Google Sheets.',
            'sheets' => $result,
            'status' => $this->formatStatus($user->refresh()),
        ]);
    }

    public function syncCalendar(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        try {
            $result = $this->google->syncCalendarBills($user);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => $result['synced_count'] > 0
                ? "Synced {$result['synced_count']} upcoming bill(s) to Google Calendar."
                : 'No unpaid upcoming bills to sync right now.',
            'calendar' => $result,
            'status' => $this->formatStatus($user->refresh()),
        ]);
    }

    public function syncAll(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $results = [];
        $errors = [];

        if ($this->google->hasScope($user, GoogleWorkspaceService::SCOPE_DRIVE_FILE)) {
            try {
                $results['drive'] = $this->google->syncDriveBackup($user);
            } catch (RuntimeException $e) {
                $errors['drive'] = $e->getMessage();
            }
        }

        if (
            $this->google->hasScope($user, GoogleWorkspaceService::SCOPE_SHEETS) ||
            $this->google->hasScope($user, GoogleWorkspaceService::SCOPE_DRIVE_FILE)
        ) {
            try {
                $results['sheets'] = $this->google->syncGoogleSheet($user);
            } catch (RuntimeException $e) {
                $errors['sheets'] = $e->getMessage();
            }
        }

        if ($this->google->hasScope($user, GoogleWorkspaceService::SCOPE_CALENDAR)) {
            try {
                $results['calendar'] = $this->google->syncCalendarBills($user);
            } catch (RuntimeException $e) {
                $errors['calendar'] = $e->getMessage();
            }
        }

        if ($results === [] && $errors === []) {
            return response()->json([
                'message' => 'No Google sync services are connected yet. Click "Connect Google Services" first.',
            ], 422);
        }

        return response()->json([
            'message' => $errors === []
                ? 'Synced Allocat with Google Drive, Sheets, and Calendar.'
                : 'Completed with partial Google sync warnings.',
            'results' => $results,
            'errors' => $errors,
            'status' => $this->formatStatus($user->refresh()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatStatus(User $user): array
    {
        $scopes = is_array($user->google_scopes) ? $user->google_scopes : [];
        $hasDrive = in_array(GoogleWorkspaceService::SCOPE_DRIVE_FILE, $scopes, true);
        $hasSheets = in_array(GoogleWorkspaceService::SCOPE_SHEETS, $scopes, true) || $hasDrive;
        $hasCalendar = in_array(GoogleWorkspaceService::SCOPE_CALENDAR, $scopes, true);
        $hasToken = (is_string($user->google_refresh_token) && $user->google_refresh_token !== '')
            || (is_string($user->google_access_token) && $user->google_access_token !== '');

        return [
            'configured' => $this->google->isConfigured(),
            'google_linked' => $user->google_id !== null && $user->google_id !== '',
            'google_email' => $user->google_email,
            'avatar_url' => $user->avatar_url,
            'has_password' => (bool) $user->has_password,
            'services_connected' => $hasToken && ($hasDrive || $hasSheets || $hasCalendar),
            'permissions' => [
                'drive' => $hasToken && $hasDrive,
                'sheets' => $hasToken && $hasSheets,
                'calendar' => $hasToken && $hasCalendar,
            ],
            'drive_file_id' => $user->google_drive_file_id,
            'drive_url' => $user->google_drive_file_id
                ? "https://drive.google.com/file/d/{$user->google_drive_file_id}/view"
                : null,
            'sheet_id' => $user->google_sheet_id,
            'sheet_url' => $user->google_sheet_id
                ? "https://docs.google.com/spreadsheets/d/{$user->google_sheet_id}/edit"
                : null,
            'last_synced_at' => $user->google_last_synced_at?->toISOString(),
        ];
    }
}
