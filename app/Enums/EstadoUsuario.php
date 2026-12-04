<?php

namespace App\Enums;

/** Valores de `users.estado` (restricción `users_estado_check`). */
enum EstadoUsuario: string
{
    case Activo = 'activo';
    case Inactivo = 'inactivo';

    public function label(): string
    {
        return match ($this) {
            self::Activo => 'Activo',
            self::Inactivo => 'Inactivo',
        };
    }
}
