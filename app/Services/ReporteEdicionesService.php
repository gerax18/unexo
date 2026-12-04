<?php

namespace App\Services;

use App\Enums\EstadoPlanificacion;
use App\Enums\EstadoMatricula;
use App\Models\Cohorte;
use App\Models\Programa;
use App\Support\Reporte;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/** Reporte de solo lectura: ediciones por programa y período (018 RF-58..61). */
class ReporteEdicionesService
{
    public const ORDENES = ['mas' => 'Más matrículas', 'menos' => 'Menos matrículas'];

    /** @param array{programa_id?: string, estado?: string, desde?: string, hasta?: string, orden?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();
        $ediciones = $this->ediciones($filtros);
        $orden = $filtros['orden'] ?? null;
        // El orden de PHP es estable: a igual cantidad se mantiene el orden por programa.
        if ($orden) {
            $ediciones = $ediciones->sortBy('vigentes_count', SORT_REGULAR, $orden === 'mas')->values();
        }
        $total = $ediciones->count();

        return new Reporte(
            titulo: 'Reporte de ediciones',
            archivo: 'ediciones',
            generadoEn: $generadoEn,
            filtros: $this->describirFiltros($filtros),
            totales: [['etiqueta' => 'Total de ediciones', 'valor' => $total]],
            secciones: $total === 0 ? [] : [$this->detalle($ediciones, $orden !== null)],
            sinDatos: $total === 0,
            horizontal: true,
        );
    }

    private function ediciones(array $filtros): Collection
    {
        return Cohorte::query()
            ->with('programa:id,nombre,precio')
            // Histórico: todos los grupos; las matrículas retiradas se cuentan aparte.
            ->withCount([
                'grupos',
                'matriculas as vigentes_count' => fn ($q) => $q->where('estado', '!=', EstadoMatricula::Retirado),
                'matriculas as retiradas_count' => fn ($q) => $q->where('estado', EstadoMatricula::Retirado),
            ])
            ->when($filtros['programa_id'] ?? null, fn ($q, $id) => $q->where('programa_id', $id))
            ->when($filtros['estado'] ?? null, fn ($q, $estado) => $q->where('estado', $estado))
            // Solapamiento con el rango, ambos extremos incluidos.
            ->when($filtros['hasta'] ?? null, fn ($q, $hasta) => $q->whereDate('fecha_inicio', '<=', $hasta))
            ->when($filtros['desde'] ?? null, fn ($q, $desde) => $q->whereDate('fecha_fin', '>=', $desde))
            ->orderBy(Programa::select('nombre')->whereColumn('programas.id', 'cohortes.programa_id'))
            ->orderByDesc('fecha_inicio')
            ->orderBy('nombre')
            ->orderBy('id')
            ->get();
    }

    private function detalle(Collection $ediciones, bool $conPosicion): array
    {
        $seccion = [
            'titulo' => 'Ediciones',
            'columnas' => [
                ['titulo' => 'Programa', 'tipo' => 'texto'],
                ['titulo' => 'Edición', 'tipo' => 'texto'],
                ['titulo' => 'Inicio', 'tipo' => 'fecha'],
                ['titulo' => 'Fin', 'tipo' => 'fecha'],
                ['titulo' => 'Estado', 'tipo' => 'texto'],
                ['titulo' => 'Grupos', 'tipo' => 'entero'],
                ['titulo' => 'Matrículas', 'tipo' => 'entero'],
                ['titulo' => 'Retiradas', 'tipo' => 'entero'],
                ['titulo' => 'Observación', 'tipo' => 'texto'],
                ['titulo' => 'Precio (Bs)', 'tipo' => 'monto'],
            ],
            'filas' => $ediciones->map(fn (Cohorte $edicion) => [
                $edicion->programa->nombre,
                $edicion->nombre,
                $edicion->fecha_inicio,
                $edicion->fecha_fin,
                $edicion->estado->label(),
                (int) $edicion->grupos_count,
                (int) $edicion->vigentes_count,
                (int) $edicion->retiradas_count,
                (int) $edicion->vigentes_count === 0 ? 'Sin matrículas' : null,
                $edicion->programa->precio,
            ])->all(),
        ];

        if ($conPosicion) {
            array_unshift($seccion['columnas'], ['titulo' => 'Posición', 'tipo' => 'entero']);
            $seccion['filas'] = array_map(fn (array $fila, int $i) => [$i + 1, ...$fila], $seccion['filas'], array_keys($seccion['filas']));
        }

        return $seccion;
    }

    private function describirFiltros(array $filtros): array
    {
        $fecha = fn (?string $valor) => $valor ? Carbon::createFromFormat('Y-m-d', $valor)->format('d/m/Y') : 'Todos';

        return [
            ['etiqueta' => 'Programa', 'valor' => isset($filtros['programa_id']) ? Programa::find($filtros['programa_id'])?->nombre ?? 'Todos' : 'Todos'],
            ['etiqueta' => 'Estado', 'valor' => EstadoPlanificacion::tryFrom($filtros['estado'] ?? '')?->label() ?? 'Todos'],
            ['etiqueta' => 'Período desde', 'valor' => $fecha($filtros['desde'] ?? null)],
            ['etiqueta' => 'Período hasta', 'valor' => $fecha($filtros['hasta'] ?? null)],
            ['etiqueta' => 'Orden', 'valor' => self::ORDENES[$filtros['orden'] ?? ''] ?? 'Programa'],
        ];
    }
}
