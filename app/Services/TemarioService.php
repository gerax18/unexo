<?php

namespace App\Services;

use App\Enums\EstadoPlanificacion;
use App\Enums\Rol;
use App\Models\Matricula;
use App\Models\Modulo;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

/** Temario de un módulo: un archivo privado o un enlace, nunca ambos (spec 028). */
class TemarioService
{
    private const CARPETA = 'temarios';

    public function __construct(private readonly CatalogoPropioService $propio) {}

    /** Guarda el módulo. Sin archivo, enlace ni pedido de quitar, el temario no cambia (028 RF-06). */
    public function guardar(Modulo $modulo, array $datos, ?UploadedFile $archivo = null, bool $quitar = false): Modulo
    {
        $anterior = $modulo->temario_archivo;

        if ($archivo) {
            $ruta = $archivo->store(self::CARPETA);

            if ($ruta === false) {
                throw ValidationException::withMessages(['temario' => 'No se pudo subir el temario. Inténtalo de nuevo.']);
            }

            $datos['temario_archivo'] = $ruta;
            $datos['pdf_temario_url'] = null;
        } elseif (filled($datos['pdf_temario_url'] ?? null)) {
            $datos['temario_archivo'] = null;
        } elseif ($quitar) {
            $datos['temario_archivo'] = null;
            $datos['pdf_temario_url'] = null;
        }

        try {
            $modulo->fill($datos)->save();
        } catch (Throwable $e) {
            if ($archivo) {
                Storage::delete($datos['temario_archivo']);
            }

            throw $e;
        }

        // El anterior se borra solo cuando el cambio ya quedó guardado (028 RF-07).
        if ($anterior && $anterior !== $modulo->temario_archivo) {
            Storage::delete($anterior);
        }

        return $modulo;
    }

    /** El Docente, solo en los módulos que dicta; un grupo cancelado no cuenta (028 RF-10). */
    public function puedeEditar(Modulo $modulo, User $usuario): bool
    {
        return match ($usuario->rol) {
            Rol::Administrador => true,
            Rol::Docente => $modulo->grupos()
                ->where('docente_id', $usuario->id)
                ->where('estado', '!=', EstadoPlanificacion::Cancelado->value)
                ->exists(),
            default => false,
        };
    }

    /** Lo abre quien ve el módulo en su catálogo: suelto o dentro de un programa propio (028 RF-09). */
    public function puedeAbrir(Modulo $modulo, User $usuario): bool
    {
        if ($usuario->rol === Rol::Administrador) {
            return true;
        }

        [$grupos, $matriculas] = $this->propio->gruposYMatriculas($usuario);

        if ($grupos->contains('modulo_id', $modulo->id)) {
            return true;
        }

        $programas = $grupos->pluck('cohorte')
            ->merge($matriculas->map(fn (Matricula $m) => $m->cohorte))
            ->filter()
            ->pluck('programa_id');

        return $modulo->programas()->whereIn('programas.id', $programas->unique()->values())->exists();
    }
}
