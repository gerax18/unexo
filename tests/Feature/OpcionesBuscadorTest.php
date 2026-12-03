<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Cohorte;
use App\Models\Modulo;
use App\Models\Programa;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Spec 023, RF-09 a RF-11: las listas largas se buscan en el servidor. */
class OpcionesBuscadorTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['rol' => Rol::Administrador, 'estado' => 'activo']);
    }

    private function estudiante(string $nombres, string $apellidos, string $estado = 'activo'): User
    {
        return User::factory()->create(['rol' => Rol::Estudiante, 'estado' => $estado, 'nombres' => $nombres, 'apellidos' => $apellidos]);
    }

    public function test_encuentra_a_un_estudiante_que_queda_fuera_de_los_primeros_cien(): void
    {
        foreach (range(1, 120) as $n) {
            $this->estudiante('Alumno', sprintf('Aaa %03d', $n));
        }
        $ultimo = $this->estudiante('Zoila', 'Zurita Paz');
        $this->estudiante('Zoila', 'Zurita Inactiva', 'inactivo');

        $this->actingAs($this->admin())->getJson('/api/panel/opciones/estudiantes?q=zoila+zurita')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $ultimo->id)
            ->assertJsonPath('data.0.nombre', $ultimo->nombre_completo);

        $this->getJson("/api/panel/opciones/estudiantes?id={$ultimo->id}")->assertJsonPath('data.0.id', $ultimo->id);
        $this->getJson('/api/panel/opciones/estudiantes?q=nadie')->assertJsonCount(0, 'data');
    }

    public function test_la_busqueda_de_modulos_respeta_la_edicion_y_el_plan(): void
    {
        $programa = Programa::create(['codigo' => 'P', 'nombre' => 'Datos', 'version' => '1.0']);
        $dentro = Modulo::create(['codigo' => 'M1', 'nombre' => 'Redes uno']);
        $fuera = Modulo::create(['codigo' => 'M2', 'nombre' => 'Redes dos']);
        $programa->modulos()->attach($dentro->id, ['orden' => 1]);
        $edicion = Cohorte::create(['programa_id' => $programa->id, 'nombre' => 'Edición 1', 'fecha_inicio' => today(), 'fecha_fin' => today()->addMonth(), 'estado' => 'programado']);
        $this->actingAs($this->admin());

        $this->getJson("/api/panel/opciones/modulos?q=redes&cohorte_id={$edicion->id}")
            ->assertJsonPath('data.*.id', [$dentro->id]);
        $this->getJson("/api/panel/opciones/modulos?q=redes&sin_programa={$programa->id}")
            ->assertJsonPath('data.*.id', [$fuera->id]);
        $this->getJson('/api/panel/opciones/cohortes?q=datos')
            ->assertJsonPath('data.0.modulo_ids', [$dentro->id])
            ->assertJsonPath('data.0.programa', 'Datos');

        foreach (['docentes', 'programas', 'grupos_sueltos', 'aulas'] as $tipo) {
            $this->getJson("/api/panel/opciones/$tipo?q=a")->assertOk();
        }
    }

    public function test_solo_el_administrador_y_solo_listas_conocidas(): void
    {
        $this->actingAs($this->admin())->getJson('/api/panel/opciones/usuarios')->assertNotFound();

        $docente = User::factory()->create(['rol' => Rol::Docente, 'estado' => 'activo']);
        $this->actingAs($docente)->getJson('/api/panel/opciones/estudiantes?q=a')->assertForbidden();
    }
}
