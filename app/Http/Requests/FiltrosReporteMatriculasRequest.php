<?php

namespace App\Http\Requests;

use App\Enums\EstadoMatricula;
use App\Enums\OrigenMatricula;
use App\Http\Requests\Concerns\LeeFiltroElegido;
use App\Http\Requests\Concerns\ValidaRangoDeFechas;
use App\Models\Cohorte;
use App\Models\Modulo;
use App\Models\Programa;
use App\Services\ReporteMatriculasService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\Rule;

class FiltrosReporteMatriculasRequest extends FiltrosReporteRequest
{
    use LeeFiltroElegido;
    use ValidaRangoDeFechas;

    protected function vistaPantalla(): string
    {
        return 'reportes.matriculas';
    }

    public function rules(): array
    {
        return [
            'desde' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'hasta' => ['bail', 'nullable', 'string', 'date_format:Y-m-d'],
            'programa_id' => ['bail', 'nullable', 'uuid', 'exists:programas,id'],
            'cohorte_id' => ['bail', 'nullable', 'uuid', 'exists:cohortes,id'],
            'estado' => ['bail', 'nullable', 'string', Rule::enum(EstadoMatricula::class)],
            'origen' => ['bail', 'nullable', 'string', Rule::enum(OrigenMatricula::class)],
            'modulo_id' => ['bail', 'nullable', 'uuid', 'exists:modulos,id'],
            'saldo' => ['bail', 'nullable', 'string', Rule::in(array_keys(ReporteMatriculasService::SALDOS))],
        ];
    }

    public function datosFormulario(): array
    {
        $programa = $this->elegido('programa_id');
        $cohorte = $this->elegido('cohorte_id');
        $modulo = $this->elegido('modulo_id');
        $conModulo = fn (Builder $q) => $q->whereHas('grupos', fn (Builder $g) => $g->where('modulo_id', $modulo));

        return [
            // Programa, edición y módulo se limitan entre sí (025 RF-19); lo ya elegido se conserva.
            'modulos' => Modulo::where(fn (Builder $q) => $q
                ->whereHas('grupos', fn (Builder $g) => $g
                    ->when($cohorte, fn (Builder $g) => $g->where('cohorte_id', $cohorte))
                    ->when($programa, fn (Builder $g) => $g->whereHas('cohorte', fn (Builder $c) => $c->where('programa_id', $programa))))
                ->orWhere('id', $this->elegido('modulo_id')))
                ->orderBy('nombre')->orderBy('id')->get(['id', 'nombre']),
            'saldos' => array_map(fn (string $valor, string $nombre) => ['value' => $valor, 'label' => $nombre], array_keys(ReporteMatriculasService::SALDOS), ReporteMatriculasService::SALDOS),
            'programas' => Programa::query()
                ->when($modulo, fn (Builder $q) => $q->where(fn (Builder $p) => $p->whereHas('cohortes', $conModulo)->orWhere('id', $programa)))
                ->orderBy('nombre')->orderBy('id')->get(['id', 'codigo', 'nombre']),
            'cohortes' => Cohorte::query()
                ->where(fn (Builder $q) => $q
                    ->where(fn (Builder $c) => $c
                        ->when($programa, fn (Builder $c) => $c->where('programa_id', $programa))
                        ->when($modulo, $conModulo))
                    ->when($cohorte, fn (Builder $c) => $c->orWhere('id', $cohorte)))
                ->with('programa:id,nombre')->orderBy('nombre')->orderBy('id')->get(['id', 'programa_id', 'nombre']),
            'estados' => array_map(fn (EstadoMatricula $e) => ['value' => $e->value, 'label' => $e->label()], EstadoMatricula::cases()),
            'origenes' => array_map(fn (OrigenMatricula $o) => ['value' => $o->value, 'label' => $o->label()], OrigenMatricula::cases()),
        ];
    }
}
