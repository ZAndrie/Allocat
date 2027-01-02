<?php

namespace Tests\Feature\Api\V1;

use App\Models\Bucket;
use App\Models\SharedPotContributor;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_api_responses_include_security_headers(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Permitted-Cross-Domain-Policies', 'none');
    }

    public function test_sync_blocks_client_share_token_forgery_unsafe_urls_and_cross_user_contributors(): void
    {
        $alice = User::factory()->create(['email' => 'alice@example.com']);
        $bob = User::factory()->create(['email' => 'bob@example.com']);

        $bobPotId = (string) Str::uuid();
        Bucket::query()->create([
            'id' => $bobPotId,
            'user_id' => $bob->id,
            'name' => 'Bob Trip Pot',
            'bucket_type' => 'SHARED_POT',
            'current_balance_cents' => 10000,
        ]);

        $aliceToken = $alice->createToken('alice-device')->plainTextToken;
        $aliceBucketId = (string) Str::uuid();
        $txId = (string) Str::uuid();
        $evilContribId = (string) Str::uuid();
        $now = now()->utc()->toISOString();

        $res = $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'buckets',
                    'entity_id' => $aliceBucketId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'Alice Pot',
                        'bucket_type' => 'SHARED_POT',
                        'current_balance_cents' => 0,
                        'share_token' => 'forged-weak-token',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
                [
                    'seq' => 2,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'transaction_type' => 'EXPENSE',
                        'amount_cents' => 5000,
                        'receipt_remote_url' => 'javascript:alert(1)',
                        'note' => 'Coffee',
                        'occurred_at' => $now,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
                [
                    'seq' => 3,
                    'entity_type' => 'shared_pot_contributors',
                    'entity_id' => $evilContribId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'bucket_id' => $bobPotId,
                        'member_name' => 'Intruder',
                        'expected_cents' => 1000,
                        'paid_cents' => 0,
                        'status' => 'UNPAID',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
                [
                    'seq' => 4,
                    'entity_type' => 'user_profile',
                    'entity_id' => $alice->id,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'currency_code' => 'INVALID_CUR',
                        'color_theme' => 'nonexistent-theme',
                        'savings_target_percent' => 999,
                        'updated_at' => now()->addMinute()->utc()->toISOString(),
                    ],
                ],
            ],
        ]);

        $res->assertOk();

        // 1. Forged share_token ignored
        $this->assertNull(Bucket::query()->find($aliceBucketId)?->share_token);

        // 2. javascript: URL stripped to null
        $this->assertNull(Transaction::query()->find($txId)?->receipt_remote_url);

        // 3. Cross-user contributor rejected
        $this->assertNull(SharedPotContributor::query()->find($evilContribId));
        $this->assertCount(1, $res->json('rejected'));

        // 4. Malformed profile enums rejected and out-of-range percentage clamped to 90
        $alice->refresh();
        $this->assertSame('PHP', $alice->currency_code);
        $this->assertSame(90, $alice->savings_target_percent);
    }

    public function test_invalid_uuids_and_like_wildcards_return_clean_errors_not_500(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('web')->plainTextToken;

        Transaction::query()->create([
            'id' => (string) Str::uuid(),
            'user_id' => $user->id,
            'transaction_type' => 'EXPENSE',
            'amount_cents' => 10000,
            'note' => '50% discount meal',
            'occurred_at' => now(),
        ]);
        Transaction::query()->create([
            'id' => (string) Str::uuid(),
            'user_id' => $user->id,
            'transaction_type' => 'EXPENSE',
            'amount_cents' => 20000,
            'note' => 'Regular lunch',
            'occurred_at' => now(),
        ]);

        // Non-UUID query filters return 422 instead of PostgreSQL 500
        $this->withToken($token)
            ->getJson('/api/v1/transactions?bucket_id=not-a-uuid')
            ->assertUnprocessable();

        $this->withToken($token)
            ->getJson('/api/v1/transactions?category_id=bad-id')
            ->assertUnprocessable();

        // Non-UUID share-link target returns 404 instead of PostgreSQL 500
        $this->withToken($token)
            ->postJson('/api/v1/shared-pots/not-a-uuid/share-link')
            ->assertNotFound();

        // Escaped LIKE wildcard matches only literal '%' instead of every row
        $this->withToken($token)
            ->getJson('/api/v1/transactions?search=50%25')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }

    public function test_changing_password_revokes_other_device_sessions_and_login_prunes_idle_tokens(): void
    {
        $user = User::factory()->create([
            'email' => 'multi@example.com',
            'password' => 'oldpass123',
        ]);

        $deviceA = $user->createToken('device-a')->plainTextToken;
        $deviceB = $user->createToken('device-b')->plainTextToken;

        // Change password from device A
        $this->withToken($deviceA)
            ->putJson('/api/v1/auth/password', [
                'current_password' => 'oldpass123',
                'password' => 'newpass123',
                'password_confirmation' => 'newpass123',
            ])
            ->assertOk();

        // Device A stays signed in, Device B is revoked
        $this->assertDatabaseCount('personal_access_tokens', 1);

        $this->app['auth']->forgetGuards();
        $this->withToken($deviceA)->getJson('/api/v1/auth/me')->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($deviceB)->getJson('/api/v1/auth/me')->assertUnauthorized();

        // Mark remaining token as idle > 10m and sign in fresh → stale token pruned automatically
        $user->tokens()->firstOrFail()->forceFill(['last_used_at' => now()->subMinutes(15)])->save();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'multi@example.com',
            'password' => 'newpass123',
        ])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_private_api_responses_disable_caching_and_enforce_csp(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('web')->plainTextToken;

        $this->assertStringContainsString('|allocat_', $token);

        $res = $this->withToken($token)->getJson('/api/v1/auth/me');
        $res
            ->assertOk()
            ->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
            ->assertHeader('Pragma', 'no-cache');

        $cacheControl = (string) $res->headers->get('Cache-Control');
        $this->assertStringContainsString('no-store', $cacheControl);
        $this->assertStringContainsString('private', $cacheControl);
    }

    public function test_password_strength_and_brute_force_login_lockout_and_audit_log(): void
    {
        // Weak passwords rejected on register
        $this->postJson('/api/v1/auth/register', [
            'first_name' => 'Sam',
            'last_name' => 'Cruz',
            'email' => 'weak@example.com',
            'contact_number' => '09171234567',
            'password' => '123456',
            'password_confirmation' => '123456',
        ])->assertUnprocessable()->assertJsonValidationErrors(['password']);

        $this->postJson('/api/v1/auth/register', [
            'first_name' => 'Sam',
            'last_name' => 'Cruz',
            'email' => 'weak2@example.com',
            'contact_number' => '09171234567',
            'password' => 'onlyletters',
            'password_confirmation' => 'onlyletters',
        ])->assertUnprocessable()->assertJsonValidationErrors(['password']);

        // Strong password succeeds
        $reg = $this->postJson('/api/v1/auth/register', [
            'first_name' => 'Sam',
            'last_name' => 'Cruz',
            'email' => 'strong@example.com',
            'contact_number' => '09171234567',
            'password' => 'StrongPass123',
            'password_confirmation' => 'StrongPass123',
            'accepted_terms' => true,
        ])->assertCreated();

        $token = (string) $reg->json('token');

        // 5 consecutive wrong passwords trigger progressive 429 lockout
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'strong@example.com',
                'password' => 'WrongPass99',
            ])->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'strong@example.com',
            'password' => 'StrongPass123',
        ])->assertStatus(429)->assertHeader('Retry-After');

        // Audit activity log contains registration, failed attempts, and lockout
        $activity = $this->withToken($token)->getJson('/api/v1/security/activity')->assertOk();
        $types = collect($activity->json('events'))->pluck('event_type')->all();
        $this->assertContains('account_registered', $types);
        $this->assertContains('login_failed', $types);
        $this->assertContains('login_locked', $types);
    }

    public function test_active_session_management_and_shared_pot_link_revocation(): void
    {
        $alice = User::factory()->create(['email' => 'sessions@example.com']);
        $bob = User::factory()->create(['email' => 'bob-sessions@example.com']);

        $tokenA = $alice->createToken('Laptop')->plainTextToken;
        $alice->createToken('Phone');
        $bobToken = $bob->createToken('BobDevice');

        // List sessions shows 2 devices
        $sessionsRes = $this->withToken($tokenA)->getJson('/api/v1/security/sessions')->assertOk();
        $this->assertCount(2, $sessionsRes->json('sessions'));

        // Alice cannot revoke Bob's session token
        $this->withToken($tokenA)
            ->deleteJson("/api/v1/security/sessions/{$bobToken->accessToken->id}")
            ->assertNotFound();

        // Alice signs out all other devices
        $this->withToken($tokenA)
            ->postJson('/api/v1/security/sessions/revoke-others')
            ->assertOk()
            ->assertJsonPath('revoked_count', 1);

        // Shared pot share-link revocation & archived hiding
        $potId = (string) Str::uuid();
        Bucket::query()->create([
            'id' => $potId,
            'user_id' => $alice->id,
            'name' => 'Team Trip',
            'bucket_type' => 'SHARED_POT',
            'current_balance_cents' => 50000,
        ]);

        $link = $this->withToken($tokenA)
            ->postJson("/api/v1/shared-pots/{$potId}/share-link")
            ->assertOk()
            ->json('share_token');

        $this->getJson("/api/v1/public/shared-pots/{$link}")->assertOk();

        // Archiving hides the public link immediately
        Bucket::query()->where('id', $potId)->update(['archived_at' => now()]);
        $this->getJson("/api/v1/public/shared-pots/{$link}")->assertNotFound();

        // Unarchive then explicitly revoke link
        Bucket::query()->where('id', $potId)->update(['archived_at' => null]);
        $this->getJson("/api/v1/public/shared-pots/{$link}")->assertOk();

        $this->withToken($tokenA)
            ->deleteJson("/api/v1/shared-pots/{$potId}/share-link")
            ->assertOk()
            ->assertJsonPath('share_token', null);

        $this->getJson("/api/v1/public/shared-pots/{$link}")->assertNotFound();
    }

    public function test_sync_clamps_extreme_amounts_and_rejects_fake_receipt_files(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('web')->plainTextToken;
        $txId = (string) Str::uuid();
        $now = now()->utc()->toISOString();

        $this->withToken($token)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'transaction_type' => 'EXPENSE',
                        'amount_cents' => -50000,
                        'note' => str_repeat('A', 900),
                        'occurred_at' => $now,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
            ],
        ])->assertOk();

        $saved = Transaction::query()->findOrFail($txId);
        $this->assertSame(0, (int) $saved->amount_cents);
        $this->assertSame(500, strlen((string) $saved->note));

        // Disguised non-image file rejected with 422
        $fakeFile = \Illuminate\Http\UploadedFile::fake()->createWithContent(
            'evil.jpg',
            '<?php echo "hacked"; ?>'
        );
        $this->withToken($token)
            ->postJson('/api/v1/receipts', ['receipt' => $fakeFile])
            ->assertUnprocessable();
    }

    public function test_mobile_and_app_sessions_stay_signed_in_while_desktop_web_idle_expires(): void
    {
        $user = User::factory()->create([
            'email' => 'devices@example.com',
            'password' => 'StrongPass123',
        ]);

        $webLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'devices@example.com',
            'password' => 'StrongPass123',
            'device_name' => 'allocat-web',
        ])->assertOk();
        $webToken = (string) $webLogin->json('token');

        $appLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'devices@example.com',
            'password' => 'StrongPass123',
            'device_name' => 'allocat-app',
        ])->assertOk();
        $appToken = (string) $appLogin->json('token');

        $mobileLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'devices@example.com',
            'password' => 'StrongPass123',
            'device_name' => 'allocat-mobile',
        ])->assertOk();
        $mobileToken = (string) $mobileLogin->json('token');

        // Backdate all 3 tokens by 2 days to simulate long inactivity
        $twoDaysAgo = now()->subDays(2);
        $user->tokens()->update([
            'created_at' => $twoDaysAgo,
            'last_used_at' => $twoDaysAgo,
        ]);

        // Desktop PC web session expires on inactivity (401)
        $this->withToken($webToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

        // Reset Sanctum in-memory guard cache between requests in same test
        $this->app['auth']->forgetGuards();

        // Installed app & personal mobile sessions remain valid (200)
        $this->withToken($appToken)->getJson('/api/v1/auth/me')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($mobileToken)->getJson('/api/v1/auth/me')->assertOk();

        // Pruning removes only expired desktop tokens, keeping mobile & app active
        $user->pruneExpiredIdleTokens();
        $remainingNames = $user->tokens()->pluck('name')->all();
        $this->assertNotContains('allocat-web', $remainingNames);
        $this->assertContains('allocat-app', $remainingNames);
        $this->assertContains('allocat-mobile', $remainingNames);
    }

    public function test_session_cap_late_offline_sync_uuid_sanitization_and_public_cache_headers(): void
    {
        $user = User::factory()->create();

        // 1. Per-account active session cap (max 10)
        for ($i = 0; $i < 12; $i++) {
            $user->issueDeviceToken('allocat-app');
        }
        $this->assertSame(10, $user->tokens()->count());

        $token = $user->issueDeviceToken('allocat-web')->plainTextToken;
        $this->assertSame(10, $user->tokens()->count());

        // 2. Malformed optional UUIDs sanitize cleanly to null while invalid required UUIDs are rejected cleanly.
        $offlineTxId = (string) Str::uuid();
        $badRuleId = (string) Str::uuid();
        $nowIso = now('UTC')->toISOString();

        $pushRes = $this->withToken($token)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'transactions',
                    'entity_id' => $offlineTxId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'transaction_type' => 'EXPENSE',
                        'amount_cents' => 12500,
                        'account_id' => 'not-a-valid-uuid',
                        'category_id' => 'also-invalid',
                        'note' => 'Offline snack',
                        'occurred_at' => $nowIso,
                        'created_at' => $nowIso,
                        'updated_at' => $nowIso,
                    ],
                ],
                [
                    'seq' => 2,
                    'entity_type' => 'split_rules',
                    'entity_id' => $badRuleId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'rule_name' => 'Broken Rule',
                        'trigger_type' => 'INCOME',
                        'split_type' => 'PERCENTAGE',
                        'allocation_value' => 1000,
                        'destination_bucket_id' => 'invalid-uuid',
                        'created_at' => $nowIso,
                        'updated_at' => $nowIso,
                    ],
                ],
            ],
        ])->assertOk();

        $this->assertContains($offlineTxId, $pushRes->json('accepted_ids'));
        $this->assertCount(1, $pushRes->json('rejected'));

        $savedTx = Transaction::query()->findOrFail($offlineTxId);
        $this->assertNull($savedTx->account_id);
        $this->assertNull($savedTx->category_id);

        // 3. Public Shared Pot response uses no-store so revocations take effect immediately
        $potId = (string) Str::uuid();
        Bucket::query()->create([
            'id' => $potId,
            'user_id' => $user->id,
            'name' => 'Instant Revoke Pot',
            'bucket_type' => 'SHARED_POT',
            'current_balance_cents' => 1000,
            'share_token' => 'TestPublicToken1234567890abcd',
        ]);

        $publicRes = $this->getJson('/api/v1/public/shared-pots/TestPublicToken1234567890abcd')
            ->assertOk();
        $this->assertStringContainsString('no-store', (string) $publicRes->headers->get('Cache-Control'));
    }
}
