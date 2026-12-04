<?php

namespace App\Services;

use App\Support\OrdenLista;
use App\Models\ClienteCrm;
use App\Support\ConsultaTexto;
use App\Support\TamanoPagina;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class ClienteCrmService
{
    /** @param  list<array<string, mixed>>  $clientes */
    public function recibir(array $clientes): int
    {
        DB::transaction(function () use ($clientes): void {
            foreach ($clientes as $cliente) {
                ClienteCrm::updateOrCreate(['id_externo_crm' => $cliente['id_externo_crm']], $cliente);
            }
        });

        return count($clientes);
    }

    /** @param  array{estado?: ?string, q?: ?string}  $filtros */
    public function listar(array $filtros): LengthAwarePaginator
    {
        $estado = (string) ($filtros['estado'] ?? '');
        $busqueda = trim((string) ($filtros['q'] ?? ''));

        $consulta = ClienteCrm::with('estudiante')
            ->when($estado !== '', fn ($q) => $q->where('estado', $estado))
            ->when($busqueda !== '', fn ($q) => $q->where(function ($c) use ($busqueda) {
                ConsultaTexto::dondeContiene($c, 'nombres', $busqueda);
                ConsultaTexto::dondeContiene($c, 'apellidos', $busqueda, true);
                ConsultaTexto::dondeContiene($c, 'email', $busqueda, true);
                ConsultaTexto::dondeContiene($c, 'id_externo_crm', $busqueda, true);
            }));

        return OrdenLista::aplicar($consulta, ['apellidos', 'nombres'], 'fecha_registro')
            ->paginate(TamanoPagina::elegido());
    }

    /** Estados presentes: los define el CRM, el SIS no los fija. */
    public function estados(): array
    {
        return ClienteCrm::query()->distinct()->orderBy('estado')->pluck('estado')->all();
    }
}
