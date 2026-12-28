<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TransactionController extends Controller
{
    /**
     * Paginated, filterable ledger endpoint for heavy accounts and external/mobile clients.
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $perPage = max(1, min(100, (int) $request->query('per_page', 20)));
        $type = strtoupper(trim((string) $request->query('type', 'ALL')));
        $bucketId = trim((string) $request->query('bucket_id', ''));
        $categoryId = trim((string) $request->query('category_id', ''));
        $search = trim((string) $request->query('search', ''));

        $query = Transaction::query()
            ->where('user_id', $user->id);

        if ($type === 'PERSONAL') {
            $query->where('is_shared_pot', false)->where('transaction_type', 'EXPENSE');
        } elseif ($type === 'SHARED') {
            $query->where('is_shared_pot', true);
        } elseif ($type === 'INCOME') {
            $query->where('transaction_type', 'INCOME');
        } elseif ($type === 'TRANSFERS') {
            $query->whereIn('transaction_type', ['BUCKET_TRANSFER', 'ACCOUNT_TRANSFER', 'SWEEP']);
        }

        if ($bucketId !== '') {
            $query->where('bucket_id', $bucketId);
        }

        if ($categoryId !== '') {
            $query->where('category_id', $categoryId);
        }

        if ($search !== '') {
            $pattern = '%'.strtolower($search).'%';
            $query->whereRaw('LOWER(COALESCE(note, \'\')) LIKE ?', [$pattern]);
        }

        $paginator = $query
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        $items = collect($paginator->items())->map(function (Transaction $tx): array {
            $arr = $tx->toArray();
            foreach (['occurred_at', 'created_at', 'updated_at', 'deleted_at'] as $tsKey) {
                if (array_key_exists($tsKey, $arr) && $arr[$tsKey] !== null) {
                    $arr[$tsKey] = CarbonImmutable::parse($arr[$tsKey])->utc()->toISOString();
                }
            }

            return $arr;
        })->values()->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'has_more' => $paginator->hasMorePages(),
            ],
        ]);
    }
}
