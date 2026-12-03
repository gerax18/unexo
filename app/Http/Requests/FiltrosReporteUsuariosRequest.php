<?php

namespace App\Http\Requests;

use App\Enums\EstadoUsuario;
use App\Enums\Rol;
use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use Illuminate\Validation\Rule;

class FiltrosReporteUsuariosRequest extends FiltrosReporteRequest
{
    use ValidaRangoDeFechas;

    protected function vistaPantalla(): string
    {
        return 'reportes.usuarios';
    }

    public function rules(): array
    {
        return [
            'rol' => ['bail', 'nullable', 'string', Rule::enum(Rol::class)],
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoUsuario::class)],
            'desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'hasta' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'sin_acceso_desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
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
