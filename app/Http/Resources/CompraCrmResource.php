<?php

namespace App\Http\Resources;

use App\Models\CompraCrm;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CompraCrm */
class CompraCrmResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'estudiante' => [
                'id' => $this->estudiante->id,
                'nombre' => $this->estudiante->nombre_completo,
                'email' => $this->estudiante->email,
            ],
            'modulo' => ['codigo' => $this->modulo->codigo, 'nombre' => $this->modulo->nombre],
            'programa' => $this->programa?->nombre,
            'precio_acordado' => $this->precio_acordado,
            'fecha' => $this->created_at->toDateString(),
            'orden' => $this->orden_numero === null ? null : [
                'numero' => $this->orden_numero,
                'total' => $this->orden_total,
                'pagado' => $this->orden_pagado,
                'saldo' => $this->orden_saldo,
            ],
        ];
    }
}
