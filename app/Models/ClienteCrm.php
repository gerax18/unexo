<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Prospecto captado por el CRM. Es de solo lectura en el SIS y no tiene cuenta de acceso. */
class ClienteCrm extends Model
{
    use HasUuids;

    protected $table = 'clientes_crm';

    protected $fillable = [
        'id_externo_crm', 'nombres', 'apellidos', 'email', 'telefono', 'estado',
        'origen', 'profesion', 'ubicacion', 'fecha_registro',
    ];

    protected function casts(): array
    {
        return ['fecha_registro' => 'date'];
    }

    public function estudiante(): BelongsTo
    {
        return $this->belongsTo(User::class, 'id_externo_crm', 'id_externo_crm');
    }
}
