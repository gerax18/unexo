<?php

namespace App\Services;

use App\Http\Requests\FiltrosReporteEstudiantesCrmRequest;
use App\Models\ClienteCrm;
use App\Support\Reporte;
use Illuminate\Support\Carbon;

/** Reporte de solo lectura de lo recibido del CRM. Nunca lee documento, correo ni teléfono (025 RNF-01). */
class ReporteEstudiantesCrmService
{
    /** @param array{ciudad?: string, profesion?: string, origen?: string, estado?: string, desde?: string, hasta?: string} $filtros ya validados */
    public function generar(array $filtros = []): Reporte
    {
        $generadoEn = Reporte::ahora();

        $consulta = ClienteCrm::query()
            ->select(['id', 'nombres', 'apellidos', 'ubicacion', 'profesion', 'origen', 'estado', 'fecha_registro'])
            ->when($filtros['desde'] ?? null, fn ($q, $desde) => $q->whereDate('fecha_registro', '>=', $desde))
            ->when($filtros['hasta'] ?? null, fn ($q, $hasta) => $q->whereDate('fecha_registro', '<=', $hasta));
        foreach (FiltrosReporteEstudiantesCrmRequest::COLUMNAS as $filtro => $columna) {
            if (isset($filtros[$filtro])) {
                $consulta->where($columna, $filtros[$filtro]);
            }
        }
        $clientes = $consulta->orderBy('apellidos')->orderBy('nombres')->orderBy('id')->get();
        $total = $clientes->count();

        $fecha = fn (?string $valor) => $valor ? Carbon::createFromFormat('Y-m-d', $valor)->format('d/m/Y') : 'Todas';

        return new Reporte(
            titulo: 'Reporte de estudiantes del CRM',
            archivo: 'estudiantes-crm',
            generadoEn: $generadoEn,
            filtros: [
                ['etiqueta' => 'Ciudad', 'valor' => $filtros['ciudad'] ?? 'Todas'],
                ['etiqueta' => 'Profesión', 'valor' => $filtros['profesion'] ?? 'Todas'],
                ['etiqueta' => 'Cómo llegó', 'valor' => $filtros['origen'] ?? 'Todos'],
                ['etiqueta' => 'Estado', 'valor' => $filtros['estado'] ?? 'Todos'],
                ['etiqueta' => 'Registrado desde', 'valor' => $fecha($filtros['desde'] ?? null)],
                ['etiqueta' => 'Registrado hasta', 'valor' => $fecha($filtros['hasta'] ?? null)],
            ],
            totales: [['etiqueta' => 'Total de estudiantes', 'valor' => $total]],
            secciones: $total === 0 ? [] : [[
                'titulo' => 'Estudiantes del CRM',
                'columnas' => array_map(
                    fn (string $titulo) => ['titulo' => $titulo, 'tipo' => $titulo === 'Fecha de registro' ? 'fecha' : 'texto'],
                    ['Nombre completo', 'Ciudad', 'Profesión', 'Cómo llegó', 'Estado', 'Fecha de registro'],
                ),
                'filas' => $clientes->map(fn (ClienteCrm $cliente) => [
                    trim("{$cliente->nombres} {$cliente->apellidos}"),
                    $cliente->ubicacion,
                    $cliente->profesion,
                    $cliente->origen,
                    $cliente->estado,
                    $cliente->fecha_registro,
                ])->all(),
            ]],
            sinDatos: $total === 0,
            horizontal: true,
        );
    }
}
