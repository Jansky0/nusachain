<?php

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Logistik = 'logistik';
    case Disperindag = 'disperindag';

    /**
     * Get the human readable label of the role.
     */
    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Koordinator Admin',
            self::Logistik => 'Petugas Logistik',
            self::Disperindag => 'Petugas Disperindag',
        };
    }
}
