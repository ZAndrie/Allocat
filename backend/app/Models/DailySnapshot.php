<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class DailySnapshot extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'snapshot_date',
        'ceiling_cents',
        'spent_cents',
        'swept_cents',
        'rollover_out_cents',
        'was_under_budget',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'ceiling_cents' => 'integer',
            'spent_cents' => 'integer',
            'swept_cents' => 'integer',
            'rollover_out_cents' => 'integer',
            'was_under_budget' => 'boolean',
        ];
    }
}
