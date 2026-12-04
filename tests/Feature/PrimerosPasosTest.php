<?php

namespace Tests\Feature;

use App\Models\Aula;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 030: pasos cumplidos de la guía del Administrador. */
class PrimerosPasosTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private function pasos(?User $usuario = null): ?array
    {
        return $this->actingAs($usuario ?? $this->admin())->getJson('/api/panel/inicio')->assertOk()->json('primeros_pasos');
    }

    private function aula(): Aula
    {
        return Aula::create(['nombre' => 'DEMO Aula', 'capacidad' => 20]);
    }

    // RF-01, RF-02, CA-01
    public function test_cada_paso_se_cumple_con_lo_registrado(): void
    {
        $vacio = ['equipo' => false, 'modulos' => false, 'programa' => false, 'edicion' => false, 'matriculas' => false];
        $this->assertSame($vacio, $this->pasos());

        $docente = $this->docente();
        $this->assertFalse($this->pasos()['equipo'], 'Falta el aula.');
        $this->aula();
        $this->assertSame(['equipo' => true] + $vacio, $this->pasos());

        // CA-02
        $modulo = $this->modulo();
        $this->assertTrue($this->pasos()['modulos']);

        $programa = $this->programa();
        $this->assertFalse($this->pasos()['programa'], 'El programa no tiene módulos.');
        $programa->modulos()->attach($modulo->id, ['orden' => 1]);
        $this->assertTrue($this->pasos()['programa']);

        $edicion = $this->cohorte($programa);
        $this->assertFalse($this->pasos()['edicion'], 'La edición no tiene grupos.');
        $grupo = $this->grupo(['cohorte' => $edicion, 'modulo_id' => $modulo->id, 'docente_id' => $docente->id]);
        $this->assertTrue($this->pasos()['edicion']);

        $matricula = $this->matricula(['cohorte' => $edicion]);
        $this->assertTrue($this->pasos()['matriculas']);

        // Caso borde: si deja de existir, el paso vuelve a pendiente.
        $matricula->delete();
        $grupo->delete();
        $this->assertFalse($this->pasos()['matriculas']);
        $this->assertFalse($this->pasos()['edicion']);
    }

    // CA-06
    public function test_el_docente_y_el_estudiante_no_reciben_los_pasos(): void
    {
        $this->assertNull($this->pasos($this->docente()));
        $this->assertNull($this->pasos(User::factory()->create()));
    }
}
