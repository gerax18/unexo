<?php

namespace App\Services;

use App\Enums\EstadoUsuario;
use App\Enums\Rol;
use App\Models\User;
use App\Support\Reporte;
use Illuminate\Database\Query\Builder;

/** Reporte de solo lectura: padrón de usuarios. Nunca lee documento, correo ni teléfono (018 RF-56). */
class ReporteUsuariosService
{
    /** @param array{rol?: string, estado?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();
        $total = $this->consulta($filtros)->count();

        return new Reporte(
            titulo: 'Reporte de usuarios',
            archivo: 'usuarios',
            generadoEn: $generadoEn,
            filtros: [
                ['etiqueta' => 'Rol', 'valor' => Rol::tryFrom($filtros['rol'] ?? '')?->label() ?? 'Todos'],
                ['etiqueta' => 'Estado', 'valor' => EstadoUsuario::tryFrom($filtros['estado'] ?? '')?->label() ?? 'Todos'],
            ],
            totales: [['etiqueta' => 'Total de usuarios', 'valor' => $total]],
            secciones: $total === 0 ? [] : [
                $this->desglose($filtros, $total, 'Usuarios por rol', 'Rol', 'rol', Rol::cases()),
                $this->desglose($filtros, $total, 'Usuarios por estado', 'Estado', 'estado', EstadoUsuario::cases()),
                $this->listado($filtros),
            ],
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

        return $consulta;
    }

    /** @param array<int, Rol|EstadoUsuario> $casos */
    private function desglose(array $filtros, int $total, string $titulo, string $primera, string $columna, array $casos): array
    {
        $cantidades = $this->consulta($filtros)
            ->selectRaw("$columna as clave, count(*) as cantidad")
            ->groupBy($columna)
            ->pluck('cantidad', 'clave');

        return [
            'titulo' => $titulo,
            'columnas' => [
                ['titulo' => $primera, 'tipo' => 'texto'],
                ['titulo' => 'Cantidad', 'tipo' => 'entero'],
                ['titulo' => 'Porcentaje', 'tipo' => 'porcentaje'],
            ],
            'filas' => array_map(function (Rol|EstadoUsuario $caso) use ($cantidades, $total) {
                $cantidad = (int) ($cantidades[$caso->value] ?? 0);

                return [$caso->label(), $cantidad, Reporte::porcentaje($cantidad, $total)];
            }, $casos),
        ];
    }

    private function listado(array $filtros): array
    {
        $filas = $this->consulta($filtros)
            ->select(['id', 'rol', 'nombres', 'apellidos', 'estado'])
            ->orderByRaw('case rol when ? then 0 when ? then 1 else 2 end', [Rol::Administrador->value, Rol::Docente->value])
            ->orderBy('apellidos')
            ->orderBy('nombres')
            ->orderBy('id')
            ->get()
            ->map(fn ($usuario) => [
                trim("{$usuario->nombres} {$usuario->apellidos}"),
                Rol::from($usuario->rol)->label(),
                EstadoUsuario::from($usuario->estado)->label(),
            ])
            ->all();

        return [
            'titulo' => 'Listado de usuarios',
            'columnas' => [
                ['titulo' => 'Nombre', 'tipo' => 'texto'],
                ['titulo' => 'Rol', 'tipo' => 'texto'],
                ['titulo' => 'Estado', 'tipo' => 'texto'],
            ],
            'filas' => $filas,
        ];
    }
}
