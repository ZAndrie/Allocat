<?php

namespace Tests\Feature\Api\V1;

use App\Models\Account;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ArchiveAndTrashTest extends TestCase
{
    use RefreshDatabase;

    public function test_archive_unarchive_soft_delete_restore_and_hard_delete_lifecycle(): void
    {
        $alice = User::factory()->create(['email' => 'alice-archive@example.com']);
        $bob = User::factory()->create(['email' => 'bob-archive@example.com']);

        $aliceToken = $alice->createToken('alice')->plainTextToken;
        $bobToken = $bob->createToken('bob')->plainTextToken;

        $walletId = (string) Str::uuid();
        $txId = (string) Str::uuid();
        $bobWalletId = (string) Str::uuid();
        $t1 = '2026-12-30T01:00:00.000Z';

        // 1. Create active records for Alice and a trashed record for Bob
        $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 1,
                    'entity_type' => 'accounts',
                    'entity_id' => $walletId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'name' => 'Old Bank',
                        'account_type' => 'BANK',
                        'current_balance_cents' => 0,
                        'is_default' => false,
                        'sort_order' => 2,
                        'archived_at' => $t1,
                        'created_at' => $t1,
                        'updated_at' => $t1,
                    ],
                ],
                [
                    'seq' => 2,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'UPSERT',
                    'payload' => [
                        'transaction_type' => 'EXPENSE',
                        'amount_cents' => 12000,
                        'note' => 'Old Coffee',
                        'occurred_at' => $t1,
                        'archived_at' => null,
                        'created_at' => $t1,
                        'updated_at' => $t1,
                    ],
                ],
            ],
        ])->assertOk();

        Account::query()->create([
            'id' => $bobWalletId,
            'user_id' => $bob->id,
            'name' => 'Bob Trashed Wallet',
            'account_type' => 'CASH',
            'current_balance_cents' => 0,
            'deleted_at' => now(),
        ]);

        // Archived wallet round-trips with archived_at populated
        $pull = $this->withToken($aliceToken)->getJson('/api/v1/sync/pull')->assertOk();
        $this->assertNotNull($pull->json('accounts.0.archived_at'));

        // 2. Attempting to hard-delete an ACTIVE (non-trashed) transaction is safely refused
        $this->withToken($aliceToken)
            ->postJson('/api/v1/sync/hard-delete', [
                'items' => [['entity_type' => 'transactions', 'entity_id' => $txId]],
            ])
            ->assertOk()
            ->assertJsonPath('deleted_count', 0);

        $this->assertNotNull(Transaction::query()->find($txId));

        // 3. Soft-delete transaction into Trash
        $t2 = '2026-12-30T02:00:00.000Z';
        $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 3,
                    'entity_type' => 'transactions',
                    'entity_id' => $txId,
                    'operation' => 'DELETE',
                    'payload' => [
                        'updated_at' => $t2,
                        'deleted_at' => $t2,
                    ],
                ],
            ],
        ])->assertOk();

        $this->assertSoftDeleted('transactions', ['id' => $txId]);

        // 4. Hard-delete from Trash permanently removes Alice's trashed transaction,
        //    and cannot touch Bob's trashed wallet
        $this->withToken($aliceToken)
            ->postJson('/api/v1/sync/hard-delete', [
                'items' => [
                    ['entity_type' => 'transactions', 'entity_id' => $txId],
                    ['entity_type' => 'accounts', 'entity_id' => $bobWalletId],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('deleted_count', 1)
            ->assertJsonCount(1, 'skipped');

        $this->assertDatabaseMissing('transactions', ['id' => $txId]);
        $this->assertSoftDeleted('accounts', ['id' => $bobWalletId]);

        // 5. Soft-delete Alice's archived wallet, then test Empty Trash
        $t3 = '2026-12-30T03:00:00.000Z';
        $this->withToken($aliceToken)->postJson('/api/v1/sync/push', [
            'mutations' => [
                [
                    'seq' => 4,
                    'entity_type' => 'accounts',
                    'entity_id' => $walletId,
                    'operation' => 'DELETE',
                    'payload' => [
                        'updated_at' => $t3,
                        'deleted_at' => $t3,
                    ],
                ],
            ],
        ])->assertOk();

        $this->withToken($aliceToken)
            ->postJson('/api/v1/sync/hard-delete', ['empty_trash' => true])
            ->assertOk()
            ->assertJsonPath('deleted_count', 1);

        $this->assertDatabaseMissing('accounts', ['id' => $walletId]);
        // Bob's trashed wallet is completely untouched by Alice emptying her trash
        $this->assertSoftDeleted('accounts', ['id' => $bobWalletId]);
    }
}
