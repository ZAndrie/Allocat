<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class SecurityEvent extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'event_type',
        'label',
        'ip_address',
        'user_agent',
        'metadata',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'created_at' => 'datetime',
        ];
    }

    /**
     * Record a security audit event without ever interrupting the caller's request on failure.
     *
     * @param  array<string, mixed>  $metadata
     */
    public static function record(
        Request $request,
        ?User $user,
        string $eventType,
        string $label,
        array $metadata = []
    ): void {
        try {
            $ua = trim((string) ($request->userAgent() ?? ''));
            self::query()->create([
                'user_id' => $user?->id,
                'event_type' => substr($eventType, 0, 64),
                'label' => substr($label, 0, 160),
                'ip_address' => $request->ip() ? substr((string) $request->ip(), 0, 64) : null,
                'user_agent' => $ua !== '' ? substr($ua, 0, 255) : null,
                'metadata' => $metadata !== [] ? $metadata : null,
                'created_at' => now('UTC'),
            ]);
        } catch (\Throwable) {
            // Never break auth/sync responses if audit insert fails
        }
    }
}
