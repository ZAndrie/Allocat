<?php

namespace Tests\Feature\Api\V1;

use App\Models\Bucket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class SyncAndReceiptsTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_update_profile_change_password_and_delete_account(): void
    {
        $user = User::factory()->create([
            'email' => 'profile@example.com',
            'password' => 'oldpass123',
        ]);
        $token = $user->createToken('test')->plainTextToken;

        // Update profile + financial & theme preferences
        $this->withToken($token)
            ->patchJson('/api/v1/auth/profile', [
                'first_name' => 'Elena',
                'middle_initial' => 'r',
                'last_name' => 'Cruz',
                'currency_code' => 'USD',
                'color_theme' => 'midnight-dark',
                'savings_target_percent' => 30,
                'enabled_modules' => [
                    'showQuickLog' => true,
                    'showAnalytics' => false,
                    'showPlan' => true,
                ],
                'onboarding_completed' => true,
            ])
            ->assertOk()
            ->assertJsonPath('user.display_name', 'Elena R. Cruz')
            ->assertJsonPath('user.currency_code', 'USD')
            ->assertJsonPath('user.color_theme', 'midnight-dark')
            ->assertJsonPath('user.savings_target_percent', 30)
            ->assertJsonPath('user.enabled_modules.showAnalytics', false)
            ->assertJsonPath('user.onboarding_completed', true);

        // Wrong current password fails
        $this->withToken($token)
            ->putJson('/api/v1/auth/password', [
                'current_password' => 'wrongpass',
                'password' => 'newpass123',
                'password_confirmation' => 'newpass123',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['current_password']);

        // Valid password change
        $this->withToken($token)
            ->putJson('/api/v1/auth/password', [
                'current_password' => 'oldpass123',
                'password' => 'newpass123',
                'password_confirmation' => 'newpass123',
            ])
            ->assertOk();

        // Login with new password works
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'profile@example.com',
            'password' => 'newpass123',
        ])->assertOk();

        // Delete account with valid password
        $this->withToken((string) $login->json('token'))
            ->deleteJson('/api/v1/auth/account', [
                'password' => 'newpass123',
            ])
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }

    public function test_delta_sync_push_and_pull_roundtrip_with_soft_delete_and_isolation(): void
    {
        $alice = User::factory()->create(['email' => 'alice@example.com']);
        $bob = User::factory()->create(['email' => 'bob@example.com']);

        $aliceToken = $alice->createToken('alice')->plainTextToken;
        $bobToken = $bob->createToken('bob')->plainTextToken;

        $accountId = (string) Str::uuid();
        $bucketId = (string) Str::uuid();
        $txId = (string) Str::uuid();
        $t1 = '2026-12-28T01:00:00.000Z';

        // Alice pushes onboarding account, bucket, and transaction
        $push = $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'accounts',
                    'entity_id' => $accountId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'id' => $accountId,
                        'name' => 'Cash on Hand',
                        'account_type' => 'CASH',
                        'current_balance_cents' => 150000,
                        'is_default' => true,
                        'sort_order' => 1,
                        'created_at' => $t1,
                        'updated_at' => $t1,
                        'deleted_at' => null,
                    ],
                ],
                [
                    'seq' => 2,
                    'entity_type' => 'buckets',
                    'entity_id' => $bucketId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'id' => $bucketId,
                        'name' => 'Daily Spend',
                        'bucket_type' => 'PERSONAL_SPENDING',
                        'current_balance_cents' => 150000,
                        'target_amount_cents' => null,
                        'target_date' => null,
                        'is_locked' => false,
                        'icon' => 'Wallet',
                        'color' => '#10B981',
                        'share_token' => null,
                        'created_at' => $t1,
                        'updated_at' => $t1,
                        'deleted_at' => null,
                    ],
                ],
                [
                    'seq' => 3,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'id' => $txId,
                        'transaction_type' => 'EXPENSE',
                        'inflow_type' => null,
                        'amount_cents' => 7550,
                        'account_id' => $accountId,
                        'bucket_id' => $bucketId,
                        'is_shared_pot' => false,
                        'note' => 'Lunch',
                        'occurred_at' => $t1,
                        'created_at' => $t1,
                        'updated_at' => $t1,
                        'deleted_at' => null,
                    ],
                ],
            ],
        ]);

        $push
            ->assertOk()
            ->assertJsonPath('accepted_seqs', [1, 2, 3])
            ->assertJsonCount(0, 'rejected');

        // Bob cannot overwrite Alice's account UUID
        $this->app['auth']->forgetGuards();
        $bobAttack = $this->withToken($bobToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 10,
                    'entity_type' => 'accounts',
                    'entity_id' => $accountId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'Hacked',
                        'account_type' => 'CASH',
                        'current_balance_cents' => 0,
                        'updated_at' => '2026-12-28T05:00:00.000Z',
                    ],
                ],
            ],
        ]);
        $bobAttack->assertOk()->assertJsonCount(1, 'rejected');

        // Full pull for Alice returns exact centavos; Bob gets empty arrays
        $this->app['auth']->forgetGuards();
        $this->withToken($aliceToken)
            ->getJson('/api/v1/sync/pull')
            ->assertOk()
            ->assertJsonPath('accounts.0.current_balance_cents', 150000)
            ->assertJsonPath('transactions.0.amount_cents', 7550);

        $this->app['auth']->forgetGuards();
        $this->withToken($bobToken)
            ->getJson('/api/v1/sync/pull')
            ->assertOk()
            ->assertJsonCount(0, 'accounts')
            ->assertJsonCount(0, 'transactions');

        // Soft delete transaction and pull delta since $t1
        $this->app['auth']->forgetGuards();
        $t2 = '2026-12-28T02:00:00.000Z';
        $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 4,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'DELETE',
                    'payload' => [
                        'id' => $txId,
                        'updated_at' => $t2,
                        'deleted_at' => $t2,
                    ],
                ],
            ],
        ])->assertOk()->assertJsonPath('accepted_seqs', [4]);

        $delta = $this->withToken($aliceToken)
            ->getJson('/api/v1/sync/pull?since='.urlencode($t1))
            ->assertOk();

        $delta->assertJsonCount(1, 'transactions');
        $this->assertNotNull($delta->json('transactions.0.deleted_at'));
    }

    public function test_receipt_upload_and_public_shared_pot_transparency_link(): void
    {
        Storage::fake('public');

        $user = User::factory()->create(['display_name' => 'Alex Reyes']);
        $token = $user->createToken('test')->plainTextToken;

        // Upload receipt image
        $upload = $this->withToken($token)->postJson('/api/v1/receipts', [
            'receipt' => UploadedFile::fake()->image('receipt.jpg', 400, 400),
        ]);

        $upload
            ->assertCreated()
            ->assertJsonStructure(['id', 'path', 'receipt_remote_url']);

        Storage::disk('public')->assertExists((string) $upload->json('path'));

        // Create a SHARED_POT bucket + a personal bucket, plus a contributor and shared transaction
        $potId = (string) Str::uuid();
        $personalId = (string) Str::uuid();
        $contribId = (string) Str::uuid();
        $txId = (string) Str::uuid();
        $now = '2026-12-28T03:00:00.000Z';

        $this->withToken($token)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'buckets',
                    'entity_id' => $potId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'Thesis Printing Pot',
                        'bucket_type' => 'SHARED_POT',
                        'current_balance_cents' => 80000,
                        'target_amount_cents' => 100000,
                        'is_locked' => true,
                        'icon' => 'Users',
                        'color' => '#10B981',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
                [
                    'seq' => 2,
                    'entity_type' => 'buckets',
                    'entity_id' => $personalId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'My Personal Secret Wallet',
                        'bucket_type' => 'PERSONAL_SPENDING',
                        'current_balance_cents' => 999900,
                        'is_locked' => false,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
                [
                    'seq' => 3,
                    'entity_type' => 'shared_pot_contributors',
                    'entity_id' => $contribId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'bucket_id' => $potId,
                        'member_name' => 'Jamie Cruz',
                        'expected_cents' => 50000,
                        'paid_cents' => 50000,
                        'status' => 'PAID',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
                [
                    'seq' => 4,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'transaction_type' => 'INCOME',
                        'inflow_type' => 'SHARED_COLLECTION',
                        'amount_cents' => 50000,
                        'bucket_id' => $potId,
                        'is_shared_pot' => true,
                        'note' => 'Jamie share',
                        'receipt_remote_url' => (string) $upload->json('receipt_remote_url'),
                        'occurred_at' => $now,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
            ],
        ])->assertOk();

        // Cannot generate share link for a personal bucket
        $this->withToken($token)
            ->postJson("/api/v1/shared-pots/{$personalId}/share-link")
            ->assertNotFound();

        // Generate share link for SHARED_POT
        $link = $this->withToken($token)
            ->postJson("/api/v1/shared-pots/{$potId}/share-link")
            ->assertOk()
            ->assertJsonStructure(['bucket_id', 'share_token', 'share_path']);

        $shareToken = (string) $link->json('share_token');
        $this->assertSame($shareToken, Bucket::query()->find($potId)?->share_token);

        // Public unauthenticated view works and exposes ONLY shared pot data
        $public = $this->getJson("/api/v1/public/shared-pots/{$shareToken}")
            ->assertOk()
            ->assertJsonPath('pot.name', 'Thesis Printing Pot')
            ->assertJsonPath('custodian_name', 'Alex Reyes')
            ->assertJsonPath('totals.collected_cents', 50000)
            ->assertJsonPath('contributors.0.member_name', 'Jamie Cruz')
            ->assertJsonPath('transactions.0.receipt_remote_url', (string) $upload->json('receipt_remote_url'));

        $this->assertStringNotContainsString('My Personal Secret Wallet', $public->getContent());
        $this->assertStringContainsString('max-age=30', (string) $public->headers->get('Cache-Control'));
    }

    public function test_paginated_transactions_and_sync_pull_pagination(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;

        $mutations = [];
        for ($i = 1; $i <= 5; $i++) {
            $ts = sprintf('2026-12-28T0%d:00:00.000Z', $i);
            $mutations[] = [
                'seq' => $i,
                'entity_type' => 'transactions',
                'entity_id' => (string) Str::uuid(),
                'operation' => 'UPSERT',
                'payload' => [
                    'transaction_type' => $i % 2 === 0 ? 'INCOME' : 'EXPENSE',
                    'amount_cents' => $i * 1000,
                    'is_shared_pot' => false,
                    'note' => $i === 3 ? 'Special Coffee Run' : "Entry {$i}",
                    'occurred_at' => $ts,
                    'created_at' => $ts,
                    'updated_at' => $ts,
                ],
            ];
        }

        $this->withToken($token)->postJson('/api/v1/sync/push', [
            'mutations' => $mutations,
        ])->assertOk();

        // Paginated transactions page 1 & page 2
        $page1 = $this->withToken($token)
            ->getJson('/api/v1/transactions?per_page=2&page=1')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5)
            ->assertJsonPath('meta.has_more', true);

        $this->assertSame('Entry 5', $page1->json('data.0.note'));

        $this->withToken($token)
            ->getJson('/api/v1/transactions?per_page=2&page=3')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.has_more', false);

        // Case-insensitive search + type filtering
        $this->withToken($token)
            ->getJson('/api/v1/transactions?search=coffee&type=PERSONAL')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.note', 'Special Coffee Run');

        $this->withToken($token)
            ->getJson('/api/v1/transactions?type=INCOME')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        // Sync pull pagination metadata
        $this->withToken($token)
            ->getJson('/api/v1/sync/pull?limit=50&page=1')
            ->assertOk()
            ->assertJsonPath('pagination.page', 1)
            ->assertJsonPath('pagination.limit', 50)
            ->assertJsonPath('pagination.has_more', false)
            ->assertJsonCount(5, 'transactions');
    }

    public function test_sync_reset_soft_deletes_only_current_users_financial_data_and_resets_onboarding(): void
    {
        $alice = User::factory()->create(['onboarding_completed' => true]);
        $bob = User::factory()->create(['onboarding_completed' => true]);

        $aliceToken = $alice->createToken('alice')->plainTextToken;
        $bobToken = $bob->createToken('bob')->plainTextToken;
        $now = now()->utc()->toISOString();

        $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'accounts',
                    'entity_id' => (string) Str::uuid(),
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'Alice Cash',
                        'account_type' => 'CASH',
                        'current_balance_cents' => 50000,
                        'is_default' => true,
                        'sort_order' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
            ],
        ])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($bobToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'accounts',
                    'entity_id' => (string) Str::uuid(),
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'Bob Cash',
                        'account_type' => 'CASH',
                        'current_balance_cents' => 90000,
                        'is_default' => true,
                        'sort_order' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ],
                ],
            ],
        ])->assertOk();

        // Alice resets her budget data
        $this->app['auth']->forgetGuards();
        $this->withToken($aliceToken)
            ->postJson('/api/v1/sync/reset')
            ->assertOk()
            ->assertJsonPath('user.onboarding_completed', false);

        // Alice's full sync pull now returns 0 active accounts
        $this->withToken($aliceToken)
            ->getJson('/api/v1/sync/pull')
            ->assertOk()
            ->assertJsonPath('user_profile.onboarding_completed', false)
            ->assertJsonCount(0, 'accounts');

        // Bob's data is completely untouched
        $this->app['auth']->forgetGuards();
        $this->withToken($bobToken)
            ->getJson('/api/v1/sync/pull')
            ->assertOk()
            ->assertJsonPath('user_profile.onboarding_completed', true)
            ->assertJsonCount(1, 'accounts');
    }
}
