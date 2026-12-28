<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class QuickLogPreset extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'label',
        'amount_cents',
        'category_id',
        'default_account_id',
        'default_bucket_id',
        'icon',
        'sort_order',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_cents' => 'integer',
            'sort_order' => 'integer',
        ];
    }
}
