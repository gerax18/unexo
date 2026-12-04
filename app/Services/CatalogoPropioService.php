<?php

namespace App\Services;

use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Enums\Rol;
use App\Models\Cohorte;
use App\Models\Grupo;
use App\Models\Matricula;
use App\Models\Modulo;
use App\Models\Programa;
use App\Models\User;
use App\Support\ConsultaTexto;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Catálogo del Docente y del Estudiante (spec 026): solo lo suyo, esté o no abierto a nuevas
 * inscripciones. Nada ajeno sale de aquí.
 */
class CatalogoPropioService
{
    /** Orden en que se prefiere mostrar una edición o un grupo: lo actual, lo que viene, lo pasado. */
    private const ORDEN_DE_FASE = ['en-curso' => 0, 'por-iniciar' => 1, 'finalizado' => 2, 'cancelado' => 3];

    private const ETIQUETA_DE_FASE = ['en-curso' => 'En curso', 'por-iniciar' => 'Programado', 'finalizado' => 'Finalizado', 'cancelado' => 'Cancelado'];

    /** @return array{programas: array, modulos: array, hay_propios: bool} */
    public function para(User $usuario, string $busqueda = ''): array
    {
        [$grupos, $matriculas] = $this->gruposYMatriculas($usuario);

        // Ediciones propias: las de sus grupos y, si es estudiante, las de sus matrículas.
        $ediciones = $grupos->pluck('cohorte')->merge($matriculas->pluck('cohorte'))->filter()->unique('id');
        $sueltos = $grupos->whereNull('cohorte_id');
        $propios = $grupos->pluck('modulo_id')->unique();
        $pendientes = $this->pendientesDePago($matriculas);

        $programas = $this->buscar(Programa::whereIn('id', $ediciones->pluck('programa_id')->unique()), $busqueda)
            ->with('modulos')->orderBy('nombre')->orderBy('id')->get();
        $modulos = $this->buscar(Modulo::whereIn('id', $sueltos->pluck('modulo_id')->unique()), $busqueda)
            ->orderBy('nombre')->orderBy('id')->get();

        return [
            'programas' => $programas->map(fn (Programa $programa) => $this->programa(
                $programa,
                $ediciones->where('programa_id', $programa->id),
                $propios,
                $pendientes['programas']->contains($programa->id),
            ))->values()->all(),
            'modulos' => $modulos->map(fn (Modulo $modulo) => $this->modulo(
                $modulo,
                $sueltos->where('modulo_id', $modulo->id),
                $pendientes['modulos']->contains($modulo->id),
            ))->values()->all(),
            'hay_propios' => $ediciones->isNotEmpty() || $sueltos->isNotEmpty(),
        ];
    }

    /** @return array{Collection, Collection} sus grupos y, si es estudiante, sus matrículas no retiradas */
    public function gruposYMatriculas(User $usuario): array
    {
        return $usuario->rol === Rol::Docente
            ? [$this->gruposDelDocente($usuario), collect()]
            : $this->delEstudiante($usuario);
    }

    /** Lo actual primero, luego lo que viene y lo pasado. */
    public function ordenar(Collection $grupos): Collection
    {
        return $grupos->sortBy(fn (Grupo $g) => [self::ORDEN_DE_FASE[$g->fase], $g->periodo_inicio?->getTimestamp()])->values();
    }

    private function gruposDelDocente(User $docente): Collection
    {
        return Grupo::where('docente_id', $docente->id)
            ->where('estado', '!=', EstadoPlanificacion::Cancelado->value)
            ->with('cohorte')
            ->get();
    }

    /** @return array{Collection, Collection} grupos y matrículas no retiradas */
    private function delEstudiante(User $estudiante): array
    {
        $matriculas = Matricula::where('estudiante_id', $estudiante->id)
            ->where('estado', '!=', EstadoMatricula::Retirado->value)
            ->with(['cohorte', 'inscripciones.grupo.cohorte'])
            ->get();

        return [$matriculas->flatMap->inscripciones->pluck('grupo')->filter()->unique('id')->values(), $matriculas];
    }

    /** Programas y módulos sueltos que solo tienen matrículas pendientes de pago. */
    public function pendientesDePago(Collection $matriculas): array
    {
        $claves = fn (Collection $lista) => [
            'programas' => $lista->toBase()->map(fn (Matricula $m) => $m->cohorte?->programa_id)->filter()->unique(),
            'modulos' => $lista->toBase()->flatMap->inscripciones->pluck('grupo')->filter()->whereNull('cohorte_id')->pluck('modulo_id')->unique(),
        ];
        [$pendientes, $activas] = $matriculas->partition(fn (Matricula $m) => $m->estado === EstadoMatricula::Pendiente);
        [$deben, $pagados] = [$claves($pendientes), $claves($activas)];

        return [
            'programas' => $deben['programas']->diff($pagados['programas']),
            'modulos' => $deben['modulos']->diff($pagados['modulos']),
        ];
    }

    private function buscar(Builder $consulta, string $busqueda): Builder
    {
        return $consulta->when($busqueda !== '', fn (Builder $q) => $q->where(function ($b) use ($busqueda) {
            ConsultaTexto::dondeContiene($b, 'nombre', $busqueda);
            ConsultaTexto::dondeContiene($b, 'codigo', $busqueda, true);
            ConsultaTexto::dondeContiene($b, 'descripcion', $busqueda, true);
        }));
    }

    private function programa(Programa $programa, Collection $ediciones, Collection $propios, bool $pendiente): array
    {
        return [
            'id' => $programa->id,
            'codigo' => $programa->codigo,
            'nombre' => $programa->nombre,
            'version' => $programa->version,
            'descripcion' => $programa->descripcion,
            'precio' => $programa->precio !== null ? (float) $programa->precio : null,
            'imagen_portada_url' => $programa->imagen_portada_url,
            'duracion_total_horas' => (int) $programa->modulos->sum('duracion_horas'),
            'pendiente_pago' => $pendiente,
            'modulos' => $programa->modulos->map(fn (Modulo $m) => [
                'id' => $m->id,
                'nombre' => $m->nombre,
                'duracion_horas' => $m->duracion_horas,
                'propio' => $propios->contains($m->id),
            ])->values()->all(),
            'ediciones' => $this->ediciones($ediciones),
        ];
    }

    /** Sus ediciones con el estado actual, la vigente primero. */
    public function ediciones(Collection $ediciones): array
    {
        return $ediciones
            ->map(function (Cohorte $edicion): array {
                // La fase se calcula por las fechas, igual que en "Mis cursos".
                $fase = (new Grupo(['estado' => $edicion->estado]))->setRelation('cohorte', $edicion)->forceFill(['cohorte_id' => $edicion->id])->fase;

                return [
                    'id' => $edicion->id,
                    'nombre' => $edicion->nombre,
                    'fase' => $fase,
                    'estado_label' => self::ETIQUETA_DE_FASE[$fase],
                    'fecha_inicio' => $edicion->fecha_inicio?->format('Y-m-d'),
                    'fecha_fin' => $edicion->fecha_fin?->format('Y-m-d'),
                ];
            })
            ->sortBy(fn (array $e) => [self::ORDEN_DE_FASE[$e['fase']], $e['fecha_inicio']])
            ->values()->all();
    }

    private function modulo(Modulo $modulo, Collection $grupos, bool $pendiente): array
    {
        return [
            'id' => $modulo->id,
            'codigo' => $modulo->codigo,
            'nombre' => $modulo->nombre,
            'descripcion' => $modulo->descripcion,
            'duracion_horas' => $modulo->duracion_horas,
            'pdf_temario_url' => $modulo->pdf_temario_url,
            'pendiente_pago' => $pendiente,
            // Los programas que contienen el módulo no son suyos: no se nombran.
            'programas' => [],
            'grupos_sueltos' => $this->ordenar($grupos)
                ->map(fn (Grupo $g) => [
                    'id' => $g->id,
                    'nombre' => $g->nombre,
                    'modalidad_label' => $g->modalidad?->label(),
                    'estado_label' => self::ETIQUETA_DE_FASE[$g->fase],
                    'periodo_inicio' => $g->periodo_inicio?->format('Y-m-d'),
                ])->values()->all(),
        ];
    }
}
