<?php

namespace App\Http\Requests;

use App\Enums\EstadoPlanificacion;
use App\Enums\Modalidad;
use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use App\Models\Aula;
use App\Models\Cohorte;
use App\Models\Modulo;
use App\Models\User;
use App\Services\ReporteOcupacionService;
use Illuminate\Validation\Rule;

class FiltrosReporteOcupacionRequest extends FiltrosReporteRequest
{
    use ValidaRangoDeFechas;

    protected function vistaPantalla(): string
    {
        return 'reportes.ocupacion';
    }

    public function rules(): array
    {
        return [
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoPlanificacion::class)],
            'tipo' => ['bail', 'nullable', 'string', Rule::in(array_keys(ReporteOcupacionService::TIPOS))],
            'modalidad' => ['bail', 'nullable', 'string', Rule::enum(Modalidad::class)],
            'cohorte_id' => ['bail', 'nullable', 'uuid', 'exists:cohortes,id'],
            'docente_id' => ['bail', 'nullable', 'uuid', 'exists:users,id'],
            'modulo_id' => ['bail', 'nullable', 'uuid', 'exists:modulos,id'],
            'aula_id' => ['bail', 'nullable', 'uuid', 'exists:aulas,id'],
            'desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'hasta' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'orden' => ['bail', 'nullable', 'string', Rule::in(array_keys(ReporteOcupacionService::ORDENES))],
        ];
    }

    public function datosFormulario(): array
    {
        return [
            // Solo quienes dictan algún grupo; del docente se entrega el nombre, nada más.
            'docentes' => User::whereHas('gruposComoDocente')->orderBy('apellidos')->orderBy('nombres')->get(['id', 'nombres', 'apellidos'])
                ->map(fn (User $u) => ['id' => $u->id, 'nombre' => trim("{$u->nombres} {$u->apellidos}")])->all(),
            'modulos' => Modulo::whereHas('grupos')->orderBy('nombre')->orderBy('id')->get(['id', 'nombre']),
            'aulas' => Aula::orderBy('nombre')->orderBy('id')->get(['id', 'nombre']),
            'ordenes' => array_map(fn (string $valor, string $nombre) => ['value' => $valor, 'label' => $nombre], array_keys(ReporteOcupacionService::ORDENES), ReporteOcupacionService::ORDENES),
            'estados' => EstadoPlanificacion::cases(),
            'cohortes' => Cohorte::with('programa:id,nombre')->orderBy('nombre')->orderBy('id')->get(['id', 'programa_id', 'nombre']),
            'tipos' => array_map(fn (string $valor, string $nombre) => ['value' => $valor, 'label' => $nombre], array_keys(ReporteOcupacionService::TIPOS), ReporteOcupacionService::TIPOS),
            'modalidades' => array_map(fn (Modalidad $m) => ['value' => $m->value, 'label' => $m->label()], Modalidad::cases()),
        ];
    }
}
