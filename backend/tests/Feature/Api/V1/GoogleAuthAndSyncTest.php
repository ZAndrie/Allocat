<?php

namespace Tests\Feature\Api\V1;

use App\Models\Account;
use App\Models\FixedObligation;
use App\Models\Transaction;
use App\Models\User;
use App\Services\GoogleWorkspaceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class GoogleAuthAndSyncTest extends TestCase
{
    use RefreshDatabase;

    private string $testClientId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->testClientId = Str::uuid()->toString();
        config()->set('services.google.client_id', $this->testClientId);
        config()->set('services.google.client_secret', Str::random(24));
    }

    public function test_user_can_register_and_sign_in_with_google_code_and_auto_link_existing_email(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'google-access-1',
                'refresh_token' => 'google-refresh-1',
                'expires_in' => 3600,
                'scope' => 'openid email profile',
                'id_token' => 'fake-id-token',
            ]),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-sub-12345',
                'email' => 'maya.cruz@gmail.com',
                'email_verified' => true,
                'given_name' => 'Maya',
                'family_name' => 'Cruz',
                'name' => 'Maya Cruz',
                'picture' => 'https://lh3.googleusercontent.com/avatar.png',
            ]),
        ]);

        // 1. First-time Google sign-up creates user with has_password = false
        $first = $this->postJson('/api/v1/auth/google', [
            'code' => 'auth-code-xyz',
            'device_name' => 'allocat-web',
        ]);

        $first
            ->assertOk()
            ->assertJsonPath('is_new_user', true)
            ->assertJsonPath('user.email', 'maya.cruz@gmail.com')
            ->assertJsonPath('user.display_name', 'Maya Cruz')
            ->assertJsonPath('user.google_linked', true)
            ->assertJsonPath('user.has_password', false)
            ->assertJsonPath('user.auth_provider', 'google');

        $token = (string) $first->json('token');
        $this->assertNotEmpty($token);

        // Password login should politely point Google-only users to Google Sign-In
        $this->postJson('/api/v1/auth/login', [
            'email' => 'maya.cruz@gmail.com',
            'password' => 'anything',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email']);

        // Google-only user cannot unlink Google Sign-In before setting a password
        $this->withToken($token)
            ->postJson('/api/v1/google/disconnect', ['unlink_auth' => true])
            ->assertUnprocessable();

        // Google-only user can set their first password without a current password
        $this->withToken($token)
            ->putJson('/api/v1/auth/password', [
                'password' => 'newpass123',
                'password_confirmation' => 'newpass123',
            ])
            ->assertOk();

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.has_password', true)
            ->assertJsonPath('user.auth_provider', 'both');
    }

    public function test_google_login_links_existing_email_account_without_duplicating_user(): void
    {
        $existing = User::factory()->create([
            'email' => 'alex.santos@gmail.com',
            'password' => 'secret123',
            'has_password' => true,
        ]);

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'google-access-2',
                'expires_in' => 3600,
                'scope' => 'openid email profile',
            ]),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-sub-999',
                'email' => 'alex.santos@gmail.com',
                'email_verified' => true,
                'given_name' => 'Alex',
                'family_name' => 'Santos',
                'name' => 'Alex Santos',
            ]),
        ]);

        $response = $this->postJson('/api/v1/auth/google', ['code' => 'link-code']);

        $response
            ->assertOk()
            ->assertJsonPath('is_new_user', false)
            ->assertJsonPath('user.id', $existing->id)
            ->assertJsonPath('user.google_linked', true)
            ->assertJsonPath('user.auth_provider', 'both');

        $this->assertDatabaseCount('users', 1);
    }

    public function test_google_login_neutralizes_unverified_pre_registered_password_and_revokes_sessions(): void
    {
        $preRegistered = User::factory()->create([
            'email' => 'victim.owner@gmail.com',
            'password' => 'AttackerPass123',
            'has_password' => true,
            'email_verified_at' => null,
        ]);

        $attackerToken = $preRegistered->issueDeviceToken('allocat-web')->plainTextToken;

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'google-access-victim',
                'expires_in' => 3600,
                'scope' => 'openid email profile',
            ]),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-sub-victim-777',
                'email' => 'victim.owner@gmail.com',
                'email_verified' => true,
                'given_name' => 'Real',
                'family_name' => 'Owner',
                'name' => 'Real Owner',
            ]),
        ]);

        $this->postJson('/api/v1/auth/google', ['code' => 'victim-code'])
            ->assertOk()
            ->assertJsonPath('user.id', $preRegistered->id)
            ->assertJsonPath('user.google_linked', true)
            ->assertJsonPath('user.has_password', false)
            ->assertJsonPath('user.auth_provider', 'google');

        // Attacker's pre-existing session token is immediately revoked
        $this->app['auth']->forgetGuards();
        $this->withToken($attackerToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

        // Attacker's pre-registered password can no longer sign in
        $this->postJson('/api/v1/auth/login', [
            'email' => 'victim.owner@gmail.com',
            'password' => 'AttackerPass123',
        ])->assertUnprocessable();
    }

    public function test_user_can_connect_and_sync_google_drive_sheets_and_calendar(): void
    {
        $user = User::factory()->create([
            'email' => 'sync@gmail.com',
            'has_password' => true,
        ]);

        $account = Account::query()->create([
            'id' => (string) Str::uuid(),
            'user_id' => $user->id,
            'name' => 'Main Cash',
            'account_type' => 'CASH',
            'current_balance_cents' => 250000,
            'is_default' => true,
            'sort_order' => 0,
        ]);

        Transaction::query()->create([
            'id' => (string) Str::uuid(),
            'user_id' => $user->id,
            'transaction_type' => 'EXPENSE',
            'amount_cents' => 15000,
            'account_id' => $account->id,
            'note' => 'Lunch',
            'occurred_at' => now(),
        ]);

        $bill = FixedObligation::query()->create([
            'id' => (string) Str::uuid(),
            'user_id' => $user->id,
            'title' => 'Fiber Internet',
            'amount_cents' => 169900,
            'due_date' => '2027-01-15',
            'recurrence' => 'MONTHLY',
            'is_paid' => false,
        ]);

        $token = $user->createToken('test')->plainTextToken;

        $allScopes = implode(' ', [
            'openid',
            'email',
            'profile',
            GoogleWorkspaceService::SCOPE_DRIVE_FILE,
            GoogleWorkspaceService::SCOPE_SHEETS,
            GoogleWorkspaceService::SCOPE_CALENDAR,
        ]);

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'google-sync-access',
                'refresh_token' => 'google-sync-refresh',
                'expires_in' => 3600,
                'scope' => $allScopes,
            ]),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-sub-sync',
                'email' => 'sync@gmail.com',
                'email_verified' => true,
                'given_name' => 'Sync',
                'family_name' => 'User',
                'name' => 'Sync User',
            ]),
            'https://www.googleapis.com/upload/drive/v3/files*' => Http::response([
                'id' => 'drive-file-001',
                'name' => 'Allocat-Backup.json',
            ]),
            'https://sheets.googleapis.com/v4/spreadsheets' => Http::response([
                'spreadsheetId' => 'sheet-id-001',
            ]),
            'https://sheets.googleapis.com/v4/spreadsheets/sheet-id-001/values:batchClear' => Http::response([]),
            'https://sheets.googleapis.com/v4/spreadsheets/sheet-id-001/values:batchUpdate' => Http::response([
                'totalUpdatedCells' => 30,
            ]),
            'https://www.googleapis.com/calendar/v3/calendars/primary/events' => Http::response([
                'id' => 'cal-event-001',
            ]),
            'https://www.googleapis.com/calendar/v3/calendars/primary/events/cal-event-001' => Http::response([
                'id' => 'cal-event-001',
            ]),
            'https://oauth2.googleapis.com/revoke' => Http::response([], 200),
        ]);

        // Connect Google Services
        $this->withToken($token)
            ->postJson('/api/v1/google/connect', ['code' => 'workspace-code'])
            ->assertOk()
            ->assertJsonPath('status.google_linked', true)
            ->assertJsonPath('status.services_connected', true)
            ->assertJsonPath('status.permissions.drive', true)
            ->assertJsonPath('status.permissions.sheets', true)
            ->assertJsonPath('status.permissions.calendar', true);

        // Sync All (Drive + Sheets + Calendar)
        $this->withToken($token)
            ->postJson('/api/v1/google/sync/all')
            ->assertOk()
            ->assertJsonPath('results.drive.file_id', 'drive-file-001')
            ->assertJsonPath('results.sheets.spreadsheet_id', 'sheet-id-001')
            ->assertJsonPath('results.calendar.synced_count', 1)
            ->assertJsonPath('errors', []);

        // Confirm calendar event ID persisted on the bill for idempotent future updates
        $this->assertSame('cal-event-001', $bill->fresh()->google_calendar_event_id);

        // Re-sync Calendar should update existing event (PUT) instead of duplicating
        $this->withToken($token)
            ->postJson('/api/v1/google/sync/calendar')
            ->assertOk()
            ->assertJsonPath('calendar.synced_count', 1);

        // Disconnect Google Services & unlink auth (allowed since has_password = true)
        $this->withToken($token)
            ->postJson('/api/v1/google/disconnect', ['unlink_auth' => true])
            ->assertOk()
            ->assertJsonPath('status.google_linked', false)
            ->assertJsonPath('status.services_connected', false);
    }

    public function test_direct_tls_id_token_skips_userinfo_call_while_client_credential_always_verifies_remotely(): void
    {
        $validPayload = rtrim(strtr(base64_encode((string) json_encode([
            'iss' => 'https://accounts.google.com',
            'aud' => $this->testClientId,
            'exp' => time() + 3600,
            'sub' => 'fast-sub-001',
            'email' => 'fast@gmail.com',
            'email_verified' => true,
            'given_name' => 'Fast',
            'family_name' => 'User',
            'name' => 'Fast User',
        ])), '+/', '-_'), '=');
        $validJwt = "eyJhbGciOiJSUzI1NiJ9.{$validPayload}.sig";

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'access-fast',
                'expires_in' => 3600,
                'scope' => 'openid email profile',
                'id_token' => $validJwt,
            ]),
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'error_description' => 'Invalid Value',
            ], 400),
        ]);

        // 1. Direct code exchange uses validated id_token claims without making a second userinfo call
        $this->postJson('/api/v1/auth/google', ['code' => 'fast-code'])
            ->assertOk()
            ->assertJsonPath('user.email', 'fast@gmail.com')
            ->assertJsonPath('user.display_name', 'Fast User');

        Http::assertNotSent(fn ($request) => str_contains($request->url(), 'openidconnect.googleapis.com/v1/userinfo'));

        // 2. Client-supplied credential is NEVER blindly decoded — it must pass remote tokeninfo verification
        $this->postJson('/api/v1/auth/google', ['credential' => $validJwt])
            ->assertUnprocessable();

        Http::assertSent(fn ($request) => str_contains($request->url(), 'oauth2.googleapis.com/tokeninfo'));
    }
}
