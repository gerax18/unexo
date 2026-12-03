<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

class AtajosGrupoTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    // 021 RF-07, CA-05: el detalle del grupo dice a qué programa saltar; un módulo suelto no.
    public function test_el_detalle_del_grupo_identifica_el_programa_de_su_edicion(): void
    {
        $cohorte = $this->cohorte();
        $conEdicion = $this->grupo(['cohorte' => $cohorte]);
        $suelto = $this->grupo();
        $this->actingAs($this->admin());

        $this->getJson("/api/panel/grupos/{$conEdicion->id}")->assertOk()
            ->assertJsonFragment(['programa_id' => $cohorte->programa_id]);
        $this->getJson("/api/panel/grupos/{$suelto->id}")->assertOk()->assertDontSee('programa_id');
    }
}
