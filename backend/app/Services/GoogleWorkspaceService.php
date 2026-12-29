<?php

namespace App\Services;

use App\Models\Account;
use App\Models\Bucket;
use App\Models\Category;
use App\Models\Debt;
use App\Models\FixedObligation;
use App\Models\QuickLogPreset;
use App\Models\SplitRule;
use App\Models\Streak;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GoogleWorkspaceService
{
    public const SCOPE_DRIVE_FILE = 'https://www.googleapis.com/auth/drive.file';
    public const SCOPE_SHEETS = 'https://www.googleapis.com/auth/spreadsheets';
    public const SCOPE_CALENDAR = 'https://www.googleapis.com/auth/calendar.events';

    public function isConfigured(): bool
    {
        return trim((string) config('services.google.client_id')) !== ''
            && trim((string) config('services.google.client_secret')) !== '';
    }

    /**
     * Exchange an OAuth2 authorization code (GIS popup `postmessage`) for tokens.
     *
     * @return array{
     *   access_token: string,
     *   refresh_token: ?string,
     *   expires_in: int,
     *   scope: string,
     *   id_token: ?string
     * }
     */
    public function exchangeAuthCode(string $code, string $redirectUri = 'postmessage'): array
    {
        $clientId = trim((string) config('services.google.client_id'));
        $clientSecret = trim((string) config('services.google.client_secret'));

        if ($clientId === '' || $clientSecret === '') {
            throw new RuntimeException('Google OAuth is not configured on this server yet.');
        }

        $response = Http::asForm()
            ->timeout(15)
            ->post('https://oauth2.googleapis.com/token', [
                'code' => $code,
                'client_id' => $clientId,
                'client_secret' => $clientSecret,
                'redirect_uri' => $redirectUri,
                'grant_type' => 'authorization_code',
            ]);

        if (! $response->successful()) {
            $detail = (string) ($response->json('error_description') ?? $response->json('error') ?? 'Could not verify Google authorization code.');
            throw new RuntimeException($detail);
        }

        $accessToken = (string) $response->json('access_token', '');
        if ($accessToken === '') {
            throw new RuntimeException('Google did not return an access token.');
        }

        return [
            'access_token' => $accessToken,
            'refresh_token' => is_string($response->json('refresh_token')) ? $response->json('refresh_token') : null,
            'expires_in' => (int) $response->json('expires_in', 3600),
            'scope' => (string) $response->json('scope', ''),
            'id_token' => is_string($response->json('id_token')) ? $response->json('id_token') : null,
        ];
    }

    /**
     * Fetch verified Google user identity using an access token or ID token.
     *
     * Security note (OpenID Connect Core 1.0 §3.1.3.7):
     * - When `$idTokenFromDirectExchange` is true, `$idToken` was just received directly
     *   over verified TLS from `https://oauth2.googleapis.com/token` using our server
     *   client secret. After strictly validating `iss`, `aud`, `exp`, `sub`, and
     *   `email_verified`, we can avoid a redundant second HTTPS call to `userinfo`.
     * - When `$idTokenFromDirectExchange` is false (client-supplied credential), we ALWAYS
     *   verify the token remotely via Google's `tokeninfo` endpoint.
     *
     * @return array{
     *   google_id: string,
     *   email: string,
     *   first_name: string,
     *   last_name: string,
     *   display_name: string,
     *   avatar_url: ?string
     * }
     */
    public function fetchVerifiedProfile(
        ?string $accessToken,
        ?string $idToken = null,
        bool $idTokenFromDirectExchange = false
    ): array {
        $data = null;

        // Fast path: strictly validate OIDC claims on a TLS-exchanged id_token (saves 1 HTTPS round-trip)
        if ($idTokenFromDirectExchange && $idToken !== null && $idToken !== '') {
            $data = $this->extractVerifiedDirectIdTokenClaims($idToken);
        }

        if (! is_array($data) && $accessToken !== null && $accessToken !== '') {
            $response = Http::withToken($accessToken)
                ->timeout(12)
                ->get('https://openidconnect.googleapis.com/v1/userinfo');

            if ($response->successful()) {
                $data = $response->json();
            }
        }

        if (! is_array($data) && $idToken !== null && $idToken !== '') {
            $response = Http::timeout(12)->get('https://oauth2.googleapis.com/tokeninfo', [
                'id_token' => $idToken,
            ]);

            if (! $response->successful()) {
                throw new RuntimeException('Could not verify Google sign-in token.');
            }

            $tokenData = $response->json();
            $expectedClientId = trim((string) config('services.google.client_id'));
            if ($expectedClientId !== '' && (string) ($tokenData['aud'] ?? '') !== $expectedClientId) {
                throw new RuntimeException('Google token audience mismatch.');
            }

            $data = $tokenData;
        }

        if (! is_array($data)) {
            throw new RuntimeException('Could not retrieve your Google profile.');
        }

        $googleId = trim((string) ($data['sub'] ?? ''));
        $email = strtolower(trim((string) ($data['email'] ?? '')));
        $emailVerified = filter_var($data['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if ($googleId === '' || $email === '' || ! $emailVerified) {
            throw new RuntimeException('A verified Google email address is required.');
        }

        $given = trim((string) ($data['given_name'] ?? ''));
        $family = trim((string) ($data['family_name'] ?? ''));
        $fullName = trim((string) ($data['name'] ?? ''));

        if ($given === '' && $fullName !== '') {
            $parts = preg_split('/\s+/', $fullName) ?: [];
            $given = (string) ($parts[0] ?? 'Allocat');
            $family = count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : 'User';
        }

        if ($given === '') {
            $given = ucfirst(explode('@', $email)[0] ?: 'Allocat');
        }
        if ($family === '') {
            $family = 'User';
        }

        $displayName = $fullName !== '' ? $fullName : trim("{$given} {$family}");
        $avatarUrl = is_string($data['picture'] ?? null) ? substr(trim($data['picture']), 0, 512) : null;

        return [
            'google_id' => $googleId,
            'email' => $email,
            'first_name' => substr($given, 0, 60),
            'last_name' => substr($family, 0, 60),
            'display_name' => substr($displayName, 0, 140),
            'avatar_url' => $avatarUrl !== '' ? $avatarUrl : null,
        ];
    }

    /**
     * Strictly validates claims on an `id_token` returned directly over TLS from
     * Google's token endpoint (`https://oauth2.googleapis.com/token`).
     * Returns null (triggering the `userinfo` fallback) if any claim is missing or invalid.
     *
     * @return ?array<string, mixed>
     */
    private function extractVerifiedDirectIdTokenClaims(string $idToken): ?array
    {
        $parts = explode('.', $idToken);
        if (count($parts) !== 3 || $parts[1] === '') {
            return null;
        }

        $b64 = strtr($parts[1], '-_', '+/');
        $padLen = strlen($b64) % 4;
        if ($padLen > 0) {
            $b64 .= str_repeat('=', 4 - $padLen);
        }

        $decoded = base64_decode($b64, true);
        if ($decoded === false) {
            return null;
        }

        $claims = json_decode($decoded, true);
        if (! is_array($claims)) {
            return null;
        }

        $iss = (string) ($claims['iss'] ?? '');
        if ($iss !== 'https://accounts.google.com' && $iss !== 'accounts.google.com') {
            return null;
        }

        $expectedClientId = trim((string) config('services.google.client_id'));
        if ($expectedClientId === '' || (string) ($claims['aud'] ?? '') !== $expectedClientId) {
            return null;
        }

        $exp = (int) ($claims['exp'] ?? 0);
        if ($exp < (time() - 60)) {
            return null;
        }

        $sub = trim((string) ($claims['sub'] ?? ''));
        $email = strtolower(trim((string) ($claims['email'] ?? '')));
        $emailVerified = filter_var($claims['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if ($sub === '' || $email === '' || ! $emailVerified) {
            return null;
        }

        return $claims;
    }

    /**
     * Store OAuth tokens and normalized scopes on the user model.
     */
    public function persistTokens(User $user, array $tokens): void
    {
        $incomingScopes = array_values(array_filter(
            preg_split('/\s+/', trim((string) ($tokens['scope'] ?? ''))) ?: []
        ));
        $existingScopes = is_array($user->google_scopes) ? $user->google_scopes : [];
        $mergedScopes = array_values(array_unique(array_merge($existingScopes, $incomingScopes)));

        $updates = [
            'google_access_token' => $tokens['access_token'],
            'google_token_expires_at' => now()->addSeconds(max(60, (int) ($tokens['expires_in'] ?? 3600))),
            'google_scopes' => $mergedScopes,
        ];

        if (! empty($tokens['refresh_token'])) {
            $updates['google_refresh_token'] = $tokens['refresh_token'];
        }

        $user->forceFill($updates)->save();
    }

    /**
     * Check whether the user has granted a specific Google OAuth scope.
     */
    public function hasScope(User $user, string $scope): bool
    {
        $scopes = is_array($user->google_scopes) ? $user->google_scopes : [];

        return in_array($scope, $scopes, true);
    }

    /**
     * Return a valid access token, automatically refreshing via the stored refresh token when needed.
     */
    public function getValidAccessToken(User $user): string
    {
        $currentToken = $user->google_access_token;
        $expiresAt = $user->google_token_expires_at;

        if (
            is_string($currentToken) &&
            $currentToken !== '' &&
            $expiresAt instanceof Carbon &&
            $expiresAt->gt(now()->addSeconds(60))
        ) {
            return $currentToken;
        }

        $refreshToken = $user->google_refresh_token;
        if (! is_string($refreshToken) || $refreshToken === '') {
            throw new RuntimeException('Google connection expired. Please reconnect your Google account in Settings.');
        }

        $response = Http::asForm()
            ->timeout(15)
            ->post('https://oauth2.googleapis.com/token', [
                'client_id' => trim((string) config('services.google.client_id')),
                'client_secret' => trim((string) config('services.google.client_secret')),
                'refresh_token' => $refreshToken,
                'grant_type' => 'refresh_token',
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Could not refresh your Google session. Please reconnect Google Services in Settings.');
        }

        $newAccessToken = (string) $response->json('access_token', '');
        if ($newAccessToken === '') {
            throw new RuntimeException('Google returned an empty refreshed access token.');
        }

        $user->forceFill([
            'google_access_token' => $newAccessToken,
            'google_token_expires_at' => now()->addSeconds(max(60, (int) $response->json('expires_in', 3600))),
        ])->save();

        return $newAccessToken;
    }

    /**
     * Save or update a complete Allocat JSON backup file (`Allocat-Backup.json`) in Google Drive.
     *
     * @return array{file_id: string, file_name: string, web_view_link: string, synced_at: string}
     */
    public function syncDriveBackup(User $user): array
    {
        if (! $this->hasScope($user, self::SCOPE_DRIVE_FILE)) {
            throw new RuntimeException('Google Drive permission is not connected yet. Click "Connect Google Services" first.');
        }

        $accessToken = $this->getValidAccessToken($user);
        $snapshot = $this->buildUserBackupPayload($user);
        $jsonBody = (string) json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        $fileName = 'Allocat-Backup.json';

        $fileId = $user->google_drive_file_id;
        $updatedExisting = false;

        if (is_string($fileId) && $fileId !== '') {
            $patch = Http::withToken($accessToken)
                ->timeout(20)
                ->withBody($jsonBody, 'application/json')
                ->patch("https://www.googleapis.com/upload/drive/v3/files/{$fileId}?uploadType=media&fields=id,name,webViewLink");

            if ($patch->successful()) {
                $updatedExisting = true;
                $fileId = (string) $patch->json('id', $fileId);
            } elseif ($patch->status() !== 404) {
                throw new RuntimeException('Google Drive backup update failed: '.$patch->status());
            }
        }

        if (! $updatedExisting) {
            $boundary = 'allocat_drive_'.bin2hex(random_bytes(8));
            $metadata = (string) json_encode([
                'name' => $fileName,
                'mimeType' => 'application/json',
                'description' => 'Allocat personal finance workspace backup',
            ]);

            $multipartBody = "--{$boundary}\r\n"
                ."Content-Type: application/json; charset=UTF-8\r\n\r\n"
                ."{$metadata}\r\n"
                ."--{$boundary}\r\n"
                ."Content-Type: application/json; charset=UTF-8\r\n\r\n"
                ."{$jsonBody}\r\n"
                ."--{$boundary}--";

            $create = Http::withToken($accessToken)
                ->timeout(20)
                ->withBody($multipartBody, "multipart/related; boundary={$boundary}")
                ->post('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink');

            if (! $create->successful()) {
                throw new RuntimeException('Could not create backup file in Google Drive (status '.$create->status().').');
            }

            $fileId = (string) $create->json('id', '');
        }

        $syncedAt = now();
        $user->forceFill([
            'google_drive_file_id' => $fileId,
            'google_last_synced_at' => $syncedAt,
        ])->save();

        return [
            'file_id' => $fileId,
            'file_name' => $fileName,
            'web_view_link' => "https://drive.google.com/file/d/{$fileId}/view",
            'synced_at' => $syncedAt->toISOString(),
        ];
    }

    /**
     * Create or update a 3-tab Google Sheet (`Overview`, `Wallets`, `Transactions`).
     *
     * @return array{spreadsheet_id: string, spreadsheet_url: string, rows_written: int, synced_at: string}
     */
    public function syncGoogleSheet(User $user): array
    {
        if (! $this->hasScope($user, self::SCOPE_SHEETS) && ! $this->hasScope($user, self::SCOPE_DRIVE_FILE)) {
            throw new RuntimeException('Google Sheets permission is not connected yet. Click "Connect Google Services" first.');
        }

        $accessToken = $this->getValidAccessToken($user);
        $currency = $user->currency_code ?: 'PHP';

        $accounts = Account::query()->where('user_id', $user->id)->whereNull('deleted_at')->orderBy('sort_order')->get();
        $buckets = Bucket::query()->where('user_id', $user->id)->whereNull('deleted_at')->get();
        $categories = Category::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->keyBy('id');
        $accountMap = $accounts->keyBy('id');
        $transactions = Transaction::query()
            ->where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->orderByDesc('occurred_at')
            ->limit(500)
            ->get();
        $bills = FixedObligation::query()
            ->where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->where('is_paid', false)
            ->orderBy('due_date')
            ->get();

        $totalLiquid = $accounts->sum('current_balance_cents');
        $totalLocked = $buckets->where('is_locked', true)->sum('current_balance_cents');
        $totalUpcomingBills = $bills->sum('amount_cents');

        $overviewRows = [
            ['Allocat Personal Finance Summary', ''],
            ['Account Holder', $user->display_name],
            ['Currency', $currency],
            ['Last Synced (UTC)', now()->toDateTimeString()],
            ['', ''],
            ['Metric', "Amount ({$currency})"],
            ['Total Across Wallets', round($totalLiquid / 100, 2)],
            ['Locked Savings & Goals', round($totalLocked / 100, 2)],
            ['Upcoming Unpaid Bills', round($totalUpcomingBills / 100, 2)],
            ['Total Recorded Transactions', $transactions->count()],
        ];

        $walletRows = [['Wallet Name', 'Type', "Balance ({$currency})", 'Default']];
        foreach ($accounts as $account) {
            $walletRows[] = [
                $account->name,
                $account->account_type,
                round($account->current_balance_cents / 100, 2),
                $account->is_default ? 'Yes' : 'No',
            ];
        }

        $txRows = [['Date', 'Type', 'Category', 'Wallet', "Amount ({$currency})", 'Note']];
        foreach ($transactions as $tx) {
            $catName = $tx->category_id && $categories->has($tx->category_id)
                ? $categories->get($tx->category_id)->name
                : 'Uncategorized';
            $walletName = $tx->account_id && $accountMap->has($tx->account_id)
                ? $accountMap->get($tx->account_id)->name
                : '';

            $txRows[] = [
                $tx->occurred_at?->toDateString() ?? '',
                $tx->transaction_type,
                $catName,
                $walletName,
                round($tx->amount_cents / 100, 2),
                (string) ($tx->note ?? ''),
            ];
        }

        $sheetId = $user->google_sheet_id;
        $needsCreate = ! is_string($sheetId) || $sheetId === '';

        if (! $needsCreate) {
            $clear = Http::withToken($accessToken)
                ->timeout(15)
                ->post("https://sheets.googleapis.com/v4/spreadsheets/{$sheetId}/values:batchClear", [
                    'ranges' => ['Overview!A1:Z100', 'Wallets!A1:Z200', 'Transactions!A1:Z1000'],
                ]);

            if ($clear->status() === 404) {
                $needsCreate = true;
            } elseif (! $clear->successful()) {
                throw new RuntimeException('Could not clear existing Google Sheet (status '.$clear->status().').');
            }
        }

        if ($needsCreate) {
            $create = Http::withToken($accessToken)
                ->timeout(20)
                ->post('https://sheets.googleapis.com/v4/spreadsheets', [
                    'properties' => [
                        'title' => 'Allocat — Personal Finance Ledger',
                    ],
                    'sheets' => [
                        ['properties' => ['title' => 'Overview']],
                        ['properties' => ['title' => 'Wallets']],
                        ['properties' => ['title' => 'Transactions']],
                    ],
                ]);

            if (! $create->successful()) {
                throw new RuntimeException('Could not create Google Sheet (status '.$create->status().').');
            }

            $sheetId = (string) $create->json('spreadsheetId', '');
        }

        $update = Http::withToken($accessToken)
            ->timeout(20)
            ->post("https://sheets.googleapis.com/v4/spreadsheets/{$sheetId}/values:batchUpdate", [
                'valueInputOption' => 'USER_ENTERED',
                'data' => [
                    ['range' => 'Overview!A1', 'values' => $overviewRows],
                    ['range' => 'Wallets!A1', 'values' => $walletRows],
                    ['range' => 'Transactions!A1', 'values' => $txRows],
                ],
            ]);

        if (! $update->successful()) {
            throw new RuntimeException('Could not write rows to Google Sheets (status '.$update->status().').');
        }

        $syncedAt = now();
        $user->forceFill([
            'google_sheet_id' => $sheetId,
            'google_last_synced_at' => $syncedAt,
        ])->save();

        return [
            'spreadsheet_id' => $sheetId,
            'spreadsheet_url' => "https://docs.google.com/spreadsheets/d/{$sheetId}/edit",
            'rows_written' => count($overviewRows) + count($walletRows) + count($txRows),
            'synced_at' => $syncedAt->toISOString(),
        ];
    }

    /**
     * Sync unpaid upcoming bills (`fixed_obligations`) as all-day reminders on the user's primary Google Calendar.
     *
     * @return array{synced_count: int, synced_at: string}
     */
    public function syncCalendarBills(User $user): array
    {
        if (! $this->hasScope($user, self::SCOPE_CALENDAR)) {
            throw new RuntimeException('Google Calendar permission is not connected yet. Click "Connect Google Services" first.');
        }

        $accessToken = $this->getValidAccessToken($user);
        $currency = $user->currency_code ?: 'PHP';

        $bills = FixedObligation::query()
            ->where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->where('is_paid', false)
            ->orderBy('due_date')
            ->get();

        $syncedCount = 0;

        foreach ($bills as $bill) {
            $dueDate = Carbon::parse($bill->due_date);
            $amountFormatted = $currency.' '.number_format($bill->amount_cents / 100, 2);

            $eventPayload = [
                'summary' => "Allocat Bill Due: {$bill->title} ({$amountFormatted})",
                'description' => "Scheduled {$bill->recurrence} bill from your Allocat budget workspace.",
                'start' => ['date' => $dueDate->toDateString()],
                'end' => ['date' => $dueDate->copy()->addDay()->toDateString()],
                'extendedProperties' => [
                    'private' => [
                        'allocat_bill_id' => $bill->id,
                    ],
                ],
            ];

            $eventId = $bill->google_calendar_event_id;
            $updated = false;

            if (is_string($eventId) && $eventId !== '') {
                $put = Http::withToken($accessToken)
                    ->timeout(15)
                    ->put("https://www.googleapis.com/calendar/v3/calendars/primary/events/{$eventId}", $eventPayload);

                if ($put->successful()) {
                    $updated = true;
                } elseif ($put->status() !== 404) {
                    throw new RuntimeException('Could not update Google Calendar event (status '.$put->status().').');
                }
            }

            if (! $updated) {
                $post = Http::withToken($accessToken)
                    ->timeout(15)
                    ->post('https://www.googleapis.com/calendar/v3/calendars/primary/events', $eventPayload);

                if (! $post->successful()) {
                    throw new RuntimeException('Could not create Google Calendar bill reminder (status '.$post->status().').');
                }

                $newEventId = (string) $post->json('id', '');
                if ($newEventId !== '') {
                    $bill->forceFill(['google_calendar_event_id' => $newEventId])->save();
                }
            }

            $syncedCount++;
        }

        $syncedAt = now();
        $user->forceFill(['google_last_synced_at' => $syncedAt])->save();

        return [
            'synced_count' => $syncedCount,
            'synced_at' => $syncedAt->toISOString(),
        ];
    }

    /**
     * Revoke stored Google OAuth tokens (best-effort) and clear local service credentials.
     */
    public function revokeServiceTokens(User $user): void
    {
        $tokenToRevoke = $user->google_refresh_token ?: $user->google_access_token;

        if (is_string($tokenToRevoke) && $tokenToRevoke !== '') {
            try {
                Http::asForm()
                    ->timeout(10)
                    ->post('https://oauth2.googleapis.com/revoke', ['token' => $tokenToRevoke]);
            } catch (\Throwable) {
                // Best-effort revocation
            }
        }

        $user->forceFill([
            'google_access_token' => null,
            'google_refresh_token' => null,
            'google_token_expires_at' => null,
            'google_scopes' => null,
        ])->save();
    }

    /**
     * @return array<string, mixed>
     */
    private function buildUserBackupPayload(User $user): array
    {
        return [
            'app' => 'Allocat',
            'schema_version' => 1,
            'exported_at' => now()->toISOString(),
            'profile' => [
                'id' => $user->id,
                'display_name' => $user->display_name,
                'email' => $user->email,
                'currency_code' => $user->currency_code,
                'color_theme' => $user->color_theme,
                'allowance_cycle' => $user->allowance_cycle,
                'next_allowance_date' => $user->next_allowance_date,
                'savings_target_percent' => $user->savings_target_percent,
            ],
            'accounts' => Account::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'buckets' => Bucket::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'categories' => Category::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'transactions' => Transaction::query()->where('user_id', $user->id)->whereNull('deleted_at')->orderByDesc('occurred_at')->get()->toArray(),
            'fixed_obligations' => FixedObligation::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'debts' => Debt::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'split_rules' => SplitRule::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'quick_log_presets' => QuickLogPreset::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
            'streaks' => Streak::query()->where('user_id', $user->id)->whereNull('deleted_at')->get()->toArray(),
        ];
    }
}
