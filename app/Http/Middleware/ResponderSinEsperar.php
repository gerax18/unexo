<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Para rutas que dejan trabajo diferido (un correo): al declarar la longitud, quien llama
 * da la respuesta por completa aunque PHP siga trabajando, también sin PHP-FPM.
 */
class ResponderSinEsperar
{
    public function handle(Request $request, Closure $next): Response
    {
        $respuesta = $next($request);
        $respuesta->headers->set('Content-Length', (string) strlen((string) $respuesta->getContent()));
        $respuesta->headers->set('Connection', 'close');

        return $respuesta;
    }
}
