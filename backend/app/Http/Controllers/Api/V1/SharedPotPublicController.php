<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Bucket;
use App\Models\SecurityEvent;
use App\Models\SharedPotContributor;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SharedPotPublicController extends Controller
{
    /**
     * Generate (or retrieve) a read-only public share link token for an owned SHARED_POT bucket.
     */
    public function createShareLink(Request $request, string $bucketId): JsonResponse
    {
        if (! Str::isUuid($bucketId)) {
            return response()->json([
                'message' => 'Shared group pot not found.',
            ], 404);
        }

        /** @var User $user */
        $user = $request->user();

        /** @var Bucket|null $bucket */
        $bucket = Bucket::query()
            ->where('id', $bucketId)
            ->where('user_id', $user->id)
            ->where('bucket_type', 'SHARED_POT')
            ->first();

        if (! $bucket) {
            return response()->json([
                'message' => 'Shared group pot not found.',
            ], 404);
        }

        $regenerate = (bool) $request->boolean('regenerate', false);
        if (! $bucket->share_token || $regenerate) {
            $bucket->share_token = Str::random(40);
            $bucket->save();
        }

        return response()->json([
            'bucket_id' => $bucket->id,
            'share_token' => $bucket->share_token,
            'share_path' => "/shared/{$bucket->share_token}",
        ]);
    }

    /**
     * Revoke (turn off) the public share link for an owned SHARED_POT bucket.
     */
    public function revokeShareLink(Request $request, string $bucketId): JsonResponse
    {
        if (! Str::isUuid($bucketId)) {
            return response()->json([
                'message' => 'Shared group pot not found.',
            ], 404);
        }

        /** @var User $user */
        $user = $request->user();

        /** @var Bucket|null $bucket */
        $bucket = Bucket::query()
            ->where('id', $bucketId)
            ->where('user_id', $user->id)
            ->where('bucket_type', 'SHARED_POT')
            ->first();

        if (! $bucket) {
            return response()->json([
                'message' => 'Shared group pot not found.',
            ], 404);
        }

        $bucket->share_token = null;
        $bucket->save();

        SecurityEvent::record(
            $request,
            $user,
            'share_link_revoked',
            "Turned off public share link for \"{$bucket->name}\""
        );

        return response()->json([
            'bucket_id' => $bucket->id,
            'share_token' => null,
            'message' => 'Public share link turned off.',
        ]);
    }

    /**
     * Unauthenticated read-only group pot transparency view (strictly zero personal budget leakage).
     */
    public function show(string $shareToken): JsonResponse
    {
        if (preg_match('/^[A-Za-z0-9]{16,64}$/', $shareToken) !== 1) {
            return response()->json([
                'message' => 'Shared group pot link not found or expired.',
            ], 404);
        }

        /** @var Bucket|null $pot */
        $pot = Bucket::query()
            ->with('user:id,display_name,currency_code')
            ->where('share_token', $shareToken)
            ->where('bucket_type', 'SHARED_POT')
            ->whereNull('archived_at')
            ->first();

        if (! $pot) {
            return response()->json([
                'message' => 'Shared group pot link not found or expired.',
            ], 404);
        }

        $contributors = SharedPotContributor::query()
            ->select(['id', 'member_name', 'expected_cents', 'paid_cents', 'status'])
            ->where('bucket_id', $pot->id)
            ->where('user_id', $pot->user_id)
            ->orderBy('member_name')
            ->get()
            ->map(fn (SharedPotContributor $c) => [
                'id' => $c->id,
                'member_name' => $c->member_name,
                'expected_cents' => (int) $c->expected_cents,
                'paid_cents' => (int) $c->paid_cents,
                'status' => $c->status,
            ])
            ->values();

        $baseTxQuery = Transaction::query()
            ->where('user_id', $pot->user_id)
            ->where('bucket_id', $pot->id)
            ->where('is_shared_pot', true);

        $totalCollectedCents = (int) (clone $baseTxQuery)
            ->where('transaction_type', 'INCOME')
            ->sum('amount_cents');
        $totalSpentCents = (int) (clone $baseTxQuery)
            ->where('transaction_type', 'EXPENSE')
            ->sum('amount_cents');

        $transactions = (clone $baseTxQuery)
            ->select(['id', 'transaction_type', 'amount_cents', 'note', 'receipt_remote_url', 'occurred_at'])
            ->orderByDesc('occurred_at')
            ->limit(150)
            ->get();

        return response()->json([
            'pot' => [
                'id' => $pot->id,
                'name' => $pot->name,
                'current_balance_cents' => (int) $pot->current_balance_cents,
                'target_amount_cents' => $pot->target_amount_cents !== null ? (int) $pot->target_amount_cents : null,
                'target_date' => $pot->target_date,
                'updated_at' => $pot->updated_at?->toISOString(),
            ],
            'custodian_name' => $pot->user?->display_name ?? 'Allocat Custodian',
            'currency_code' => $pot->user?->currency_code ?? 'PHP',
            'totals' => [
                'collected_cents' => $totalCollectedCents,
                'spent_cents' => $totalSpentCents,
                'balance_cents' => (int) $pot->current_balance_cents,
            ],
            'contributors' => $contributors,
            'transactions' => $transactions->map(fn (Transaction $tx) => [
                'id' => $tx->id,
                'transaction_type' => $tx->transaction_type,
                'amount_cents' => (int) $tx->amount_cents,
                'note' => $tx->note,
                'receipt_remote_url' => $tx->receipt_remote_url,
                'occurred_at' => $tx->occurred_at?->toISOString(),
            ])->values(),
        ])->header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    }
}
