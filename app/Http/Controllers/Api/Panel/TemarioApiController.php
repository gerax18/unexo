<?php

namespace App\Http\Controllers\Api\Panel;

use App\Http\Controllers\Controller;
use App\Http\Requests\TemarioRequest;
use App\Models\Modulo;
use App\Services\TemarioService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TemarioApiController extends Controller
{
    public function __construct(private readonly TemarioService $temarios) {}

    public function ver(Request $request, Modulo $modulo): StreamedResponse
    {
        abort_unless($this->temarios->puedeAbrir($modulo, $request->user()), 403, 'No tienes acceso a este módulo.');
        abort_unless($modulo->temario_archivo && Storage::exists($modulo->temario_archivo), 404, 'El temario no está disponible.');

        return Storage::response($modulo->temario_archivo, 'temario-'.Str::slug($modulo->codigo).'.pdf', [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function subir(TemarioRequest $request, Modulo $modulo): JsonResponse
    {
        $this->temarios->guardar($modulo, [], $request->file('temario'));

        return response()->json(['mensaje' => 'Temario guardado.']);
    }

    public function quitar(Request $request, Modulo $modulo): JsonResponse
    {
        abort_unless($this->temarios->puedeEditar($modulo, $request->user()), 403, 'No puedes cambiar el temario de este módulo.');

        $this->temarios->guardar($modulo, [], quitar: true);

        return response()->json(['mensaje' => 'Temario quitado.']);
    }
}
