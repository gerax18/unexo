<?php

namespace App\Http\Requests;

use App\Enums\EstadoComercial;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreModuloRequest extends FormRequest
{
    public const REGLAS_DE_TEMARIO = ['bail', 'file', 'mimes:pdf', 'max:5120'];

    public const MENSAJES_DE_TEMARIO = [
        'temario.required' => 'Elige el archivo del temario.',
        'temario.file' => 'El temario debe ser un archivo PDF.',
        'temario.mimes' => 'El temario debe ser un archivo PDF.',
        'temario.max' => 'El temario no puede pesar más de 5 MB.',
        'temario.uploaded' => 'No se pudo subir el temario. Revisa que no pese más de 5 MB e inténtalo de nuevo.',
    ];

    public function authorize(): bool
    {
        return true; // el acceso lo controla el middleware rol: en routes/web.php
    }

    public function rules(): array
    {
        return [
            'codigo' => ['required', 'string', 'max:'.config('limites.modulos.codigo'), Rule::unique('modulos', 'codigo')],
            'nombre' => ['required', 'string', 'max:'.config('limites.modulos.nombre')],
            'duracion_horas' => ['nullable', 'integer', 'min:1', 'max:'.config('limites.modulos.duracion_horas')],
            'precio' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'estado_comercial' => ['required', Rule::enum(EstadoComercial::class)],
            'descripcion' => ['nullable', 'string'],
            'prerrequisito' => ['nullable', 'string', 'max:'.config('limites.modulos.prerrequisito')],
            'pdf_temario_url' => ['nullable', 'url', 'max:255', Rule::prohibitedIf(fn () => $this->hasFile('temario'))],
            'temario' => ['nullable', ...self::REGLAS_DE_TEMARIO],
            'quitar_temario' => ['nullable', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return self::MENSAJES_DE_TEMARIO + [
            'pdf_temario_url.prohibited' => 'Elige un archivo o un enlace, no ambos.',
            'prerrequisito.max' => 'El prerrequisito no puede tener más de :max caracteres.',
        ];
    }
}
