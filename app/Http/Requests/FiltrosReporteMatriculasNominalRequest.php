<?php

namespace App\Http\Requests;

use App\Enums\EstadoMatricula;
use Illuminate\Validation\Rule;

/** Los filtros del reporte de matrículas, más el estado. */
class FiltrosReporteMatriculasNominalRequest extends FiltrosReporteMatriculasRequest
{
    protected function vistaPantalla(): string
    {
        return 'reportes.matriculas-nominal';
    }

    public function rules(): array
    {
        return parent::rules() + [
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoMatricula::class)],
        ];
    }

    public function datosFormulario(): array
    {
        return parent::datosFormulario() + [
            'estados' => array_map(fn (EstadoMatricula $e) => ['value' => $e->value, 'label' => $e->label()], EstadoMatricula::cases()),
        ];
    }
}
