<?php

namespace App\Http\Requests;

use App\Services\TemarioService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Http\FormRequest;

/** Subida del temario desde el detalle del catálogo (spec 028). */
class TemarioRequest extends FormRequest
{
    public function authorize(TemarioService $temarios): bool
    {
        return $temarios->puedeEditar($this->route('modulo'), $this->user());
    }

    protected function failedAuthorization(): void
    {
        throw new AuthorizationException('No puedes cambiar el temario de este módulo.');
    }

    public function rules(): array
    {
        return ['temario' => ['required', ...StoreModuloRequest::REGLAS_DE_TEMARIO]];
    }

    public function messages(): array
    {
        return StoreModuloRequest::MENSAJES_DE_TEMARIO;
    }
}
