<?php

namespace App\Http\Requests;

use App\Enums\EstadoMatricula;
use App\Enums\OrigenMatricula;
use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use App\Models\Cohorte;
use App\Models\Programa;
use Illuminate\Validation\Rule;

class FiltrosReporteMatriculasRequest extends FiltrosReporteRequest
{
    use ValidaRangoDeFechas;

    protected function vistaPantalla(): string
    {
        return 'reportes.matriculas';
    }

    public function rules(): array
    {
        return [
            'desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'hasta' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'programa_id' => ['bail', 'nullable', 'uuid', 'exists:programas,id'],
            'cohorte_id' => ['bail', 'nullable', 'uuid', 'exists:cohortes,id'],
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoMatricula::class)],
            'origen' => ['bail', 'nullable', 'string', Rule::enum(OrigenMatricula::class)],
        ];
    }

    public function datosFormulario(): array
    {
        return [
            'programas' => Programa::orderBy('nombre')->orderBy('id')->get(['id', 'codigo', 'nombre']),
            'cohortes' => Cohorte::with('programa:id,nombre')->orderBy('nombre')->orderBy('id')->get(['id', 'programa_id', 'nombre']),
            'estados' => array_map(fn (EstadoMatricula $e) => ['value' => $e->value, 'label' => $e->label()], EstadoMatricula::cases()),
            'origenes' => array_map(fn (OrigenMatricula $o) => ['value' => $o->value, 'label' => $o->label()], OrigenMatricula::cases()),
        ];
    }
}
