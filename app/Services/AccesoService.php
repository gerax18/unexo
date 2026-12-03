<?php

namespace App\Services;

use App\Mail\EnlaceAcceso;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Throwable;

/** Enlaces para que cada persona cree su propia contraseña (spec 020). */
class AccesoService
{
    /** Genera un enlace nuevo (anula el anterior) y lo envía. Devuelve false si el correo falló. */
    public function enviarEnlace(User $usuario): bool
    {
        // En uso real, "log" y "array" no entregan nada y "log" dejaría el enlace en los registros.
        if (app()->isProduction() && in_array(config('mail.default'), ['log', 'array'], true)) {
            Log::warning('No hay servidor de correo configurado: el enlace de acceso no se envió.', ['usuario' => $usuario->id]);
            $usuario->forceFill(['acceso_fallo_at' => now()])->save();

            return false;
        }

        try {
            Mail::to($usuario->email)->send(new EnlaceAcceso($usuario, Password::createToken($usuario)));
        } catch (Throwable $e) {
            // Sin el mensaje de la excepción: el enlace nunca debe llegar a los registros.
            Log::warning('No se pudo enviar el enlace de acceso.', ['usuario' => $usuario->id, 'error' => $e::class]);
            $usuario->forceFill(['acceso_fallo_at' => now()])->save();

            return false;
        }

        $usuario->forceFill(['acceso_fallo_at' => null])->save();

        return true;
    }

    /** Pedido desde el inicio de sesión: no revela si la cuenta existe. */
    public function pedir(string $correo): void
    {
        $usuario = User::where('email', $correo)->orWhere('correo_institucional', $correo)->first();

        if ($usuario?->estaActivo()) {
            // Un envío por minuto y por cuenta.
            RateLimiter::attempt('enlace-acceso|'.$usuario->id, 1, fn () => defer(fn () => $this->enviarEnlace($usuario)));
        }
    }

    /** Guarda la contraseña si el enlace sigue vigente; el enlace queda consumido. */
    public function definirContrasena(string $correo, string $token, string $password): bool
    {
        if (! User::where('email', $correo)->where('estado', 'activo')->exists()) {
            return false;
        }

        $estado = Password::reset(
            ['email' => $correo, 'token' => $token, 'password' => $password],
            fn (User $usuario) => $usuario->forceFill(['password' => $password, 'remember_token' => null, 'acceso_fallo_at' => null])->save(),
        );

        return $estado === Password::PASSWORD_RESET;
    }
}
