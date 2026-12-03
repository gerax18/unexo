<?php

namespace App\Http\Controllers\Api\Panel;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClienteCrmResource;
use App\Services\ClienteCrmService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ClienteCrmPanelApiController extends Controller
{
    public function index(Request $request, ClienteCrmService $servicio): AnonymousResourceCollection
    {
        return ClienteCrmResource::collection($servicio->listar($request->only(['estado', 'q'])))
            ->additional(['estados' => $servicio->estados()]);
    }
}
