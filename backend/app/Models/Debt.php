<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Debt extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'direction',
        'counterparty_name',
        'principal_cents',
        'remaining_cents',
        'target_due_date',
        'linked_bucket_id',
        'note',
        'status',
        'archived_at',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'principal_cents' => 'integer',
            'remaining_cents' => 'integer',
            'archived_at' => 'datetime',
        ];
    }
}
