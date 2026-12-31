<?php

namespace Tests\Feature\Api\V1;

use App\Http\Controllers\Api\V1\PasswordResetAndVerificationController;
use App\Mail\PasswordResetMail;
use App\Mail\VerifyEmailMail;
use App\Models\SystemError;
use App\Models\User;
use App\Services\ObservabilityService;
use App\Services\ReceiptStorageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class ProductionReadinessTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_and_reset_password_flow_is_anti_enumeration_and_revokes_sessions(): void
    {
        Mail::fake();

        // Unknown email still returns generic 200 OK without sending mail
        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'nobody@example.com',
        ])->assertOk();
        Mail::assertNothingSent();

        $user = User::factory()->create([
            'email' => 'member@example.com',
            'password' => 'OldPass123',
            'email_verified_at' => null,
        ]);
        $existingToken = $user->createToken('old-device')->plainTextToken;

        // Request reset email
        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'MEMBER@example.com',
        ])->assertOk();

        $capturedResetUrl = '';
        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$capturedResetUrl): bool {
            $capturedResetUrl = $mail->resetUrl;

            return $mail->hasTo('member@example.com');
        });

        $this->assertNotEmpty($capturedResetUrl);
        parse_str((string) parse_url($capturedResetUrl, PHP_URL_QUERY), $query);
        $plainToken = (string) ($query['token'] ?? '');
        $this->assertNotEmpty($plainToken);

        // Wrong token rejected
        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'member@example.com',
            'token' => str_repeat('a', 64),
            'password' => 'NewPass456',
            'password_confirmation' => 'NewPass456',
        ])->assertUnprocessable()->assertJsonValidationErrors(['token']);

        // Valid reset updates password, revokes old tokens, and marks email verified
        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'member@example.com',
            'token' => $plainToken,
            'password' => 'NewPass456',
            'password_confirmation' => 'NewPass456',
        ])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'member@example.com']);
        $this->assertNotNull($user->fresh()->email_verified_at);

        // Old bearer token no longer works
        $this->app['auth']->forgetGuards();
        $this->withToken($existingToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

        // New password signs in cleanly
        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'NewPass456',
        ])->assertOk();
    }

    public function test_email_verification_signed_link_flow_and_tamper_protection(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'verifyme@example.com',
            'email_verified_at' => null,
        ]);
        $token = $user->createToken('web')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/v1/auth/email/verification-notification')
            ->assertOk()
            ->assertJsonPath('email_verified', false);

        $capturedUrl = '';
        Mail::assertSent(VerifyEmailMail::class, function (VerifyEmailMail $mail) use (&$capturedUrl): bool {
            $capturedUrl = $mail->verifyUrl;

            return $mail->hasTo('verifyme@example.com');
        });

        parse_str((string) parse_url($capturedUrl, PHP_URL_QUERY), $params);

        // Tampered signature rejected
        $this->postJson('/api/v1/auth/email/verify', [
            'id' => $params['id'],
            'hash' => $params['hash'],
            'expires' => (int) $params['expires'],
            'signature' => str_repeat('0', 64),
        ])->assertUnprocessable();

        // Valid signed link verifies email
        $this->postJson('/api/v1/auth/email/verify', [
            'id' => $params['id'],
            'hash' => $params['hash'],
            'expires' => (int) $params['expires'],
            'signature' => $params['signature'],
        ])
            ->assertOk()
            ->assertJsonPath('user.email_verified', true);

        $this->assertNotNull($user->fresh()->email_verified_at);

        // Resend when already verified returns already-verified without sending another email
        Mail::fake();
        $this->withToken($token)
            ->postJson('/api/v1/auth/email/verification-notification')
            ->assertOk()
            ->assertJsonPath('email_verified', true);
        Mail::assertNothingSent();
    }

    public function test_receipt_storage_status_and_misconfigured_cloud_disk_handling(): void
    {
        $service = app(ReceiptStorageService::class);

        config()->set('filesystems.receipt_disk', 'public');
        $publicStatus = $service->status();
        $this->assertSame('public', $publicStatus['disk']);
        $this->assertFalse($publicStatus['persistent']);

        config()->set('filesystems.receipt_disk', 'azure');
        config()->set('filesystems.disks.azure.connection_string', null);
        $azureUnconfigured = $service->status();
        $this->assertTrue($azureUnconfigured['persistent']);
        $this->assertFalse($azureUnconfigured['configured']);

        // Misconfigured cloud disk returns clean 503 instead of crashing with 500
        $user = User::factory()->create();
        $token = $user->createToken('web')->plainTextToken;

        $pngBytes = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        );
        $file = UploadedFile::fake()->createWithContent('receipt.png', $pngBytes);

        $this->withToken($token)
            ->post('/api/v1/receipts', ['receipt' => $file])
            ->assertStatus(503);

        // Valid public disk upload still succeeds cleanly
        Storage::fake('public');
        config()->set('filesystems.receipt_disk', 'public');
        $file2 = UploadedFile::fake()->createWithContent('receipt.png', $pngBytes);
        $this->withToken($token)
            ->post('/api/v1/receipts', ['receipt' => $file2])
            ->assertCreated()
            ->assertJsonPath('storage_disk', 'public')
            ->assertJsonPath('persistent', false);
    }

    public function test_deep_health_probe_client_telemetry_observability_and_admin_error_monitor(): void
    {
        // Deep health check returns 200 with DB latency & storage persistence status
        $this->getJson('/api/v1/health?deep=1')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('db', 'ok')
            ->assertJsonStructure(['db_latency_ms', 'receipt_storage_persistent', 'timestamp']);

        // Client crash telemetry deduplicates & redacts bearer tokens
        $payload = [
            'name' => 'TypeError',
            'message' => 'Failed with Bearer secret-token-12345 in view',
            'route' => '/dashboard',
            'component_stack' => 'at DashboardPage (DashboardPage.tsx:42)',
        ];
        $this->postJson('/api/v1/telemetry/client-error', $payload)->assertStatus(202);
        $this->postJson('/api/v1/telemetry/client-error', $payload)->assertStatus(202);

        $this->assertDatabaseCount('system_errors', 1);
        $err = SystemError::query()->firstOrFail();
        $this->assertSame(2, $err->occurrences);
        $this->assertSame('frontend', $err->source);
        $this->assertStringNotContainsString('secret-token-12345', $err->message);
        $this->assertStringContainsString('[REDACTED]', $err->message);

        // Backend 5xx capture dispatches webhook when configured (and deduplicates alerts)
        Http::fake(['https://alerts.example.test/*' => Http::response(['ok' => true], 200)]);
        config()->set('app.alert_webhook_url', 'https://alerts.example.test/hook');
        app(ObservabilityService::class)->captureException(new RuntimeException('Database timeout postgresql://u:pass@host/db'));

        $this->assertDatabaseCount('system_errors', 2);
        $backendErr = SystemError::query()->where('source', 'backend')->firstOrFail();
        $this->assertStringNotContainsString('u:pass', $backendErr->message);
        Http::assertSentCount(1);

        // Admin can view overview metrics, list system errors, and resolve an error
        $admin = User::factory()->create(['email' => 'ops@allocat.ph', 'is_admin' => true]);
        $adminToken = $admin->createToken('ops')->plainTextToken;

        $this->withToken($adminToken)
            ->getJson('/api/v1/admin/overview')
            ->assertOk()
            ->assertJsonPath('metrics.unresolved_errors', 2)
            ->assertJsonPath('health.alert_webhook_configured', true);

        $this->withToken($adminToken)
            ->getJson('/api/v1/admin/errors')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->withToken($adminToken)
            ->postJson("/api/v1/admin/errors/{$err->id}/resolve")
            ->assertOk();

        $this->assertNotNull($err->fresh()->resolved_at);
        $this->assertSame(1, SystemError::query()->whereNull('resolved_at')->count());
    }
}
