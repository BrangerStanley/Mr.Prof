<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserSetting extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'backup_frequency', 'last_backup_at',
        'weekly_report_enabled', 'report_email', 'last_report_at',
    ];

    protected $casts = [
        'last_backup_at' => 'datetime',
        'weekly_report_enabled' => 'boolean',
        'last_report_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
