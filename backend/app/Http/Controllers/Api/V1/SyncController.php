<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Sync\SyncPushRequest;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\Account;
use App\Models\Bucket;
use App\Models\Category;
use App\Models\DailySnapshot;
use App\Models\Debt;
use App\Models\FixedObligation;
use App\Models\QuickLogPreset;
use App\Models\SharedPotContributor;
use App\Models\SplitRule;
use App\Models\Streak;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class SyncController extends Controller
{
    /**
     * Map of sync entity_type => [Eloquent class, allowed payload columns].
     *
     * @var array<string, array{model: class-string<Model>, columns: list<string>}>
     */
    private const ENTITY_MAP = [
        'accounts' => [
            'model' => Account::class,
            'columns' => ['name', 'account_type', 'current_balance_cents', 'is_default', 'sort_order'],
        ],
        'buckets' => [
            'model' => Bucket::class,
            'columns' => [
                'name',
                'bucket_type',
                'current_balance_cents',
                'target_amount_cents',
                'target_date',
                'is_locked',
                'icon',
                'color',
                'share_token',
            ],
        ],
        'categories' => [
            'model' => Category::class,
            'columns' => ['domain', 'name', 'financial_nature', 'icon', 'color', 'is_system', 'sort_order'],
        ],
        'debts' => [
            'model' => Debt::class,
            'columns' => [
                'direction',
                'counterparty_name',
                'principal_cents',
                'remaining_cents',
                'target_due_date',
                'linked_bucket_id',
                'note',
                'status',
            ],
        ],
        'transactions' => [
            'model' => Transaction::class,
            'columns' => [
                'transfer_group_id',
                'transaction_type',
                'inflow_type',
                'amount_cents',
                'account_id',
                'destination_account_id',
                'bucket_id',
                'destination_bucket_id',
                'category_id',
                'debt_id',
                'is_shared_pot',
                'note',
                'receipt_local_id',
                'receipt_remote_url',
                'occurred_at',
            ],
        ],
        'split_rules' => [
            'model' => SplitRule::class,
            'columns' => [
                'rule_name',
                'trigger_type',
                'split_type',
                'allocation_value',
                'destination_bucket_id',
                'linked_debt_id',
                'priority_order',
                'is_active',
            ],
        ],
        'quick_log_presets' => [
            'model' => QuickLogPreset::class,
            'columns' => [
                'label',
                'amount_cents',
                'category_id',
                'default_account_id',
                'default_bucket_id',
                'icon',
                'sort_order',
            ],
        ],
        'fixed_obligations' => [
            'model' => FixedObligation::class,
            'columns' => [
                'title',
                'amount_cents',
                'due_date',
                'recurrence',
                'category_id',
                'is_paid',
                'paid_transaction_id',
            ],
        ],
        'streaks' => [
            'model' => Streak::class,
            'columns' => [
                'streak_type',
                'current_streak',
                'highest_streak',
                'total_swept_cents',
                'last_evaluation_date',
            ],
        ],
        'daily_snapshots' => [
            'model' => DailySnapshot::class,
            'columns' => [
                'snapshot_date',
                'ceiling_cents',
                'spent_cents',
                'swept_cents',
                'rollover_out_cents',
                'was_under_budget',
            ],
        ],
        'shared_pot_contributors' => [
            'model' => SharedPotContributor::class,
            'columns' => ['bucket_id', 'member_name', 'expected_cents', 'paid_cents', 'status'],
        ],
    ];

    private const PROFILE_COLUMNS = [
        'display_name',
        'currency_code',
        'tracker_preset',
        'color_theme',
        'savings_target_percent',
        'enabled_modules',
        'allowance_cycle',
        'next_allowance_date',
        'rollover_mode',
        'essential_daily_floor_cents',
        'sweep_prompt_hour',
        'default_sweep_bucket_id',
        'simple_wallet_mode',
        'cycle_base_daily_cents',
        'yesterday_rollover_cents',
        'last_rollover_date',
        'onboarding_completed',
    ];

    public function push(SyncPushRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $mutations = $request->validated('mutations');

        $acceptedSeqs = [];
        $acceptedIds = [];
        $rejected = [];

        DB::transaction(function () use ($user, $mutations, &$acceptedSeqs, &$acceptedIds, &$rejected): void {
            foreach ($mutations as $mutation) {
                $entityType = (string) $mutation['entity_type'];
                $entityId = (string) $mutation['entity_id'];
                $operation = (string) $mutation['operation'];
                $payload = (array) $mutation['payload'];
                $seq = isset($mutation['seq']) ? (int) $mutation['seq'] : null;

                if ($entityType === 'user_profile') {
                    $this->applyProfileMutation($user, $payload);
                    if ($seq !== null) {
                        $acceptedSeqs[] = $seq;
                    }
                    $acceptedIds[] = $entityId;
                    continue;
                }

                $config = self::ENTITY_MAP[$entityType] ?? null;
                if ($config === null) {
                    $rejected[] = ['seq' => $seq, 'entity_id' => $entityId, 'reason' => 'Unsupported entity type.'];
                    continue;
                }

                $applied = $this->applyEntityMutation(
                    $user,
                    $config['model'],
                    $config['columns'],
                    $entityId,
                    $operation,
                    $payload
                );

                if ($applied) {
                    if ($seq !== null) {
                        $acceptedSeqs[] = $seq;
                    }
                    $acceptedIds[] = $entityId;
                } else {
                    $rejected[] = ['seq' => $seq, 'entity_id' => $entityId, 'reason' => 'Ownership mismatch.'];
                }
            }
        });

        return response()->json([
            'accepted_seqs' => $acceptedSeqs,
            'accepted_ids' => $acceptedIds,
            'rejected' => $rejected,
            'server_time' => CarbonImmutable::now('UTC')->toISOString(),
        ]);
    }

    public function pull(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $sinceRaw = $request->query('since');
        $since = null;

        if (is_string($sinceRaw) && trim($sinceRaw) !== '') {
            try {
                $since = CarbonImmutable::parse($sinceRaw)->utc();
            } catch (\Throwable) {
                return response()->json([
                    'message' => 'Invalid since timestamp. Expected ISO-8601 UTC string.',
                ], 422);
            }
        }

        $page = max(1, (int) $request->query('page', 1));
        $limit = max(50, min(1000, (int) $request->query('limit', 500)));
        $offset = ($page - 1) * $limit;
        $hasMore = false;

        $data = [
            'server_time' => CarbonImmutable::now('UTC')->toISOString(),
            'user_profile' => $this->serializeUserProfile($user),
            'user' => (new UserResource($user))->resolve($request),
        ];

        foreach (self::ENTITY_MAP as $key => $config) {
            /** @var class-string<Model> $modelClass */
            $modelClass = $config['model'];
            $query = $modelClass::query()->where('user_id', $user->id);

            if ($since !== null) {
                $query->withTrashed()->where('updated_at', '>', $since);
            }

            $rows = $query
                ->orderBy('updated_at')
                ->orderBy('id')
                ->offset($offset)
                ->limit($limit + 1)
                ->get();

            if ($rows->count() > $limit) {
                $hasMore = true;
                $rows = $rows->slice(0, $limit);
            }

            $data[$key] = $rows->map(fn (Model $row) => $this->serializeModel($row))->values()->all();
        }

        $data['pagination'] = [
            'page' => $page,
            'limit' => $limit,
            'has_more' => $hasMore,
        ];

        return response()->json($data);
    }

    private function applyProfileMutation(User $user, array $payload): void
    {
        $incomingUpdatedAt = $this->parseTimestamp($payload['updated_at'] ?? null);
        if ($incomingUpdatedAt !== null && $user->updated_at !== null && $incomingUpdatedAt->lt($user->updated_at)) {
            return;
        }

        $fields = Arr::only($payload, self::PROFILE_COLUMNS);
        if ($fields === []) {
            return;
        }

        $user->fill($fields);
        $user->save();
    }

    /**
     * @param  class-string<Model>  $modelClass
     * @param  list<string>  $allowedColumns
     */
    private function applyEntityMutation(
        User $user,
        string $modelClass,
        array $allowedColumns,
        string $entityId,
        string $operation,
        array $payload
    ): bool {
        /** @var Model|null $existing */
        $existing = $modelClass::withTrashed()->find($entityId);

        if ($existing !== null && (string) $existing->getAttribute('user_id') !== $user->id) {
            return false;
        }

        $incomingUpdatedAt = $this->parseTimestamp($payload['updated_at'] ?? null) ?? CarbonImmutable::now('UTC');

        // Last-Write-Wins guard: skip stale offline mutations older than current server row
        if (
            $existing !== null &&
            $existing->getAttribute('updated_at') !== null &&
            $incomingUpdatedAt->lt(CarbonImmutable::parse($existing->getAttribute('updated_at'))->utc())
        ) {
            return true;
        }

        $attributes = Arr::only($payload, $allowedColumns);

        if ($modelClass === Transaction::class && isset($attributes['occurred_at'])) {
            $attributes['occurred_at'] = $this->parseTimestamp($attributes['occurred_at']) ?? CarbonImmutable::now('UTC');
        }

        $deletedAt = $operation === 'DELETE'
            ? ($this->parseTimestamp($payload['deleted_at'] ?? null) ?? CarbonImmutable::now('UTC'))
            : $this->parseTimestamp($payload['deleted_at'] ?? null);

        $createdAt = $this->parseTimestamp($payload['created_at'] ?? null) ?? CarbonImmutable::now('UTC');

        if ($existing === null) {
            /** @var Model $model */
            $model = new $modelClass;
            $model->timestamps = false;
            $model->forceFill(array_merge($attributes, [
                'id' => $entityId,
                'user_id' => $user->id,
                'created_at' => $createdAt,
                'updated_at' => $incomingUpdatedAt,
                'deleted_at' => $deletedAt,
            ]));
            $model->save();

            return true;
        }

        $existing->timestamps = false;
        $existing->forceFill(array_merge($attributes, [
            'updated_at' => $incomingUpdatedAt,
            'deleted_at' => $deletedAt,
        ]));
        $existing->save();

        return true;
    }

    private function parseTimestamp(mixed $value): ?CarbonImmutable
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        try {
            return CarbonImmutable::parse($value)->utc();
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeUserProfile(User $user): array
    {
        return [
            'id' => $user->id,
            'display_name' => $user->display_name,
            'currency_code' => $user->currency_code,
            'tracker_preset' => $user->tracker_preset ?? 'GENERAL',
            'color_theme' => $user->color_theme ?? 'charcoal-emerald',
            'savings_target_percent' => (int) ($user->savings_target_percent ?? 20),
            'enabled_modules' => $user->enabled_modules,
            'allowance_cycle' => $user->allowance_cycle,
            'next_allowance_date' => $user->next_allowance_date,
            'rollover_mode' => $user->rollover_mode,
            'essential_daily_floor_cents' => (int) $user->essential_daily_floor_cents,
            'sweep_prompt_hour' => (int) $user->sweep_prompt_hour,
            'default_sweep_bucket_id' => $user->default_sweep_bucket_id,
            'simple_wallet_mode' => (bool) $user->simple_wallet_mode,
            'cycle_base_daily_cents' => $user->cycle_base_daily_cents !== null ? (int) $user->cycle_base_daily_cents : null,
            'yesterday_rollover_cents' => (int) ($user->yesterday_rollover_cents ?? 0),
            'last_rollover_date' => $user->last_rollover_date,
            'onboarding_completed' => (bool) $user->onboarding_completed,
            'created_at' => $user->created_at?->toISOString(),
            'updated_at' => $user->updated_at?->toISOString(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeModel(Model $row): array
    {
        $arr = $row->toArray();

        foreach (['occurred_at', 'created_at', 'updated_at', 'deleted_at'] as $tsKey) {
            if (array_key_exists($tsKey, $arr) && $arr[$tsKey] !== null) {
                $arr[$tsKey] = CarbonImmutable::parse($arr[$tsKey])->utc()->toISOString();
            }
        }

        return $arr;
    }
}
