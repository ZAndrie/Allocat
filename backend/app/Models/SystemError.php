<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemError extends Model
{
    public $timestamps = false;

    protected $table = 'system_errors';

    protected $fillable = [
        'fingerprint',
        'source',
        'level',
        'exception_class',
        'message',
        'location',
        'route',
        'method',
        'occurrences',
        'first_seen_at',
        'last_seen_at',
        'resolved_at',
        'context',
    ];

    protected function casts(): array
    {
        return [
            'occurrences' => 'integer',
            'first_seen_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'resolved_at' => 'datetime',
            'context' => 'array',
        ];
    }
}
