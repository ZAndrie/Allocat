<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\AdminAction;
use App\Models\Bucket;
use App\Models\SecurityEvent;
use App\Models\SystemError;
use App\Models\SystemSetting;
use App\Models\Transaction;
use App\Models\User;
use App\Services\ReceiptStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class AdminController extends Controller
{
    public function __construct(private readonly ReceiptStorageService $receiptStorage) {}

    public function overview(Request $request): JsonResponse
    {
        $startedAt = microtime(true);
        $dbStatus = 'ok';
        try {
            DB::select('SELECT 1');
        } catch (\Throwable) {
            $dbStatus = 'degraded';
        }
        $dbLatencyMs = (int) round((microtime(true) - $startedAt) * 1000);

        $now = now('UTC');
        $todayStart = $now->copy()->startOfDay();
        $sevenDaysAgo = $now->copy()->subDays(7);
        $dayAgo = $now->copy()->subHours(24);
        $idleMinutes = max(1, (int) config('sanctum.idle_timeout_minutes', 10));
        $activeCutoff = $now->copy()->subMinutes($idleMinutes);

        $activeSessions = PersonalAccessToken::query()
            ->where(function ($q) use ($now): void {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', $now);
            })
            ->where(function ($q) use ($activeCutoff): void {
                $q->where('name', 'like', 'allocat-mobile%')
                    ->orWhere('name', 'like', 'allocat-app%')
                    ->orWhere('last_used_at', '>=', $activeCutoff)
                    ->orWhere(function ($inner) use ($activeCutoff): void {
                        $inner->whereNull('last_used_at')->where('created_at', '>=', $activeCutoff);
                    });
            })
            ->count();

        $activeUsers7d = SecurityEvent::query()
            ->whereNotNull('user_id')
            ->whereIn('event_type', ['login_success', 'google_login', 'account_registered'])
            ->where('created_at', '>=', $sevenDaysAgo)
            ->distinct('user_id')
            ->count('user_id');

        return response()->json([
            'metrics' => [
                'total_users' => User::query()->count(),
                'new_users_today' => User::query()->where('created_at', '>=', $todayStart)->count(),
                'new_users_7d' => User::query()->where('created_at', '>=', $sevenDaysAgo)->count(),
                'active_users_7d' => $activeUsers7d,
                'suspended_users' => User::query()->whereNotNull('suspended_at')->count(),
                'google_linked_users' => User::query()->whereNotNull('google_id')->where('google_id', '!=', '')->count(),
                'active_sessions' => $activeSessions,
                'total_transactions' => Transaction::query()->count(),
                'total_wallets' => Account::query()->count(),
                'total_buckets' => Bucket::query()->count(),
                'failed_logins_24h' => SecurityEvent::query()
                    ->where('event_type', 'login_failed')
                    ->where('created_at', '>=', $dayAgo)
                    ->count(),
                'lockouts_24h' => SecurityEvent::query()
                    ->where('event_type', 'login_locked')
                    ->where('created_at', '>=', $dayAgo)
                    ->count(),
                'unresolved_errors' => SystemError::query()->whereNull('resolved_at')->count(),
                'errors_24h' => SystemError::query()->where('last_seen_at', '>=', $dayAgo)->count(),
            ],
            'health' => [
                'db_status' => $dbStatus,
                'db_driver' => (string) config('database.default'),
                'db_latency_ms' => $dbLatencyMs,
                'app_env' => (string) config('app.env'),
                'server_time' => $now->toISOString(),
                'receipt_storage' => $this->receiptStorage->status(),
                'mail_driver' => (string) config('mail.default', 'log'),
                'mail_configured' => ! in_array((string) config('mail.default', 'log'), ['log', 'array'], true),
                'alert_webhook_configured' => ! empty(config('app.alert_webhook_url')),
            ],
            'system_notice' => SystemSetting::getAnnouncementBanner(),
        ]);
    }

    public function users(Request $request): JsonResponse
    {
        $perPage = max(5, min(100, (int) $request->query('per_page', 25)));
        $status = strtolower(trim((string) $request->query('status', 'all')));
        $provider = strtolower(trim((string) $request->query('provider', 'all')));
        $search = trim((string) $request->query('search', ''));

        $query = User::query()
            ->withCount(['accounts', 'transactions', 'tokens'])
            ->orderByDesc('created_at');

        if ($status === 'suspended') {
            $query->whereNotNull('suspended_at');
        } elseif ($status === 'active') {
            $query->whereNull('suspended_at');
        }

        if (in_array($provider, ['email', 'google', 'both'], true)) {
            $query->where('auth_provider', $provider);
        }

        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $like = "%{$escaped}%";
            $query->where(function ($q) use ($like): void {
                $q->where('email', 'like', $like)
                    ->orWhere('display_name', 'like', $like)
                    ->orWhere('first_name', 'like', $like)
                    ->orWhere('last_name', 'like', $like);
            });
        }

        $page = $query->paginate($perPage);

        // Fetch latest token activity per user on the current page in one query
        $userIds = collect($page->items())->pluck('id')->all();
        $lastActiveByUser = PersonalAccessToken::query()
            ->selectRaw('tokenable_id, MAX(COALESCE(last_used_at, created_at)) as last_active')
            ->whereIn('tokenable_id', $userIds)
            ->groupBy('tokenable_id')
            ->pluck('last_active', 'tokenable_id');

        $items = collect($page->items())->map(fn (User $u) => [
            'id' => $u->id,
            'display_name' => $u->display_name,
            'email' => $u->email,
            'auth_provider' => $u->auth_provider ?? 'email',
            'google_linked' => $u->google_id !== null && $u->google_id !== '',
            'onboarding_completed' => (bool) $u->onboarding_completed,
            'is_admin' => $u->isAdmin(),
            'suspended_at' => $u->suspended_at?->toISOString(),
            'suspended_reason' => $u->suspended_reason,
            'accounts_count' => (int) ($u->accounts_count ?? 0),
            'transactions_count' => (int) ($u->transactions_count ?? 0),
            'active_sessions_count' => (int) ($u->tokens_count ?? 0),
            'last_active_at' => $lastActiveByUser[$u->id] ?? null,
            'created_at' => $u->created_at?->toISOString(),
        ])->values();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function suspendUser(Request $request, string $userId): JsonResponse
    {
        $target = $this->findTargetUser($userId);
        if (! $target) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        /** @var User $admin */
        $admin = $request->user();
        if ($target->id === $admin->id || $target->isAdmin()) {
            return response()->json(['message' => 'Admin accounts cannot be suspended.'], 422);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);
        $reason = trim((string) ($validated['reason'] ?? ''));

        $target->forceFill([
            'suspended_at' => now('UTC'),
            'suspended_reason' => $reason !== '' ? $reason : 'Suspended by administrator',
        ])->save();

        $revoked = $target->tokens()->delete();

        SecurityEvent::record($request, $target, 'account_suspended', 'Account suspended by administrator');
        AdminAction::record(
            $request,
            $admin,
            'user_suspended',
            "Suspended {$target->email} and revoked {$revoked} active session".($revoked === 1 ? '' : 's'),
            $target,
            $target->email,
            $reason !== '' ? $reason : null,
            ['revoked_sessions' => $revoked]
        );

        return response()->json([
            'message' => "Suspended {$target->email}.",
            'revoked_sessions' => $revoked,
        ]);
    }

    public function reactivateUser(Request $request, string $userId): JsonResponse
    {
        $target = $this->findTargetUser($userId);
        if (! $target) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        /** @var User $admin */
        $admin = $request->user();

        $target->forceFill([
            'suspended_at' => null,
            'suspended_reason' => null,
        ])->save();

        SecurityEvent::record($request, $target, 'account_reactivated', 'Account reactivated by administrator');
        AdminAction::record(
            $request,
            $admin,
            'user_reactivated',
            "Reactivated {$target->email}",
            $target,
            $target->email
        );

        return response()->json([
            'message' => "Reactivated {$target->email}.",
        ]);
    }

    public function revokeUserSessions(Request $request, string $userId): JsonResponse
    {
        $target = $this->findTargetUser($userId);
        if (! $target) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        /** @var User $admin */
        $admin = $request->user();
        $currentTokenId = $target->id === $admin->id ? ($admin->currentAccessToken()?->id ?? null) : null;

        $revoked = $target->tokens()
            ->when($currentTokenId !== null, fn ($q) => $q->where('id', '!=', $currentTokenId))
            ->delete();

        SecurityEvent::record(
            $request,
            $target,
            'sessions_revoked_admin',
            "Administrator signed out {$revoked} active session".($revoked === 1 ? '' : 's')
        );
        AdminAction::record(
            $request,
            $admin,
            'sessions_revoked',
            "Force signed out {$revoked} session".($revoked === 1 ? '' : 's')." for {$target->email}",
            $target,
            $target->email,
            null,
            ['revoked_count' => $revoked]
        );

        return response()->json([
            'message' => "Signed out {$revoked} session".($revoked === 1 ? '' : 's')." for {$target->email}.",
            'revoked_count' => $revoked,
        ]);
    }

    public function unlockUserLogin(Request $request, string $userId): JsonResponse
    {
        $target = $this->findTargetUser($userId);
        if (! $target) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        /** @var User $admin */
        $admin = $request->user();
        $normalizedEmail = strtolower((string) $target->email);

        // Clear lockouts for all IPs seen on recent failed/locked events + optional explicit IP
        $recentIps = SecurityEvent::query()
            ->where('user_id', $target->id)
            ->whereIn('event_type', ['login_failed', 'login_locked'])
            ->whereNotNull('ip_address')
            ->distinct('ip_address')
            ->pluck('ip_address')
            ->all();

        $explicitIp = trim((string) $request->input('ip_address', ''));
        if ($explicitIp !== '') {
            $recentIps[] = $explicitIp;
        }
        $recentIps[] = (string) $request->ip();
        $uniqueIps = array_values(array_unique(array_filter($recentIps)));

        foreach ($uniqueIps as $ip) {
            RateLimiter::clear("login_lock:{$normalizedEmail}|{$ip}");
        }

        SecurityEvent::record($request, $target, 'login_unlocked', 'Login lockout cleared by administrator');
        AdminAction::record(
            $request,
            $admin,
            'lockout_unlocked',
            "Unlocked login cooldown for {$target->email}",
            $target,
            $target->email,
            null,
            ['cleared_ips' => count($uniqueIps)]
        );

        return response()->json([
            'message' => "Cleared login lockouts for {$target->email}.",
        ]);
    }

    public function deleteUser(Request $request, string $userId): JsonResponse
    {
        $target = $this->findTargetUser($userId);
        if (! $target) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        /** @var User $admin */
        $admin = $request->user();
        if ($target->id === $admin->id || $target->isAdmin()) {
            return response()->json(['message' => 'Admin accounts cannot be deleted here.'], 422);
        }

        $validated = $request->validate([
            'confirm_email' => ['required', 'string'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        if (strtolower(trim($validated['confirm_email'])) !== strtolower($target->email)) {
            return response()->json([
                'message' => 'Confirmation email does not match the selected account.',
            ], 422);
        }

        $emailCopy = $target->email;
        $reason = trim((string) ($validated['reason'] ?? ''));

        DB::transaction(function () use ($target): void {
            $target->tokens()->delete();
            $target->delete();
        });

        AdminAction::record(
            $request,
            $admin,
            'user_deleted',
            "Permanently deleted account {$emailCopy}",
            null,
            $emailCopy,
            $reason !== '' ? $reason : null
        );

        return response()->json([
            'message' => "Account {$emailCopy} deleted permanently.",
        ]);
    }

    public function securityLogs(Request $request): JsonResponse
    {
        $perPage = max(10, min(100, (int) $request->query('per_page', 30)));
        $eventType = trim((string) $request->query('event_type', ''));
        $search = trim((string) $request->query('search', ''));

        $query = SecurityEvent::query()
            ->leftJoin('users', 'security_events.user_id', '=', 'users.id')
            ->select([
                'security_events.id',
                'security_events.user_id',
                'security_events.event_type',
                'security_events.label',
                'security_events.ip_address',
                'security_events.user_agent',
                'security_events.created_at',
                'users.email as user_email',
                'users.display_name as user_name',
            ])
            ->orderByDesc('security_events.created_at');

        if ($eventType !== '' && $eventType !== 'all') {
            $query->where('security_events.event_type', $eventType);
        }

        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $like = "%{$escaped}%";
            $query->where(function ($q) use ($like): void {
                $q->where('users.email', 'like', $like)
                    ->orWhere('security_events.label', 'like', $like)
                    ->orWhere('security_events.ip_address', 'like', $like);
            });
        }

        $page = $query->paginate($perPage);

        $items = collect($page->items())->map(fn ($row) => [
            'id' => $row->id,
            'user_id' => $row->user_id,
            'user_email' => $row->user_email,
            'user_name' => $row->user_name,
            'event_type' => $row->event_type,
            'label' => $row->label,
            'ip_address' => $row->ip_address,
            'user_agent' => $row->user_agent,
            'created_at' => $row->created_at ? (string) $row->created_at : null,
        ])->values();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function actions(Request $request): JsonResponse
    {
        $perPage = max(10, min(100, (int) $request->query('per_page', 30)));

        $page = AdminAction::query()
            ->with('admin:id,display_name,email')
            ->orderByDesc('created_at')
            ->paginate($perPage);

        $items = collect($page->items())->map(fn (AdminAction $a) => [
            'id' => $a->id,
            'admin_name' => $a->admin?->display_name ?? 'Admin',
            'admin_email' => $a->admin?->email,
            'action_type' => $a->action_type,
            'target_email' => $a->target_email,
            'summary' => $a->summary,
            'reason' => $a->reason,
            'ip_address' => $a->ip_address,
            'created_at' => $a->created_at?->toISOString(),
        ])->values();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function updateSystemBanner(Request $request): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();

        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'message' => ['nullable', 'string', 'max:240'],
            'tone' => ['required', 'string', 'in:info,warning'],
        ]);

        $banner = [
            'enabled' => (bool) $validated['enabled'],
            'message' => trim((string) ($validated['message'] ?? '')),
            'tone' => (string) $validated['tone'],
        ];

        if ($banner['enabled'] && $banner['message'] === '') {
            return response()->json([
                'message' => 'Enter a short banner message before enabling the announcement.',
            ], 422);
        }

        SystemSetting::query()->updateOrCreate(
            ['key' => 'announcement_banner'],
            [
                'value' => $banner,
                'updated_by' => $admin->id,
                'updated_at' => now('UTC'),
            ]
        );

        AdminAction::record(
            $request,
            $admin,
            'banner_updated',
            $banner['enabled']
                ? "Published system banner: \"{$banner['message']}\""
                : 'Turned off system announcement banner',
            null,
            null,
            null,
            ['enabled' => $banner['enabled'], 'tone' => $banner['tone']]
        );

        return response()->json([
            'message' => $banner['enabled']
                ? 'System banner published.'
                : 'System banner turned off.',
            'system_notice' => SystemSetting::getAnnouncementBanner(),
        ]);
    }

    public function pruneMaintenance(Request $request): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();

        $validated = $request->validate([
            'older_than_days' => ['nullable', 'integer', 'min:7', 'max:365'],
        ]);
        $days = (int) ($validated['older_than_days'] ?? 90);
        $idleMinutes = max(1, (int) config('sanctum.idle_timeout_minutes', 10));
        $tokenCutoff = now('UTC')->subMinutes($idleMinutes);
        $logCutoff = now('UTC')->subDays($days);

        $prunedTokens = PersonalAccessToken::query()
            ->where(function ($q) use ($tokenCutoff): void {
                $q->where(function ($inner) use ($tokenCutoff): void {
                    $inner->whereNotNull('last_used_at')->where('last_used_at', '<', $tokenCutoff);
                })->orWhere(function ($inner) use ($tokenCutoff): void {
                    $inner->whereNull('last_used_at')->where('created_at', '<', $tokenCutoff);
                });
            })
            ->delete();

        $prunedEvents = SecurityEvent::query()
            ->where('created_at', '<', $logCutoff)
            ->delete();

        AdminAction::record(
            $request,
            $admin,
            'maintenance_cleanup',
            "Pruned {$prunedTokens} expired token".($prunedTokens === 1 ? '' : 's')." and {$prunedEvents} old log".($prunedEvents === 1 ? '' : 's'),
            null,
            null,
            null,
            ['pruned_tokens' => $prunedTokens, 'pruned_events' => $prunedEvents, 'older_than_days' => $days]
        );

        return response()->json([
            'message' => "Cleaned up {$prunedTokens} expired token".($prunedTokens === 1 ? '' : 's')." and {$prunedEvents} old security log".($prunedEvents === 1 ? '' : 's').'.',
            'pruned_tokens' => $prunedTokens,
            'pruned_events' => $prunedEvents,
        ]);
    }

    public function errors(Request $request): JsonResponse
    {
        $status = strtolower(trim((string) $request->query('status', 'unresolved')));
        $perPage = max(5, min(100, (int) $request->query('per_page', 25)));

        $query = SystemError::query()->orderByDesc('last_seen_at');
        if ($status === 'unresolved') {
            $query->whereNull('resolved_at');
        } elseif ($status === 'resolved') {
            $query->whereNotNull('resolved_at');
        }

        $page = $query->paginate($perPage);

        return response()->json([
            'data' => collect($page->items())->map(static fn (SystemError $e): array => [
                'id' => $e->id,
                'source' => $e->source,
                'level' => $e->level,
                'exception_class' => $e->exception_class,
                'message' => $e->message,
                'location' => $e->location,
                'route' => $e->route,
                'method' => $e->method,
                'occurrences' => (int) $e->occurrences,
                'first_seen_at' => $e->first_seen_at?->toISOString(),
                'last_seen_at' => $e->last_seen_at?->toISOString(),
                'resolved_at' => $e->resolved_at?->toISOString(),
            ])->values(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function resolveError(Request $request, int $errorId): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();

        /** @var SystemError|null $err */
        $err = SystemError::query()->find($errorId);
        if (! $err) {
            return response()->json(['message' => 'Error entry not found.'], 404);
        }

        $err->forceFill(['resolved_at' => now('UTC')])->save();

        AdminAction::record(
            $request,
            $admin,
            'error_resolved',
            "Marked {$err->source} error #{$err->id} ({$err->exception_class}) as resolved",
            null,
            null,
            null,
            ['error_id' => $err->id, 'source' => $err->source]
        );

        return response()->json([
            'message' => 'Error marked as resolved.',
        ]);
    }

    private function findTargetUser(string $userId): ?User
    {
        if (! Str::isUuid($userId)) {
            return null;
        }

        /** @var User|null $user */
        $user = User::query()->find($userId);

        return $user;
    }
}
