<?php

namespace App\Http\Requests;

use App\Enums\EstadoUsuario;
use App\Enums\Rol;
use Illuminate\Validation\Rule;

class FiltrosReporteUsuariosRequest extends FiltrosReporteRequest
{
    protected function vistaPantalla(): string
    {
        return 'reportes.usuarios';
    }

    public function rules(): array
    {
        return [
            'rol' => ['bail', 'nullable', 'string', Rule::enum(Rol::class)],
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoUsuario::class)],
        ];
    }

    public function datosFormulario(): array
    {
        $opcion = fn (Rol|EstadoUsuario $caso) => ['value' => $caso->value, 'label' => $caso->label()];

        return [
            'roles' => array_map($opcion, Rol::cases()),
            'estados' => array_map($opcion, EstadoUsuario::cases()),
        ];
    }
}
