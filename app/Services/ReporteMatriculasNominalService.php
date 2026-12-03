<?php

namespace App\Services;

use App\Enums\EstadoMatricula;
use App\Models\Cohorte;
use App\Models\Matricula;
use App\Models\Programa;
use App\Models\User;
use App\Support\Reporte;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/** Reporte de solo lectura: lista nominal de matrículas, sin datos de contacto (018 RF-62). */
class ReporteMatriculasNominalService
{
    /** @param array{desde?: string, hasta?: string, programa_id?: string, cohorte_id?: string, estado?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();
        $matriculas = $this->matriculas($filtros);
        $total = $matriculas->count();

        return new Reporte(
            titulo: 'Reporte de matrículas nominal',
            archivo: 'matriculas-nominal',
            generadoEn: $generadoEn,
            filtros: $this->describirFiltros($filtros),
            totales: [['etiqueta' => 'Total de matrículas', 'valor' => $total]],
            secciones: $total === 0 ? [] : [$this->listado($matriculas)],
            sinDatos: $total === 0,
        );
    }

    private function matriculas(array $filtros): Collection
    {
        $estudiante = fn (string $columna) => User::select($columna)->whereColumn('users.id', 'matriculas.estudiante_id');

        return Matricula::query()
            ->with(['estudiante:id,nombres,apellidos', 'cohorte:id,programa_id,nombre', 'cohorte.programa:id,nombre'])
            ->when($filtros['desde'] ?? null, fn ($q, $desde) => $q->whereDate('fecha_matricula', '>=', $desde))
            ->when($filtros['hasta'] ?? null, fn ($q, $hasta) => $q->whereDate('fecha_matricula', '<=', $hasta))
            ->when($filtros['cohorte_id'] ?? null, fn ($q, $id) => $q->where('cohorte_id', $id))
            ->when($filtros['programa_id'] ?? null, fn ($q, $id) => $q->whereIn('cohorte_id', Cohorte::select('id')->where('programa_id', $id)))
            ->when($filtros['estado'] ?? null, fn ($q, $estado) => $q->where('estado', $estado))
            ->orderBy($estudiante('apellidos'))
            ->orderBy($estudiante('nombres'))
            ->orderByDesc('fecha_matricula')
            ->orderBy('id')
            ->get();
    }

    private function listado(Collection $matriculas): array
    {
        return [
            'titulo' => 'Matrículas',
            'columnas' => [
                ['titulo' => 'Estudiante', 'tipo' => 'texto'],
                ['titulo' => 'Programa', 'tipo' => 'texto'],
                ['titulo' => 'Cohorte', 'tipo' => 'texto'],
                ['titulo' => 'Estado', 'tipo' => 'texto'],
                ['titulo' => 'Fecha de matrícula', 'tipo' => 'fecha'],
                ['titulo' => 'Fecha de retiro', 'tipo' => 'fecha'],
            ],
            'filas' => $matriculas->map(fn (Matricula $matricula) => [
                trim("{$matricula->estudiante->nombres} {$matricula->estudiante->apellidos}"),
                $matricula->cohorte?->programa?->nombre,
                $matricula->cohorte?->nombre ?? 'Sin cohorte',
                $matricula->estado->label(),
                $matricula->fecha_matricula,
                $matricula->fecha_retiro,
            ])->all(),
        ];
    }

    private function describirFiltros(array $filtros): array
    {
        $fecha = fn (?string $valor) => $valor ? Carbon::createFromFormat('Y-m-d', $valor)->format('d/m/Y') : 'Todos';

        return [
            ['etiqueta' => 'Programa', 'valor' => isset($filtros['programa_id']) ? Programa::find($filtros['programa_id'])?->nombre ?? 'Todos' : 'Todos'],
            ['etiqueta' => 'Cohorte', 'valor' => isset($filtros['cohorte_id']) ? Cohorte::find($filtros['cohorte_id'])?->nombre ?? 'Todos' : 'Todos'],
            ['etiqueta' => 'Estado', 'valor' => EstadoMatricula::tryFrom($filtros['estado'] ?? '')?->label() ?? 'Todos'],
            ['etiqueta' => 'Fecha de matrícula desde', 'valor' => $fecha($filtros['desde'] ?? null)],
            ['etiqueta' => 'Fecha de matrícula hasta', 'valor' => $fecha($filtros['hasta'] ?? null)],
        ];
    }
}
