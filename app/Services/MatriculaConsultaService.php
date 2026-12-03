<?php

namespace App\Services;

use App\Models\User;
use App\Support\OrdenLista;
use App\Support\TamanoPagina;
use App\Enums\EstadoMatricula;
use App\Models\CompraCrm;
use App\Models\Matricula;
use App\Support\ConsultaTexto;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

/**
 * Listado de matrículas con filtros. Lo comparten el panel Blade y la API.
 */
class MatriculaConsultaService
{
    /**
     * @param  array{estado?: ?string, origen?: ?string, q?: ?string}  $filtros
     */
    public function listar(array $filtros): LengthAwarePaginator
    {
        $estado = EstadoMatricula::tryFrom((string) ($filtros['estado'] ?? ''));
        $origen = $filtros['origen'] ?? null;
        $busqueda = trim((string) ($filtros['q'] ?? ''));

        $consulta = Matricula::with(['estudiante', 'cohorte.programa'])
            ->withCount('inscripciones')
            ->when($estado, fn ($q, $e) => $q->where('estado', $e->value))
            ->when(in_array($origen, ['manual', 'crm'], true), fn ($q) => $q->where('origen', $origen))
            ->when($busqueda !== '', fn ($q) => $q->whereHas('estudiante', function ($u) use ($busqueda) {
                ConsultaTexto::dondeContiene($u, 'nombres', $busqueda);
                ConsultaTexto::dondeContiene($u, 'apellidos', $busqueda, true);
                ConsultaTexto::dondeContiene($u, 'email', $busqueda, true);
            }));

        $estudiante = fn (string $columna) => User::select($columna)->whereColumn('users.id', 'matriculas.estudiante_id');

        return OrdenLista::aplicar($consulta, [$estudiante('apellidos'), $estudiante('nombres')])
            ->paginate(TamanoPagina::elegido());
    }

    /** Compras del CRM de los módulos que cubre esta matrícula, para ver su saldo. */
    public function comprasDeMatricula(Matricula $matricula): Collection
    {
        return CompraCrm::with(['estudiante', 'modulo', 'programa'])
            ->where('estudiante_id', $matricula->estudiante_id)
            ->whereIn('modulo_id', $matricula->inscripciones()->join('grupos', 'grupos.id', '=', 'inscripciones_grupo.grupo_id')->select('grupos.modulo_id'))
            ->orderBy('referencia')
            ->get();
    }

    /** Compras del CRM cuyo módulo el estudiante aún no tiene en una matrícula vigente. */
    public function comprasPendientes(): LengthAwarePaginator
    {
        return CompraCrm::with(['estudiante', 'modulo', 'programa'])
            ->whereNotExists(fn ($q) => $q->selectRaw('1')
                ->from('matriculas')
                ->join('inscripciones_grupo', 'inscripciones_grupo.matricula_id', '=', 'matriculas.id')
                ->join('grupos', 'grupos.id', '=', 'inscripciones_grupo.grupo_id')
                ->whereColumn('matriculas.estudiante_id', 'compras_crm.estudiante_id')
                ->whereColumn('grupos.modulo_id', 'compras_crm.modulo_id')
                ->whereIn('matriculas.estado', array_column(EstadoMatricula::queCuentanComoInscritos(), 'value')))
            ->orderBy('created_at')
            ->orderBy('referencia')
            ->paginate(TamanoPagina::elegido());
    }
}
