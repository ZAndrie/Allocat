<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Transaction extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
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
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_cents' => 'integer',
            'is_shared_pot' => 'boolean',
            'occurred_at' => 'datetime',
            'archived_at' => 'datetime',
        ];
    }
}
