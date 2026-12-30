<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Bucket extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'name',
        'bucket_type',
        'current_balance_cents',
        'target_amount_cents',
        'target_date',
        'is_locked',
        'icon',
        'color',
        'share_token',
        'archived_at',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'current_balance_cents' => 'integer',
            'target_amount_cents' => 'integer',
            'is_locked' => 'boolean',
            'archived_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function contributors(): HasMany
    {
        return $this->hasMany(SharedPotContributor::class, 'bucket_id');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class, 'bucket_id');
    }
}
