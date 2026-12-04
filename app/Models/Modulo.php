<?php

namespace App\Models;

use App\Enums\EstadoComercial;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Modulo extends Model
{
    use HasUuids;

    protected $table = 'modulos';

    protected $fillable = [
        'codigo',
        'nombre',
        'duracion_horas',
        'precio',
        'estado_comercial',
        'descripcion',
        'prerrequisito',
        'pdf_temario_url',
        'temario_archivo',
    ];

    protected function casts(): array
    {
        return [
            'estado_comercial' => EstadoComercial::class,
            'precio' => 'decimal:2',
        ];
    }

    // Todo módulo es libre: se puede tomar suelto o dentro de un programa. El CRM ve los que están abiertos.
    public function scopeVisibleParaCrm(Builder $consulta): Builder
    {
        return $consulta->where('estado_comercial', EstadoComercial::Abierto->value);
    }

    /** Dirección con la que se abre el temario: el archivo subido o el enlace indicado (028 RF-08). */
    public function temarioUrl(): ?string
    {
        return $this->temario_archivo ? url("/api/panel/modulos/{$this->id}/temario") : $this->pdf_temario_url;
    }

    public function programas(): BelongsToMany
    {
        return $this->belongsToMany(Programa::class, 'programa_modulo')->withPivot('orden');
    }

    public function grupos(): HasMany
    {
        return $this->hasMany(Grupo::class);
    }
}
