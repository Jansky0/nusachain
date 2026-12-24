<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Http\Request;

class AuditLogger
{
    private const BLOCKED_KEYS = [
        'password',
        'password_confirmation',
        'access_token',
        'tracking_token',
        'x-submission-proof',
        '_proof',
        'token',
        'authorization',
        'secret',
    ];

    public static function log(
        ?Request $request,
        string $action,
        ?string $subjectType = null,
        ?int $subjectId = null,
        ?string $kawasan = null,
        array $metadata = [],
        ?int $userIdOverride = null,
    ): AuditLog {
        $cleanMeta = self::sanitize($metadata);

        return AuditLog::create([
            'user_id' => $userIdOverride ?? $request?->user()?->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'kawasan' => $kawasan,
            'ip_address' => $request?->ip(),
            'metadata' => $cleanMeta === [] ? null : $cleanMeta,
            'created_at' => now(),
        ]);
    }

    private static function sanitize(array $data): array
    {
        $sanitized = [];
        foreach ($data as $key => $value) {
            if (is_string($key) && in_array(strtolower($key), self::BLOCKED_KEYS, true)) {
                continue;
            }
            if (is_array($value)) {
                $sanitized[$key] = self::sanitize($value);
            } else {
                $sanitized[$key] = $value;
            }
        }

        return $sanitized;
    }
}
