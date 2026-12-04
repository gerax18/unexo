<?php

namespace App\Services;

use App\Enums\EstadoMatricula;
use App\Enums\OrigenMatricula;
use App\Models\Cohorte;
use App\Models\Matricula;
use App\Models\Modulo;
use App\Models\Programa;
use App\Models\User;
use App\Support\Reporte;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/** Reporte de solo lectura: lista de matrículas según los filtros, sin datos de contacto (024 RF-07). */
class ReporteMatriculasService
{
    public const SALDOS = ['con' => 'Con saldo pendiente', 'al_dia' => 'Al día'];

    /** Estados de un pago que todavía se debe (los mismos de PagoService::saldoPendiente). */
    private const POR_PAGAR = ['pendiente', 'requiere_accion', 'procesando'];

    /** @param array{desde?: string, hasta?: string, programa_id?: string, cohorte_id?: string, estado?: string, origen?: string, modulo_id?: string, saldo?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();
        $matriculas = $this->matriculas($filtros);
        $total = $matriculas->count();

        return new Reporte(
            titulo: 'Reporte de matrículas',
            archivo: 'matriculas',
            generadoEn: $generadoEn,
            filtros: $this->describirFiltros($filtros),
            totales: [['etiqueta' => 'Total de matrículas', 'valor' => $total]],
            secciones: $total === 0 ? [] : [$this->listado($matriculas)],
            sinDatos: $total === 0,
            horizontal: true,
        );
    }

    private function matriculas(array $filtros): Collection
    {
        $estudiante = fn (string $columna) => User::select($columna)->whereColumn('users.id', 'matriculas.estudiante_id');

        return Matricula::query()
            ->with(['estudiante:id,nombres,apellidos', 'cohorte:id,programa_id,nombre', 'cohorte.programa:id,nombre',
                'inscripciones.grupo:id,nombre,modulo_id', 'inscripciones.grupo.modulo:id,nombre'])
            ->withCount('transacciones')
            ->withSum(['transacciones as saldo' => fn ($q) => $q->whereIn('estado', self::POR_PAGAR)], 'monto')
            ->when($filtros['modulo_id'] ?? null, fn ($q, $id) => $q->whereHas('inscripciones.grupo', fn ($g) => $g->where('modulo_id', $id)))
            // "Al día" es quien tiene pagos registrados y ninguno por pagar.
            ->when($filtros['saldo'] ?? null, fn ($q, $saldo) => $saldo === 'con'
                ? $q->whereHas('transacciones', fn ($t) => $t->whereIn('estado', self::POR_PAGAR))
                : $q->whereHas('transacciones')->whereDoesntHave('transacciones', fn ($t) => $t->whereIn('estado', self::POR_PAGAR)))
            ->when($filtros['desde'] ?? null, fn ($q, $desde) => $q->whereDate('fecha_matricula', '>=', $desde))
            ->when($filtros['hasta'] ?? null, fn ($q, $hasta) => $q->whereDate('fecha_matricula', '<=', $hasta))
            ->when($filtros['cohorte_id'] ?? null, fn ($q, $id) => $q->where('cohorte_id', $id))
            ->when($filtros['programa_id'] ?? null, fn ($q, $id) => $q->whereIn('cohorte_id', Cohorte::select('id')->where('programa_id', $id)))
            ->when($filtros['estado'] ?? null, fn ($q, $estado) => $q->where('estado', $estado))
            ->when($filtros['origen'] ?? null, fn ($q, $origen) => $q->where('origen', $origen))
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
                ['titulo' => 'Edición', 'tipo' => 'texto'],
                ['titulo' => 'Estado', 'tipo' => 'texto'],
                ['titulo' => 'Origen', 'tipo' => 'texto'],
                ['titulo' => 'Fecha de matrícula', 'tipo' => 'fecha'],
                ['titulo' => 'Fecha de retiro', 'tipo' => 'fecha'],
                ['titulo' => 'Módulo', 'tipo' => 'texto'],
                ['titulo' => 'Grupo', 'tipo' => 'texto'],
                ['titulo' => 'Saldo pendiente (Bs)', 'tipo' => 'monto'],
            ],
            'filas' => $matriculas->map(fn (Matricula $matricula) => [
                trim("{$matricula->estudiante->nombres} {$matricula->estudiante->apellidos}"),
                $matricula->cohorte?->programa?->nombre,
                $matricula->cohorte?->nombre ?? 'Sin cohorte',
                $matricula->estado->label(),
                $matricula->origen->label(),
                $matricula->fecha_matricula,
                $matricula->fecha_retiro,
                // Módulo y grupo van en el mismo orden para que se correspondan.
                $this->unir($matricula, fn ($grupo) => $grupo->modulo?->nombre),
                $this->unir($matricula, fn ($grupo) => $grupo->nombre),
                $matricula->transacciones_count ? round((float) $matricula->saldo, 2) : null,
            ])->all(),
        ];
    }

    private function unir(Matricula $matricula, callable $dato): ?string
    {
        $grupos = $matricula->inscripciones->pluck('grupo')->filter()
            ->sortBy(fn ($grupo) => [$grupo->modulo?->nombre, $grupo->nombre]);

        return $grupos->map($dato)->implode(', ') ?: null;
    }

    private function describirFiltros(array $filtros): array
    {
        $fecha = fn (?string $valor) => $valor ? Carbon::createFromFormat('Y-m-d', $valor)->format('d/m/Y') : 'Todas';

        return [
            ['etiqueta' => 'Programa', 'valor' => isset($filtros['programa_id']) ? Programa::find($filtros['programa_id'])?->nombre ?? 'Todos' : 'Todos'],
            ['etiqueta' => 'Edición', 'valor' => isset($filtros['cohorte_id']) ? Cohorte::find($filtros['cohorte_id'])?->nombre ?? 'Todas' : 'Todas'],
            ['etiqueta' => 'Estado', 'valor' => EstadoMatricula::tryFrom($filtros['estado'] ?? '')?->label() ?? 'Todos'],
            ['etiqueta' => 'Origen', 'valor' => OrigenMatricula::tryFrom($filtros['origen'] ?? '')?->label() ?? 'Todos'],
            ['etiqueta' => 'Fecha de matrícula desde', 'valor' => $fecha($filtros['desde'] ?? null)],
            ['etiqueta' => 'Fecha de matrícula hasta', 'valor' => $fecha($filtros['hasta'] ?? null)],
            ['etiqueta' => 'Módulo', 'valor' => isset($filtros['modulo_id']) ? Modulo::find($filtros['modulo_id'])?->nombre ?? 'Todos' : 'Todos'],
            ['etiqueta' => 'Saldo', 'valor' => self::SALDOS[$filtros['saldo'] ?? ''] ?? 'Todos'],
        ];
    }
}
