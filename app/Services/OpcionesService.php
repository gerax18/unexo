<?php

namespace App\Services;

use App\Enums\EstadoPlanificacion;
use App\Enums\Rol;
use App\Http\Resources\ModuloPanelResource;
use App\Models\Aula;
use App\Models\Cohorte;
use App\Models\Grupo;
use App\Models\Modulo;
use App\Models\Programa;
use App\Models\User;
use App\Support\ConsultaTexto;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/** Búsqueda de las listas desplegables largas de los formularios. */
class OpcionesService
{
    public const TIPOS = ['estudiantes', 'docentes', 'modulos', 'programas', 'cohortes', 'grupos_sueltos', 'aulas'];

    /** Devuelve las opciones con la misma forma que usan los formularios al abrirse. */
    public function buscar(string $tipo, array $filtros): Collection
    {
        return match ($tipo) {
            'estudiantes' => $this->filtrar($this->activos(Rol::Estudiante), $filtros, ['nombres', 'apellidos', 'email'])
                ->orderBy('apellidos')->get()
                ->map(fn (User $e) => ['id' => $e->id, 'nombre' => $e->nombre_completo, 'email' => $e->email]),
            'docentes' => $this->docentes($filtros),
            'modulos' => $this->modulos($filtros),
            'programas' => $this->filtrar(Programa::query(), $filtros, ['codigo', 'nombre'])
                ->orderBy('nombre')->get(['id', 'nombre', 'version'])->toBase(),
            'cohortes' => $this->cohortes($filtros),
            'grupos_sueltos' => $this->filtrar(Grupo::whereNull('cohorte_id')->with('modulo'), $filtros, ['nombre'], 'modulo', ['nombre'])
                ->orderBy('fecha_inicio')->get()
                ->map(fn (Grupo $g) => ['id' => $g->id, 'nombre' => $g->nombre, 'modulo' => $g->modulo?->nombre]),
            'aulas' => $this->filtrar(Aula::query(), $filtros, ['nombre'])
                ->orderBy('nombre')->get(['id', 'nombre', 'capacidad'])->toBase(),
        };
    }

    private function activos(Rol $rol): Builder
    {
        return User::where('rol', $rol->value)->where('estado', 'activo');
    }

    private function docentes(array $filtros): Collection
    {
        $vigentes = [EstadoPlanificacion::Programado->value, EstadoPlanificacion::EnCurso->value];

        return $this->filtrar($this->activos(Rol::Docente), $filtros, ['nombres', 'apellidos'])
            ->withCount(['gruposComoDocente as grupos_activos_count' => fn ($q) => $q->whereIn('estado', $vigentes)])
            ->orderBy('apellidos')->get()
            ->map(fn (User $d) => [
                'id' => $d->id,
                'nombre' => $d->nombre_completo,
                'grupos_activos_count' => (int) $d->grupos_activos_count,
            ]);
    }

    private function modulos(array $filtros): Collection
    {
        $edicion = $this->uuid($filtros, 'cohorte_id');
        $delPlan = $edicion
            ? Cohorte::with('programa.modulos')->find($edicion)?->programa?->modulos?->pluck('id')
            : null;
        $programa = $this->uuid($filtros, 'sin_programa');

        $consulta = Modulo::query()
            ->when($delPlan?->isNotEmpty(), fn ($q) => $q->whereIn('id', $delPlan))
            ->when($programa, fn ($q) => $q->whereDoesntHave('programas', fn ($p) => $p->where('programas.id', $programa)));

        return $this->filtrar($consulta, $filtros, ['codigo', 'nombre'])
            ->orderBy('nombre')->get()
            ->map(fn (Modulo $m) => (new ModuloPanelResource($m))->resolve());
    }

    private function cohortes(array $filtros): Collection
    {
        return $this->filtrar(Cohorte::with('programa.modulos')->withCount('grupos'), $filtros, ['nombre'], 'programa', ['nombre'])
            ->orderByDesc('fecha_inicio')->get()
            ->map(fn (Cohorte $c) => [
                'id' => $c->id,
                'nombre' => $c->nombre,
                'programa_id' => $c->programa_id,
                'programa' => $c->programa?->nombre,
                'modulo_ids' => $c->programa?->modulos?->pluck('id')->values()->all() ?? [],
                'grupos' => $c->grupos_count,
            ]);
    }

    /** Cada palabra escrita debe aparecer en alguna columna: así "ana rojas" encuentra a Ana Rojas. */
    private function filtrar(Builder $consulta, array $filtros, array $columnas, ?string $relacion = null, array $delRelacionado = []): Builder
    {
        $id = $this->uuid($filtros, 'id');
        if ($id) {
            return $consulta->whereKey($id);
        }

        $palabras = preg_split('/\s+/', Str::limit(trim((string) ($filtros['q'] ?? '')), 100, ''), -1, PREG_SPLIT_NO_EMPTY);

        foreach (array_slice($palabras, 0, 6) as $palabra) {
            $consulta->where(function (Builder $grupo) use ($palabra, $columnas, $relacion, $delRelacionado) {
                foreach ($columnas as $columna) {
                    ConsultaTexto::dondeContiene($grupo, $columna, $palabra, true);
                }
                if ($relacion) {
                    $grupo->orWhereHas($relacion, fn (Builder $r) => $r->where(function (Builder $o) use ($palabra, $delRelacionado) {
                        foreach ($delRelacionado as $columna) {
                            ConsultaTexto::dondeContiene($o, $columna, $palabra, true);
                        }
                    }));
                }
            });
        }

        return $consulta->limit(config('limites.opciones_select'));
    }

    private function uuid(array $filtros, string $campo): ?string
    {
        $valor = $filtros[$campo] ?? null;

        return is_string($valor) && Str::isUuid($valor) ? $valor : null;
    }
}
