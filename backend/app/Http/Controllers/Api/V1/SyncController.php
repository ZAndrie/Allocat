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
use App\Models\SecurityEvent;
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
use Illuminate\Support\Str;

class SyncController extends Controller
{
    private const ALLOWED_CURRENCIES = ['PHP', 'USD', 'EUR', 'GBP', 'JPY', 'SGD', 'AUD'];
    private const ALLOWED_PRESETS = ['GENERAL', 'PROFESSIONAL', 'FREELANCER', 'STUDENT', 'MINIMAL'];
    private const ALLOWED_CYCLES = ['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'IRREGULAR'];
    private const ALLOWED_ROLLOVER_MODES = ['SPREAD_REMAINING', 'CARRY_TOMORROW'];
    private const ALLOWED_COLOR_THEMES = [
        'charcoal-emerald',
        'navy-sage',
        'forest-ivory',
        'espresso-linen',
        'burgundy-cream',
        'slate-cobalt',
        'plum-sand',
        'olive-parchment',
        'terracotta-oat',
        'graphite-teal',
        'midnight-dark',
        'obsidian-gold',
        'ocean-night',
        'evergreen-dark',
    ];
    /**
     * Map of sync entity_type => [Eloquent class, allowed payload columns].
     *
     * @var array<string, array{model: class-string<Model>, columns: list<string>}>
     */
    private const ENTITY_MAP = [
        'accounts' => [
            'model' => Account::class,
            'columns' => ['name', 'account_type', 'current_balance_cents', 'is_default', 'sort_order', 'archived_at'],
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
                'archived_at',
            ],
        ],
        'categories' => [
            'model' => Category::class,
            'columns' => ['domain', 'name', 'financial_nature', 'icon', 'color', 'is_system', 'sort_order', 'archived_at'],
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
                'archived_at',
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
                'archived_at',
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
                'archived_at',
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
            } elseif ($request->boolean('include_trashed', false)) {
                $query->withTrashed();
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

    /**
     * Soft-delete all synced financial records for the authenticated user and reset
     * onboarding state so "Reset My Budget Data" clears both local IndexedDB and Neon
     * cleanly (preserving login credentials, Google link, and display preferences).
     */
    public function reset(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $now = CarbonImmutable::now('UTC');

        DB::transaction(function () use ($user, $now): void {
            foreach (self::ENTITY_MAP as $config) {
                /** @var class-string<Model> $modelClass */
                $modelClass = $config['model'];
                $modelClass::query()
                    ->where('user_id', $user->id)
                    ->whereNull('deleted_at')
                    ->update([
                        'deleted_at' => $now,
                        'updated_at' => $now,
                    ]);
            }

            $user->forceFill([
                'onboarding_completed' => false,
                'default_sweep_bucket_id' => null,
                'cycle_base_daily_cents' => null,
                'yesterday_rollover_cents' => 0,
                'last_rollover_date' => null,
            ])->save();
        });

        SecurityEvent::record($request, $user, 'budget_reset', 'Reset budget data');

        return response()->json([
            'message' => 'Budget data reset cleanly.',
            'server_time' => $now->toISOString(),
            'user' => (new UserResource($user->refresh()))->resolve($request),
        ]);
    }

    /**
     * Permanently delete (hard-delete) records that are ALREADY in Trash (`deleted_at IS NOT NULL`)
     * for the authenticated user. Active or archived records cannot be hard-deleted directly.
     */
    public function hardDelete(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'empty_trash' => ['sometimes', 'boolean'],
            'items' => ['sometimes', 'array', 'max:200'],
            'items.*.entity_type' => ['required_with:items', 'string'],
            'items.*.entity_id' => ['required_with:items', 'uuid'],
        ]);

        $emptyTrash = (bool) ($validated['empty_trash'] ?? false);
        $items = (array) ($validated['items'] ?? []);

        if (! $emptyTrash && $items === []) {
            return response()->json([
                'message' => 'Provide either empty_trash=true or a non-empty list of trashed items.',
            ], 422);
        }

        $deletedCount = 0;
        $skipped = [];

        DB::transaction(function () use ($user, $emptyTrash, $items, &$deletedCount, &$skipped): void {
            if ($emptyTrash) {
                foreach (self::ENTITY_MAP as $config) {
                    /** @var class-string<Model> $modelClass */
                    $modelClass = $config['model'];
                    $deletedCount += $modelClass::onlyTrashed()
                        ->where('user_id', $user->id)
                        ->forceDelete();
                }

                return;
            }

            foreach ($items as $item) {
                $entityType = (string) $item['entity_type'];
                $entityId = (string) $item['entity_id'];
                $config = self::ENTITY_MAP[$entityType] ?? null;

                if ($config === null) {
                    $skipped[] = ['entity_id' => $entityId, 'reason' => 'Unsupported entity type.'];
                    continue;
                }

                /** @var class-string<Model> $modelClass */
                $modelClass = $config['model'];
                $row = $modelClass::onlyTrashed()
                    ->where('id', $entityId)
                    ->where('user_id', $user->id)
                    ->first();

                if ($row === null) {
                    $skipped[] = ['entity_id' => $entityId, 'reason' => 'Item not found in Trash.'];
                    continue;
                }

                $row->forceDelete();
                $deletedCount++;
            }
        });

        if ($deletedCount > 0) {
            SecurityEvent::record(
                $request,
                $user,
                'trash_purged',
                $emptyTrash
                    ? "Emptied Trash permanently ({$deletedCount} item".($deletedCount === 1 ? '' : 's').')'
                    : "Permanently deleted {$deletedCount} item".($deletedCount === 1 ? '' : 's').' from Trash',
                ['deleted_count' => $deletedCount]
            );
        }

        return response()->json([
            'message' => $emptyTrash
                ? 'Trash emptied permanently.'
                : ($deletedCount > 0 ? 'Deleted permanently.' : 'No trashed items were deleted.'),
            'deleted_count' => $deletedCount,
            'skipped' => $skipped,
            'server_time' => CarbonImmutable::now('UTC')->toISOString(),
        ]);
    }

    private function applyProfileMutation(User $user, array $payload): void
    {
        $incomingUpdatedAt = $this->parseTimestamp($payload['updated_at'] ?? null);
        if ($incomingUpdatedAt !== null && $user->updated_at !== null && $incomingUpdatedAt->lt($user->updated_at)) {
            return;
        }

        $raw = Arr::only($payload, self::PROFILE_COLUMNS);
        if ($raw === []) {
            return;
        }

        $fields = $this->sanitizeProfileFields($raw);
        if ($fields === []) {
            return;
        }

        $user->fill($fields);
        $user->save();
    }

    /**
     * Validate and sanitize client-pushed user_profile attributes so malformed
     * offline payloads can never corrupt preferences or cause DB type errors.
     *
     * @param  array<string, mixed>  $raw
     * @return array<string, mixed>
     */
    private function sanitizeProfileFields(array $raw): array
    {
        $clean = [];

        if (array_key_exists('display_name', $raw) && is_string($raw['display_name'])) {
            $name = substr(trim($raw['display_name']), 0, 140);
            if ($name !== '') {
                $clean['display_name'] = $name;
            }
        }
        if (array_key_exists('currency_code', $raw) && is_string($raw['currency_code']) && in_array($raw['currency_code'], self::ALLOWED_CURRENCIES, true)) {
            $clean['currency_code'] = $raw['currency_code'];
        }
        if (array_key_exists('tracker_preset', $raw) && is_string($raw['tracker_preset']) && in_array($raw['tracker_preset'], self::ALLOWED_PRESETS, true)) {
            $clean['tracker_preset'] = $raw['tracker_preset'];
        }
        if (array_key_exists('color_theme', $raw) && is_string($raw['color_theme']) && in_array($raw['color_theme'], self::ALLOWED_COLOR_THEMES, true)) {
            $clean['color_theme'] = $raw['color_theme'];
        }
        if (array_key_exists('savings_target_percent', $raw) && is_numeric($raw['savings_target_percent'])) {
            $clean['savings_target_percent'] = max(0, min(90, (int) $raw['savings_target_percent']));
        }
        if (array_key_exists('enabled_modules', $raw) && ($raw['enabled_modules'] === null || is_array($raw['enabled_modules']))) {
            $clean['enabled_modules'] = $raw['enabled_modules'];
        }
        if (array_key_exists('allowance_cycle', $raw) && is_string($raw['allowance_cycle']) && in_array($raw['allowance_cycle'], self::ALLOWED_CYCLES, true)) {
            $clean['allowance_cycle'] = $raw['allowance_cycle'];
        }
        if (array_key_exists('next_allowance_date', $raw)) {
            $clean['next_allowance_date'] = $this->sanitizeDateKey($raw['next_allowance_date']);
        }
        if (array_key_exists('rollover_mode', $raw) && is_string($raw['rollover_mode']) && in_array($raw['rollover_mode'], self::ALLOWED_ROLLOVER_MODES, true)) {
            $clean['rollover_mode'] = $raw['rollover_mode'];
        }
        if (array_key_exists('essential_daily_floor_cents', $raw) && is_numeric($raw['essential_daily_floor_cents'])) {
            $clean['essential_daily_floor_cents'] = max(0, (int) $raw['essential_daily_floor_cents']);
        }
        if (array_key_exists('sweep_prompt_hour', $raw) && is_numeric($raw['sweep_prompt_hour'])) {
            $clean['sweep_prompt_hour'] = max(0, min(23, (int) $raw['sweep_prompt_hour']));
        }
        if (array_key_exists('default_sweep_bucket_id', $raw)) {
            $val = $raw['default_sweep_bucket_id'];
            $clean['default_sweep_bucket_id'] = (is_string($val) && Str::isUuid($val)) ? $val : null;
        }
        if (array_key_exists('simple_wallet_mode', $raw)) {
            $clean['simple_wallet_mode'] = (bool) $raw['simple_wallet_mode'];
        }
        if (array_key_exists('cycle_base_daily_cents', $raw)) {
            $val = $raw['cycle_base_daily_cents'];
            $clean['cycle_base_daily_cents'] = ($val === null || ! is_numeric($val)) ? null : max(0, (int) $val);
        }
        if (array_key_exists('yesterday_rollover_cents', $raw) && is_numeric($raw['yesterday_rollover_cents'])) {
            $clean['yesterday_rollover_cents'] = (int) $raw['yesterday_rollover_cents'];
        }
        if (array_key_exists('last_rollover_date', $raw)) {
            $clean['last_rollover_date'] = $this->sanitizeDateKey($raw['last_rollover_date']);
        }
        if (array_key_exists('onboarding_completed', $raw)) {
            $clean['onboarding_completed'] = (bool) $raw['onboarding_completed'];
        }

        return $clean;
    }

    private function sanitizeDateKey(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }
        $trimmed = trim($value);

        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $trimmed) === 1 ? $trimmed : null;
    }

    private function sanitizeHttpUrl(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }
        $trimmed = trim($value);
        if ($trimmed === '' || strlen($trimmed) > 500) {
            return null;
        }

        if (filter_var($trimmed, FILTER_VALIDATE_URL) === false) {
            return null;
        }

        $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));
        if ($scheme !== 'https' && $scheme !== 'http') {
            return null;
        }

        $host = strtolower((string) parse_url($trimmed, PHP_URL_HOST));
        if ($host === '') {
            return null;
        }

        // Block internal/private/cloud-metadata hosts (SSRF protection) outside local/testing
        if (! app()->environment(['local', 'testing'])) {
            if (in_array($host, ['localhost', '0.0.0.0', '::1', '[::1]'], true) || str_ends_with($host, '.internal') || str_ends_with($host, '.local')) {
                return null;
            }
            if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
                $isPublicIp = filter_var(
                    $host,
                    FILTER_VALIDATE_IP,
                    FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
                );
                if ($isPublicIp === false) {
                    return null;
                }
            }
        }

        return $trimmed;
    }

    /**
     * Clamp centavo amounts and trim/cap text fields so oversized or extreme values cannot corrupt storage.
     *
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    private function sanitizeEntityAttributes(array $attributes): array
    {
        $maxCents = 100_000_000_000; // 1 billion currency units in centavos
        $nonNegativeFields = [
            'amount_cents',
            'principal_cents',
            'remaining_cents',
            'expected_cents',
            'paid_cents',
            'target_amount_cents',
            'ceiling_cents',
            'spent_cents',
            'swept_cents',
            'total_swept_cents',
        ];
        $signedBalanceFields = ['current_balance_cents', 'rollover_out_cents'];
        $shortStringCaps = [
            'name' => 120,
            'title' => 120,
            'label' => 120,
            'rule_name' => 120,
            'counterparty_name' => 120,
            'member_name' => 120,
            'icon' => 40,
            'color' => 40,
            'note' => 500,
        ];

        foreach ($nonNegativeFields as $field) {
            if (array_key_exists($field, $attributes) && $attributes[$field] !== null) {
                $attributes[$field] = max(0, min($maxCents, (int) $attributes[$field]));
            }
        }

        foreach ($signedBalanceFields as $field) {
            if (array_key_exists($field, $attributes) && $attributes[$field] !== null) {
                $attributes[$field] = max(-$maxCents, min($maxCents, (int) $attributes[$field]));
            }
        }

        foreach ($shortStringCaps as $field => $maxLen) {
            if (array_key_exists($field, $attributes) && is_string($attributes[$field])) {
                $attributes[$field] = mb_substr($attributes[$field], 0, $maxLen);
            }
        }

        // Sanitize optional UUID reference columns so malformed strings never trigger PostgreSQL 500s
        $nullableUuidFields = [
            'transfer_group_id',
            'account_id',
            'destination_account_id',
            'bucket_id',
            'destination_bucket_id',
            'category_id',
            'debt_id',
            'linked_bucket_id',
            'linked_debt_id',
            'default_account_id',
            'default_bucket_id',
            'paid_transaction_id',
        ];

        foreach ($nullableUuidFields as $uuidField) {
            if (array_key_exists($uuidField, $attributes) && $attributes[$uuidField] !== null) {
                $val = is_string($attributes[$uuidField]) ? trim($attributes[$uuidField]) : '';
                $attributes[$uuidField] = ($val !== '' && Str::isUuid($val)) ? $val : null;
            }
        }

        return $attributes;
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

        $serverNow = CarbonImmutable::now('UTC');
        $incomingUpdatedAt = $this->parseTimestamp($payload['updated_at'] ?? null) ?? $serverNow;

        // Last-Write-Wins guard: skip stale offline mutations older than current server row
        if (
            $existing !== null &&
            $existing->getAttribute('updated_at') !== null &&
            $incomingUpdatedAt->lt(CarbonImmutable::parse($existing->getAttribute('updated_at'))->utc())
        ) {
            return true;
        }

        $attributes = $this->sanitizeEntityAttributes(Arr::only($payload, $allowedColumns));

        // Reject mutations missing required non-nullable UUID references cleanly instead of DB 500
        $requiredUuidColumns = match ($modelClass) {
            SplitRule::class => ['destination_bucket_id'],
            QuickLogPreset::class => ['category_id', 'default_bucket_id'],
            SharedPotContributor::class => ['bucket_id'],
            default => [],
        };
        foreach ($requiredUuidColumns as $reqUuidCol) {
            $effectiveVal = $attributes[$reqUuidCol] ?? $existing?->getAttribute($reqUuidCol);
            if (! is_string($effectiveVal) || ! Str::isUuid($effectiveVal)) {
                return false;
            }
        }

        // Enforce cross-user ownership on shared_pot_contributors.bucket_id
        if ($modelClass === SharedPotContributor::class) {
            $bucketId = $attributes['bucket_id'] ?? $existing?->getAttribute('bucket_id');
            if (! is_string($bucketId) || ! Str::isUuid($bucketId)) {
                return false;
            }
            $ownsBucket = Bucket::withTrashed()
                ->where('id', $bucketId)
                ->where('user_id', $user->id)
                ->exists();
            if (! $ownsBucket) {
                return false;
            }
        }

        if (array_key_exists('archived_at', $attributes)) {
            $attributes['archived_at'] = $this->parseTimestamp($attributes['archived_at']);
        }

        if ($modelClass === Transaction::class) {
            if (isset($attributes['occurred_at'])) {
                $attributes['occurred_at'] = $this->parseTimestamp($attributes['occurred_at']) ?? $serverNow;
            }
            if (array_key_exists('receipt_remote_url', $attributes)) {
                $attributes['receipt_remote_url'] = $this->sanitizeHttpUrl($attributes['receipt_remote_url']);
            }
        }

        $deletedAt = $operation === 'DELETE'
            ? ($this->parseTimestamp($payload['deleted_at'] ?? null) ?? $serverNow)
            : $this->parseTimestamp($payload['deleted_at'] ?? null);

        $createdAt = $this->parseTimestamp($payload['created_at'] ?? null) ?? $serverNow;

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

        foreach (['occurred_at', 'archived_at', 'created_at', 'updated_at', 'deleted_at'] as $tsKey) {
            if (array_key_exists($tsKey, $arr) && $arr[$tsKey] !== null) {
                $arr[$tsKey] = CarbonImmutable::parse($arr[$tsKey])->utc()->toISOString();
            }
        }

        return $arr;
    }
}
