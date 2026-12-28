<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Streak extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'id',
        'user_id',
        'streak_type',
        'current_streak',
        'highest_streak',
        'total_swept_cents',
        'last_evaluation_date',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'current_streak' => 'integer',
            'highest_streak' => 'integer',
            'total_swept_cents' => 'integer',
        ];
    }
}
