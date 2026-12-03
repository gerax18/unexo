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

    public function datosFormulario(): array
    {
        $opciones = [];
        foreach (self::COLUMNAS as $filtro => $columna) {
            $opciones[self::LISTAS[$filtro]] = ClienteCrm::whereNotNull($columna)->distinct()->orderBy($columna)->pluck($columna)
                ->map(fn (string $valor) => ['value' => $valor, 'label' => $valor])->all();
        }

        return $opciones;
    }
}
