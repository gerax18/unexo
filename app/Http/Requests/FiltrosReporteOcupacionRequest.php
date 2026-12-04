<?php

namespace App\Http\Requests;

use App\Enums\EstadoPlanificacion;
use App\Enums\Modalidad;
use App\Http\Requests\Concerns\LeeFiltroElegido;
use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use App\Models\Aula;
use App\Models\Cohorte;
use App\Models\Modulo;
use App\Models\User;
use App\Services\ReporteOcupacionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\Rule;

class FiltrosReporteOcupacionRequest extends FiltrosReporteRequest
{
    use LeeFiltroElegido;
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
        // Cada lista sale de los grupos que cumplen lo elegido en las otras; lo ya elegido se conserva.
        $filtros = ['cohorte_id', 'docente_id', 'modulo_id', 'aula_id'];
        $segunLosDemas = function (Builder $consulta, string $propio) use ($filtros): Builder {
            return $consulta->where(fn (Builder $q) => $q
                ->whereHas($propio === 'docente_id' ? 'gruposComoDocente' : 'grupos', function (Builder $grupos) use ($filtros, $propio): void {
                    foreach (array_diff($filtros, [$propio]) as $filtro) {
                        if ($valor = $this->elegido($filtro)) {
                            $grupos->where($filtro, $valor);
                        }
                    }
                })
                ->orWhere('id', $this->elegido($propio)));
        };

        return [
            // Del docente se entrega el nombre, nada más.
            'docentes' => $segunLosDemas(User::query(), 'docente_id')->orderBy('apellidos')->orderBy('nombres')->get(['id', 'nombres', 'apellidos'])
                ->map(fn (User $u) => ['id' => $u->id, 'nombre' => trim("{$u->nombres} {$u->apellidos}")])->all(),
            'modulos' => $segunLosDemas(Modulo::query(), 'modulo_id')->orderBy('nombre')->orderBy('id')->get(['id', 'nombre']),
            'aulas' => $segunLosDemas(Aula::query(), 'aula_id')->orderBy('nombre')->orderBy('id')->get(['id', 'nombre']),
            'ordenes' => array_map(fn (string $valor, string $nombre) => ['value' => $valor, 'label' => $nombre], array_keys(ReporteOcupacionService::ORDENES), ReporteOcupacionService::ORDENES),
            'estados' => EstadoPlanificacion::cases(),
            'cohortes' => $segunLosDemas(Cohorte::query(), 'cohorte_id')->with('programa:id,nombre')->orderBy('nombre')->orderBy('id')->get(['id', 'programa_id', 'nombre']),
            'tipos' => array_map(fn (string $valor, string $nombre) => ['value' => $valor, 'label' => $nombre], array_keys(ReporteOcupacionService::TIPOS), ReporteOcupacionService::TIPOS),
            'modalidades' => array_map(fn (Modalidad $m) => ['value' => $m->value, 'label' => $m->label()], Modalidad::cases()),
        ];
    }
}
