<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $primaryKey = 'key';

    public $timestamps = false;

    protected $fillable = [
        'key',
        'value',
        'updated_by',
        'updated_at',
    ];

    protected function casts(): array
    {
        return [
            'value' => 'array',
            'updated_at' => 'datetime',
        ];
    }

    /**
     * Retrieve the current public system announcement banner payload.
     *
     * @return array{enabled: bool, message: string, tone: string, updated_at: string|null}
     */
    public static function getAnnouncementBanner(): array
    {
        try {
            /** @var self|null $row */
            $row = self::query()->find('announcement_banner');
            $val = is_array($row?->value) ? $row->value : [];

            return [
                'enabled' => (bool) ($val['enabled'] ?? false),
                'message' => is_string($val['message'] ?? null) ? $val['message'] : '',
                'tone' => in_array($val['tone'] ?? 'info', ['info', 'warning'], true)
                    ? (string) $val['tone']
                    : 'info',
                'updated_at' => $row?->updated_at?->toISOString(),
            ];
        } catch (\Throwable) {
            return [
                'enabled' => false,
                'message' => '',
                'tone' => 'info',
                'updated_at' => null,
            ];
        }
    }
}
