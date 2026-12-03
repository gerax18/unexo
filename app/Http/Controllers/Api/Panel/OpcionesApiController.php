<?php

namespace App\Http\Controllers\Api\Panel;

use App\Http\Controllers\Controller;
use App\Services\OpcionesService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OpcionesApiController extends Controller
{
    public function __invoke(Request $request, OpcionesService $opciones, string $tipo): JsonResponse
    {
        return response()->json([
            'data' => $opciones->buscar($tipo, $request->only(['q', 'id', 'cohorte_id', 'sin_programa'])),
        ]);
    }
}
