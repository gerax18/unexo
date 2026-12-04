<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Módulo que el estudiante compró en el CRM y el Administrador todavía debe matricular. */
class CompraCrm extends Model
{
    use HasUuids;

    protected $table = 'compras_crm';

    protected $fillable = [
        'estudiante_id', 'modulo_id', 'programa_id', 'referencia', 'precio_acordado',
        'orden_numero', 'orden_total', 'orden_pagado', 'orden_saldo',
    ];

    protected function casts(): array
    {
        return [
            'precio_acordado' => 'float',
            'orden_total' => 'float',
            'orden_pagado' => 'float',
            'orden_saldo' => 'float',
        ];
    }

    public function estudiante(): BelongsTo
    {
        return $this->belongsTo(User::class, 'estudiante_id');
    }

    public function modulo(): BelongsTo
    {
        return $this->belongsTo(Modulo::class);
    }

    public function programa(): BelongsTo
    {
        return $this->belongsTo(Programa::class);
    }
}
