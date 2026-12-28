<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SplitRule extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'rule_name',
        'trigger_type',
        'split_type',
        'allocation_value',
        'destination_bucket_id',
        'linked_debt_id',
        'priority_order',
        'is_active',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'allocation_value' => 'integer',
            'priority_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
