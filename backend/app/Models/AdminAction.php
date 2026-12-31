<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;

class AdminAction extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'admin_user_id',
        'target_user_id',
        'target_email',
        'action_type',
        'summary',
        'reason',
        'ip_address',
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

    public function admin(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_user_id');
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    public static function record(
        Request $request,
        User $admin,
        string $actionType,
        string $summary,
        ?User $targetUser = null,
        ?string $targetEmail = null,
        ?string $reason = null,
        array $metadata = []
    ): self {
        return self::query()->create([
            'admin_user_id' => $admin->id,
            'target_user_id' => $targetUser?->id,
            'target_email' => $targetEmail ?? $targetUser?->email,
            'action_type' => substr($actionType, 0, 64),
            'summary' => substr($summary, 0, 255),
            'reason' => $reason !== null && trim($reason) !== '' ? substr(trim($reason), 0, 255) : null,
            'ip_address' => $request->ip() ? substr((string) $request->ip(), 0, 64) : null,
            'metadata' => $metadata !== [] ? $metadata : null,
            'created_at' => now('UTC'),
        ]);
    }
}
