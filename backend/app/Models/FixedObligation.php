<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FixedObligation extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'title',
        'amount_cents',
        'due_date',
        'recurrence',
        'category_id',
        'is_paid',
        'paid_transaction_id',
        'google_calendar_event_id',
        'archived_at',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_cents' => 'integer',
            'is_paid' => 'boolean',
            'archived_at' => 'datetime',
        ];
    }
}
