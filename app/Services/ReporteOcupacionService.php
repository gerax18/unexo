<?php

namespace App\Services;

use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Enums\Modalidad;
use App\Models\Aula;
use App\Models\Cohorte;
use App\Models\Grupo;
use App\Models\Modulo;
use App\Models\User;
use App\Support\Reporte;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

/** Reporte de solo lectura: inscritos de cada grupo frente a su cupo mínimo. */
class ReporteOcupacionService
{
    public const SIN_CUPO = 'Sin cupo definido';

    public const ALCANZA = 'Alcanza el mínimo';

    public const NO_ALCANZA = 'No alcanza el mínimo';

    public const TIPOS = ['cohorte' => 'De Edición', 'suelto' => 'Módulos Sueltos'];

    public const ORDENES = ['mas' => 'Más inscritos', 'menos' => 'Menos inscritos'];

    /** @param array{estado?: string, tipo?: string, modalidad?: string, cohorte_id?: string, desde?: string, hasta?: string, orden?: string, docente_id?: string, modulo_id?: string, aula_id?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();
        $grupos = $this->grupos($filtros);
        $orden = $filtros['orden'] ?? null;
        // El orden de PHP es estable: a igual cantidad se mantiene el orden por fecha.
        if ($orden) {
            $grupos = $grupos->sortBy('inscritos', SORT_REGULAR, $orden === 'mas')->values();
        }

        $filas = [];
        $noAlcanzan = 0;
        foreach ($grupos as $grupo) {
            $indicador = $this->indicador($grupo);
            $noAlcanzan += $indicador === self::NO_ALCANZA ? 1 : 0;

            $filas[] = [
                $grupo->nombre,
                $grupo->modulo->nombre,
                $grupo->cohorte?->nombre ?? 'Sin cohorte',
                trim("{$grupo->docente->nombres} {$grupo->docente->apellidos}"),
                $grupo->modalidad?->label(),
                $grupo->periodo_inicio,
                $grupo->periodo_fin,
                $grupo->estado->label(),
                (int) $grupo->inscritos,
                $grupo->cupo_minimo,
                $indicador,
                $grupo->aula?->nombre,
                $grupo->aula?->capacidad,
                $grupo->horarios->sortBy(fn ($h) => [$h->dia_semana->value, $h->hora_inicio])
                    ->map(fn ($h) => "{$h->dia_semana->label()} {$h->rango}")->implode(', ') ?: null,
            ];
        }

        $cantidad = count($filas);
        if ($orden) {
            $filas = array_map(fn (array $fila, int $i) => [$i + 1, ...$fila], $filas, array_keys($filas));
        }

        return new Reporte(
            titulo: 'Reporte de grupos',
            archivo: 'grupos',
            generadoEn: $generadoEn,
            filtros: $this->describirFiltros($filtros),
            totales: [
                ['etiqueta' => 'Grupos listados', 'valor' => $cantidad],
                ['etiqueta' => 'No alcanzan el cupo mínimo', 'valor' => $noAlcanzan],
            ],
            secciones: $cantidad === 0 ? [] : [[
                'titulo' => 'Grupos',
                'columnas' => [
                    ...($orden ? [['titulo' => 'Posición', 'tipo' => 'entero']] : []),
                    ['titulo' => 'Grupo', 'tipo' => 'texto'],
                    ['titulo' => 'Módulo', 'tipo' => 'texto'],
                    ['titulo' => 'Edición', 'tipo' => 'texto'],
                    ['titulo' => 'Docente', 'tipo' => 'texto'],
                    ['titulo' => 'Modalidad', 'tipo' => 'texto'],
                    ['titulo' => 'Inicio', 'tipo' => 'fecha'],
                    ['titulo' => 'Fin', 'tipo' => 'fecha'],
                    ['titulo' => 'Estado', 'tipo' => 'texto'],
                    ['titulo' => 'Inscritos', 'tipo' => 'entero'],
                    ['titulo' => 'Cupo mínimo', 'tipo' => 'entero'],
                    ['titulo' => 'Cupo', 'tipo' => 'texto'],
                    ['titulo' => 'Aula', 'tipo' => 'texto'],
                    ['titulo' => 'Capacidad', 'tipo' => 'entero'],
                    ['titulo' => 'Horario', 'tipo' => 'texto'],
                ],
                'filas' => $filas,
            ]],
            sinDatos: $cantidad === 0,
            horizontal: true,
        );
    }

    private function grupos(array $filtros)
    {
        $estadosInscritos = array_map(fn (EstadoMatricula $estado) => $estado->value, EstadoMatricula::queCuentanComoInscritos());

        return Grupo::query()
            // Del docente solo se carga el nombre: el reporte no debe tocar su correo ni su documento.
            ->with(['modulo:id,nombre', 'cohorte:id,nombre,fecha_inicio,fecha_fin', 'docente:id,nombres,apellidos', 'aula:id,nombre,capacidad', 'horarios'])
            ->withCount(['inscripciones as inscritos' => fn (Builder $inscripciones) => $inscripciones
                ->whereHas('matricula', fn (Builder $matricula) => $matricula->whereIn('estado', $estadosInscritos))])
            ->when($filtros['estado'] ?? null, fn (Builder $q, string $estado) => $q->where('estado', $estado))
            ->when($filtros['tipo'] ?? null, fn (Builder $q, string $tipo) => $tipo === 'suelto' ? $q->whereNull('cohorte_id') : $q->whereNotNull('cohorte_id'))
            ->when($filtros['modalidad'] ?? null, fn (Builder $q, string $modalidad) => $q->where('modalidad', $modalidad))
            ->when($filtros['cohorte_id'] ?? null, fn (Builder $q, string $cohorte) => $q->where('cohorte_id', $cohorte))
            ->when($filtros['docente_id'] ?? null, fn (Builder $q, string $id) => $q->where('docente_id', $id))
            ->when($filtros['modulo_id'] ?? null, fn (Builder $q, string $id) => $q->where('modulo_id', $id))
            ->when($filtros['aula_id'] ?? null, fn (Builder $q, string $id) => $q->where('aula_id', $id))
            // El período efectivo del grupo se solapa con el rango; ambos extremos incluidos.
            ->queSolapaCon($filtros['desde'] ?? null, $filtros['hasta'] ?? null)
            ->ordenadoPorPeriodo('desc')
            ->orderBy('nombre')
            ->orderBy('id')
            ->get();
    }

    /** Sin cupo, luego cancelado (sin indicador), luego alcanza o no alcanza. */
    private function indicador(Grupo $grupo): ?string
    {
        $cupo = (int) ($grupo->cupo_minimo ?? 0);

        return match (true) {
            $cupo <= 0 => self::SIN_CUPO,
            $grupo->estado === EstadoPlanificacion::Cancelado => null,
            (int) $grupo->inscritos >= $cupo => self::ALCANZA,
            default => self::NO_ALCANZA,
        };
    }

    private function describirFiltros(array $filtros): array
    {
        $fecha = fn (?string $valor) => $valor ? Carbon::createFromFormat('Y-m-d', $valor)->format('d/m/Y') : 'Todos';

        $docente = isset($filtros['docente_id']) ? User::find($filtros['docente_id']) : null;

        return [
            ['etiqueta' => 'Estado del grupo', 'valor' => isset($filtros['estado']) ? EstadoPlanificacion::from($filtros['estado'])->label() : 'Todos'],
            ['etiqueta' => 'Tipo', 'valor' => self::TIPOS[$filtros['tipo'] ?? ''] ?? 'Todos'],
            ['etiqueta' => 'Modalidad', 'valor' => Modalidad::tryFrom($filtros['modalidad'] ?? '')?->label() ?? 'Todas'],
            ['etiqueta' => 'Edición', 'valor' => isset($filtros['cohorte_id']) ? Cohorte::find($filtros['cohorte_id'])?->nombre ?? 'Todas' : 'Todas'],
            ['etiqueta' => 'Período desde', 'valor' => $fecha($filtros['desde'] ?? null)],
            ['etiqueta' => 'Período hasta', 'valor' => $fecha($filtros['hasta'] ?? null)],
            ['etiqueta' => 'Orden', 'valor' => self::ORDENES[$filtros['orden'] ?? ''] ?? 'Fecha'],
            ['etiqueta' => 'Docente', 'valor' => $docente ? trim("{$docente->nombres} {$docente->apellidos}") : 'Todos'],
            ['etiqueta' => 'Módulo', 'valor' => isset($filtros['modulo_id']) ? Modulo::find($filtros['modulo_id'])?->nombre ?? 'Todos' : 'Todos'],
            ['etiqueta' => 'Aula', 'valor' => isset($filtros['aula_id']) ? Aula::find($filtros['aula_id'])?->nombre ?? 'Todas' : 'Todas'],
        ];
    }
}
