<?php

namespace App\Services;

use App\Enums\EstadoComercial;
use App\Enums\EstadoPlanificacion;
use App\Enums\Rol;
use App\Http\Resources\GrupoPanelResource;
use App\Models\Cohorte;
use App\Models\Grupo;
use App\Models\Matricula;
use App\Models\Modulo;
use App\Models\Programa;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Detalle de un programa o módulo del catálogo (spec 027). El Administrador ve la oferta;
 * el Docente y el Estudiante, solo lo suyo (027 RF-18).
 */
class CatalogoDetalleService
{
    private const VIGENTES = [EstadoPlanificacion::Programado, EstadoPlanificacion::EnCurso];

    private const DATOS_DE_GRUPO = ['modulo', 'cohorte', 'docente', 'aula', 'horarios'];

    public function __construct(
        private readonly CatalogoPropioService $propio,
        private readonly TemarioService $temarios,
    ) {}

    public function programa(Programa $programa, User $usuario): array
    {
        $esAdmin = $usuario->rol === Rol::Administrador;
        $grupos = collect();
        $pendiente = false;

        if ($esAdmin) {
            $ediciones = $programa->cohortes()->whereIn('estado', self::VIGENTES)->orderBy('fecha_inicio')->get()
                ->map(fn (Cohorte $c) => [
                    'id' => $c->id,
                    'nombre' => $c->nombre,
                    'estado_label' => $c->estado->label(),
                    'fecha_inicio' => $c->fecha_inicio?->format('Y-m-d'),
                ])->all();
            $modulos = $programa->modulos()->where('modulos.estado_comercial', EstadoComercial::Abierto->value)->get();
        } else {
            [$suyos, $matriculas] = $this->propio->gruposYMatriculas($usuario);
            $propias = $suyos->pluck('cohorte')->merge($matriculas->pluck('cohorte'))->filter()
                ->unique('id')->where('programa_id', $programa->id);

            abort_if($propias->isEmpty(), 403, 'No tienes acceso a este programa.');

            $grupos = $this->propios($suyos->whereIn('cohorte_id', $propias->pluck('id')), $usuario, $matriculas);
            $ediciones = $this->propio->ediciones($propias);
            $pendiente = $this->propio->pendientesDePago($matriculas)['programas']->contains($programa->id);
            // El plan se ve completo, con lo suyo señalado (026 RF-06).
            $modulos = $programa->modulos()->get();
        }

        return [
            'id' => $programa->id,
            'codigo' => $programa->codigo,
            'nombre' => $programa->nombre,
            'version' => $programa->version,
            'descripcion' => $programa->descripcion,
            'precio' => $programa->precio !== null ? (float) $programa->precio : null,
            'certificado' => $programa->certificado_otorga?->label(),
            'imagen_portada_url' => $programa->imagen_portada_url,
            'duracion_total_horas' => (int) $modulos->sum('duracion_horas'),
            'pendiente_pago' => $pendiente,
            'ediciones' => $ediciones,
            'modulos' => $modulos->map(function (Modulo $modulo) use ($grupos, $usuario): array {
                $suyos = $grupos->where('modulo_id', $modulo->id)->values();

                return $this->datosDeModulo($modulo, $usuario) + [
                    'propio' => $suyos->isNotEmpty(),
                    'grupos' => $suyos->map(fn (array $g) => $g['recurso'])->all(),
                ];
            })->values()->all(),
        ];
    }

    public function modulo(Modulo $modulo, User $usuario): array
    {
        $pendiente = false;

        if ($usuario->rol === Rol::Administrador) {
            $grupos = $modulo->grupos()->whereNull('cohorte_id')->whereIn('estado', self::VIGENTES)
                ->with(self::DATOS_DE_GRUPO)->orderBy('fecha_inicio')->get()
                ->map(fn (Grupo $g) => new GrupoPanelResource($g));
        } else {
            [$suyos, $matriculas] = $this->propio->gruposYMatriculas($usuario);
            $sueltos = $suyos->whereNull('cohorte_id')->where('modulo_id', $modulo->id);

            abort_if($sueltos->isEmpty(), 403, 'No tienes acceso a este módulo.');

            $grupos = $this->propios($sueltos, $usuario, $matriculas)->pluck('recurso');
            $pendiente = $this->propio->pendientesDePago($matriculas)['modulos']->contains($modulo->id);
        }

        return $this->datosDeModulo($modulo, $usuario) + [
            'pendiente_pago' => $pendiente,
            'grupos' => $grupos->values()->all(),
        ];
    }

    private function datosDeModulo(Modulo $modulo, User $usuario): array
    {
        return [
            'id' => $modulo->id,
            'codigo' => $modulo->codigo,
            'nombre' => $modulo->nombre,
            'descripcion' => $modulo->descripcion,
            'prerrequisito' => $modulo->prerrequisito,
            'duracion_horas' => $modulo->duracion_horas,
            'temario_url' => $modulo->temarioUrl(),
            'tiene_temario' => $modulo->temarioUrl() !== null,
            // El Administrador lo cambia en el formulario del módulo (028 RF-01, RF-03).
            'puede_editar_temario' => $usuario->rol === Rol::Docente && $this->temarios->puedeEditar($modulo, $usuario),
        ];
    }

    /**
     * Grupos propios, el actual primero. El enlace sigue las condiciones de "Mis cursos"
     * y "Mis grupos" (027 RF-14).
     *
     * @return Collection<int, array{modulo_id: string, recurso: GrupoPanelResource}>
     */
    private function propios(Collection $grupos, User $usuario, Collection $matriculas): Collection
    {
        $estadoPorGrupo = $matriculas->toBase()->flatMap(
            fn (Matricula $m) => $m->inscripciones->toBase()->map(fn ($i) => [$i->grupo_id, $m->estado]),
        )->mapWithKeys(fn (array $par) => [$par[0] => $par[1]]);

        return $this->propio->ordenar($grupos)->map(function (Grupo $grupo) use ($usuario, $estadoPorGrupo): array {
            $grupo->loadMissing(self::DATOS_DE_GRUPO);
            $oculto = $usuario->rol === Rol::Estudiante
                && ! MisClasesService::puedeVerEnlace($estadoPorGrupo->get($grupo->id), $grupo);

            return [
                'modulo_id' => $grupo->modulo_id,
                'recurso' => (new GrupoPanelResource($grupo))->additional(['ocultar_videoconferencia' => $oculto]),
            ];
        })->values();
    }
}
