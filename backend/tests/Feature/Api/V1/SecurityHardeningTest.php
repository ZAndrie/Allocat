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
}
