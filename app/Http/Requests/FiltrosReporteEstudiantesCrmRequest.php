<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use App\Models\ClienteCrm;

/** Filtros del reporte "Estudiantes del CRM" (025 RF-11): las opciones son las que envió el CRM. */
class FiltrosReporteEstudiantesCrmRequest extends FiltrosReporteRequest
{
    use ValidaRangoDeFechas;

    /** Filtro => columna de la que salen sus opciones. */
    public const COLUMNAS = ['ciudad' => 'ubicacion', 'profesion' => 'profesion', 'origen' => 'origen', 'estado' => 'estado'];

    private const LISTAS = ['ciudad' => 'ciudades', 'profesion' => 'profesiones', 'origen' => 'origenes', 'estado' => 'estados'];

    /** Solo existe en el panel, donde un filtro inválido responde 422 sin pasar por una vista. */
    protected function vistaPantalla(): string
    {
        return '';
    }

    public function rules(): array
    {
        $reglas = array_map(fn (string $columna) => ['bail', 'nullable', 'string', "exists:clientes_crm,{$columna}"], self::COLUMNAS);

        return $reglas + [
            'desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'hasta' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
        ];
    }

    public function messages(): array
    {
        $propios = [];
        foreach (array_keys(self::COLUMNAS) as $filtro) {
            $propios["{$filtro}.string"] = self::MENSAJE_OPCION;
            $propios["{$filtro}.exists"] = self::MENSAJE_OPCION;
        }

        return $propios + parent::messages();
    }

    /** Cada lista se limita por lo elegido en las otras (025 RF-19); "estado" son botones fijos. */
    public function datosFormulario(): array
    {
        $elegido = fn (string $filtro) => is_string($valor = $this->input($filtro)) && $valor !== '' ? $valor : null;
        $relacionados = array_diff_key(self::COLUMNAS, ['estado' => null]);

        $opciones = [];
        foreach (self::COLUMNAS as $filtro => $columna) {
            $consulta = ClienteCrm::whereNotNull($columna);
            if (isset($relacionados[$filtro])) {
                foreach (array_diff_key($relacionados, [$filtro => null]) as $otro => $suColumna) {
                    if ($valor = $elegido($otro)) {
                        $consulta->where($suColumna, $valor);
                    }
                }
            }
            // Lo ya elegido se conserva aunque la combinación no exista.
            $opciones[self::LISTAS[$filtro]] = $consulta->distinct()->pluck($columna)
                ->push($elegido($filtro))->filter()->unique()->sort()->values()
                ->map(fn (string $valor) => ['value' => $valor, 'label' => $valor])->all();
        }

        return $opciones;
    }
}
