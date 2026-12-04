<?php

namespace App\Http\Requests\Concerns;

use Illuminate\Support\Str;

/** Para armar las listas de cada filtro según lo elegido en las demás (025 RF-19). */
trait LeeFiltroElegido
{
    private function elegido(string $campo): ?string
    {
        $valor = $this->input($campo);

        return is_string($valor) && Str::isUuid($valor) ? $valor : null;
    }
}
