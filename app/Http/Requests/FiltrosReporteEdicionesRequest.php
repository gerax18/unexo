<?php

namespace App\Http\Requests;

use App\Enums\EstadoPlanificacion;
use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use App\Models\Programa;
use Illuminate\Validation\Rule;

class FiltrosReporteEdicionesRequest extends FiltrosReporteRequest
{
    use ValidaRangoDeFechas;

    protected function vistaPantalla(): string
    {
        return 'reportes.ediciones';
    }

    public function rules(): array
    {
        return [
            'programa_id' => ['bail', 'nullable', 'uuid', 'exists:programas,id'],
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoPlanificacion::class)],
            'desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'hasta' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
        ];
    }

    public function datosFormulario(): array
    {
        return [
            'programas' => Programa::orderBy('nombre')->orderBy('id')->get(['id', 'codigo', 'nombre']),
            'estados' => array_map(fn (EstadoPlanificacion $e) => ['value' => $e->value, 'label' => $e->label()], EstadoPlanificacion::cases()),
        ];
    }
}
