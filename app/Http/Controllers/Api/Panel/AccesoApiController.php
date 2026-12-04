<?php

namespace App\Http\Controllers\Api\Panel;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AccesoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AccesoApiController extends Controller
{
    public function __construct(private readonly AccesoService $acceso) {}

    public function olvide(Request $request): JsonResponse
    {
        $this->acceso->pedir($request->validate(['correo' => ['required', 'email']], [], ['correo' => 'correo electrónico'])['correo']);

        return response()->json(['mensaje' => 'Si el correo corresponde a una cuenta activa, enviamos un enlace. Revisa tu bandeja.']);
    }

    public function definir(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'correo' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'max:'.config('limites.usuarios.password'), 'confirmed'],
        ], [], ['password' => 'contraseña']);

        if (! $this->acceso->definirContrasena($datos['correo'], $datos['token'], $datos['password'])) {
            throw ValidationException::withMessages(['token' => 'El enlace ya no sirve. Pide uno nuevo.']);
        }

        return response()->json(['mensaje' => 'Contraseña creada. Ya puedes iniciar sesión.']);
    }

    public function reenviar(User $usuario): JsonResponse
    {
        if (! $usuario->estaActivo()) {
            return response()->json(['message' => 'La cuenta está inactiva: actívala antes de enviar el enlace.'], 422);
        }

        if (! $this->acceso->enviarEnlace($usuario)) {
            return response()->json(['message' => 'No se pudo enviar el correo. Inténtalo de nuevo más tarde.'], 502);
        }

        return response()->json(['mensaje' => 'Enlace de acceso enviado a '.$usuario->email.'.']);
    }
}
