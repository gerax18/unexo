<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClienteCrmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** El CRM envía aquí sus prospectos, hayan comprado o no (spec 019, RF-12..RF-16). */
class ClienteCrmController extends Controller
{
    public function store(Request $request, ClienteCrmService $servicio): JsonResponse
    {
        $datos = $request->validate([
            'clientes' => ['required', 'array', 'max:200'],
            'clientes.*.id_externo_crm' => ['required', 'string', 'max:60'],
            'clientes.*.nombres' => ['required', 'string', 'max:120'],
            'clientes.*.apellidos' => ['nullable', 'string', 'max:120'],
            'clientes.*.email' => ['nullable', 'email', 'max:255'],
            'clientes.*.telefono' => ['nullable', 'string', 'max:30'],
            'clientes.*.estado' => ['required', 'string', 'max:40'],
            'clientes.*.origen' => ['nullable', 'string', 'max:120'],
            'clientes.*.profesion' => ['nullable', 'string', 'max:120'],
            'clientes.*.ubicacion' => ['nullable', 'string', 'max:120'],
            'clientes.*.fecha_registro' => ['nullable', 'date'],
        ]);

        return response()->json(['recibidos' => $servicio->recibir($datos['clientes'])]);
    }
}
