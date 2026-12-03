<?php

namespace App\Http\Resources;

use App\Models\ClienteCrm;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ClienteCrm */
class ClienteCrmResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'documento' => $this->id_externo_crm,
            'nombre' => trim($this->nombres.' '.$this->apellidos),
            'email' => $this->email,
            'telefono' => $this->telefono,
            'estado' => $this->estado,
            'origen' => $this->origen,
            'profesion' => $this->profesion,
            'ubicacion' => $this->ubicacion,
            'fecha_registro' => $this->fecha_registro?->toDateString(),
            'es_estudiante' => $this->estudiante !== null,
        ];
    }
}
