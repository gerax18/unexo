<?php

namespace App\Services;

use App\Enums\EstadoUsuario;
use App\Enums\Rol;
use App\Models\Bitacora;
use App\Models\User;
use App\Support\Reporte;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;

/** Reporte de solo lectura: padrón de usuarios. Nunca lee documento, correo ni teléfono (018 RF-56). */
class ReporteUsuariosService
{
    /** @param array{rol?: string, estado?: string, desde?: string, hasta?: string, sin_acceso_desde?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();
        $total = $this->consulta($filtros)->count();
        $fecha = fn (?string $valor) => $valor ? Carbon::createFromFormat('Y-m-d', $valor)->format('d/m/Y') : 'Todos';

        return new Reporte(
            titulo: 'Reporte de usuarios',
            archivo: 'usuarios',
            generadoEn: $generadoEn,
            filtros: [
                ['etiqueta' => 'Rol', 'valor' => Rol::tryFrom($filtros['rol'] ?? '')?->label() ?? 'Todos'],
                ['etiqueta' => 'Estado', 'valor' => EstadoUsuario::tryFrom($filtros['estado'] ?? '')?->label() ?? 'Todos'],
                ['etiqueta' => 'Registrado desde', 'valor' => $fecha($filtros['desde'] ?? null)],
                ['etiqueta' => 'Registrado hasta', 'valor' => $fecha($filtros['hasta'] ?? null)],
                ['etiqueta' => 'Sin ingresar desde', 'valor' => $fecha($filtros['sin_acceso_desde'] ?? null)],
            ],
            totales: [['etiqueta' => 'Total de usuarios', 'valor' => $total]],
            secciones: $total === 0 ? [] : [$this->listado($filtros)],
            sinDatos: $total === 0,
        );
    }

    private function consulta(array $filtros): Builder
    {
        $consulta = User::query()->toBase();
        foreach (['rol', 'estado'] as $columna) {
            if (isset($filtros[$columna])) {
                $consulta->where($columna, $filtros[$columna]);
            }
        }

        return $consulta
            ->when($filtros['desde'] ?? null, fn (Builder $q, string $desde) => $q->whereDate('created_at', '>=', $desde))
            ->when($filtros['hasta'] ?? null, fn (Builder $q, string $hasta) => $q->whereDate('created_at', '<=', $hasta))
            ->when($filtros['sin_acceso_desde'] ?? null, fn (Builder $q, string $desde) => $q->whereNotExists(
                $this->accesos()->whereColumn('bitacora.user_id', 'users.id')->whereDate('bitacora.created_at', '>=', $desde),
            ));
    }

    /** Inicios de sesión correctos registrados en la bitácora. */
    private function accesos(): Builder
    {
        return Bitacora::query()->toBase()->where('bitacora.evento', 'login_exitoso');
    }

    private function listado(array $filtros): array
    {
        $filas = $this->consulta($filtros)
            ->select(['id', 'rol', 'nombres', 'apellidos', 'estado', 'created_at'])
            ->selectSub($this->accesos()->whereColumn('bitacora.user_id', 'users.id')->selectRaw('max(bitacora.created_at)'), 'ultimo_acceso')
            ->orderByRaw('case rol when ? then 0 when ? then 1 else 2 end', [Rol::Administrador->value, Rol::Docente->value])
            ->orderBy('apellidos')
            ->orderBy('nombres')
            ->orderBy('id')
            ->get()
            ->map(fn ($usuario) => [
                trim("{$usuario->nombres} {$usuario->apellidos}"),
                Rol::from($usuario->rol)->label(),
                EstadoUsuario::from($usuario->estado)->label(),
                $usuario->created_at ? Carbon::parse($usuario->created_at) : null,
                $usuario->ultimo_acceso ? Carbon::parse($usuario->ultimo_acceso) : 'Nunca',
            ])
            ->all();

        return [
            'titulo' => 'Listado de usuarios',
            'columnas' => [
                ['titulo' => 'Nombre', 'tipo' => 'texto'],
                ['titulo' => 'Rol', 'tipo' => 'texto'],
                ['titulo' => 'Estado', 'tipo' => 'texto'],
                ['titulo' => 'Fecha de registro', 'tipo' => 'fecha'],
                ['titulo' => 'Último acceso', 'tipo' => 'fecha'],
            ],
            'filas' => $filas,
        ];
    }
}
