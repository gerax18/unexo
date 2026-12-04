<?php

namespace App\Services;

use App\Models\Modulo;
use App\Support\OrdenLista;
use App\Support\TamanoPagina;
use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Models\Cohorte;
use App\Models\Grupo;
use App\Support\ConsultaTexto;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * Listados de ediciones y grupos con sus filtros. Los comparten el panel Blade
 * y la API del panel, para que los dos filtren y ordenen igual.
 */
class PlanificacionConsultaService
{
    /**
     * @param  array{estado?: ?string, q?: ?string}  $filtros
     */
    public function cohortes(array $filtros): LengthAwarePaginator
    {
        $estado = EstadoPlanificacion::tryFrom((string) ($filtros['estado'] ?? ''));
        $busqueda = trim((string) ($filtros['q'] ?? ''));

        $consulta = Cohorte::with('programa')
            ->withCount(['grupos', 'matriculas'])
            ->when($estado, fn ($q, $e) => $q->where('estado', $e->value))
            ->when($busqueda !== '', fn ($q) => $q->where(function ($b) use ($busqueda) {
                ConsultaTexto::dondeContiene($b, 'nombre', $busqueda);
                $b->orWhereHas('programa', fn ($p) => ConsultaTexto::dondeContiene($p, 'nombre', $busqueda));
            }));

        return OrdenLista::aplicar($consulta, ['nombre'])->paginate(TamanoPagina::elegido());
    }

    /**
     * @param  array{estado?: ?string, tipo?: ?string, q?: ?string}  $filtros
     */
    public function grupos(array $filtros): LengthAwarePaginator
    {
        $estado = EstadoPlanificacion::tryFrom((string) ($filtros['estado'] ?? ''));
        $tipo = $filtros['tipo'] ?? null;
        $busqueda = trim((string) ($filtros['q'] ?? ''));
        $estadosInscritos = array_map(fn (EstadoMatricula $e) => $e->value, EstadoMatricula::queCuentanComoInscritos());

        $consulta = Grupo::with(['modulo', 'docente', 'aula', 'cohorte.programa', 'horarios'])
            ->withCount(['inscripciones as inscritos_count' => fn ($q) => $q->whereHas(
                'matricula',
                fn ($m) => $m->whereIn('estado', $estadosInscritos),
            )])
            ->when($tipo === 'suelto', fn ($q) => $q->whereNull('cohorte_id'))
            ->when($tipo === 'cohorte', fn ($q) => $q->whereNotNull('cohorte_id'))
            ->when($estado, fn ($q, $e) => $q->where('estado', $e->value))
            ->when($busqueda !== '', fn ($q) => $q->where(function ($b) use ($busqueda) {
                ConsultaTexto::dondeContiene($b, 'nombre', $busqueda);
                $b->orWhereHas('modulo', fn ($m) => ConsultaTexto::dondeContiene($m, 'nombre', $busqueda));
            }));

        // La lista de grupos se identifica por el módulo; «Grupo 1» se repite.
        $modulo = Modulo::select('nombre')->whereColumn('modulos.id', 'grupos.modulo_id');

        return OrdenLista::aplicar($consulta, [$modulo, 'nombre'])->paginate(TamanoPagina::elegido());
    }
}
