<?php

namespace Tests\Feature;

use App\Enums\EstadoComercial;
use App\Enums\EstadoMatricula;
use App\Enums\Rol;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 027: detalle de un programa o módulo del catálogo. */
class CatalogoDetalleTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private const ENLACE = 'https://meet.example.com/demo-clase';

    private function alumno(): User
    {
        return User::factory()->create(['rol' => Rol::Estudiante]);
    }

    private function detalle(User $usuario, string $tipo, string $id): TestResponse
    {
        return $this->actingAs($usuario)->getJson("/api/panel/catalogo-publico/{$tipo}/{$id}");
    }

    /** Programa de 3 módulos con una edición vigente y un grupo en el primero. */
    private function escenario(array $grupo = []): array
    {
        $this->travelTo('2026-06-15');
        $programa = $this->programa(nombre: 'DEMO Programa');
        $modulos = [$this->modulo(nombre: 'DEMO Uno'), $this->modulo(nombre: 'DEMO Dos'), $this->modulo(nombre: 'DEMO Tres')];
        $modulos[0]->update(['descripcion' => 'DEMO descripción', 'prerrequisito' => 'DEMO previo', 'duracion_horas' => 24]);
        $programa->modulos()->attach([$modulos[1]->id => ['orden' => 2], $modulos[0]->id => ['orden' => 1], $modulos[2]->id => ['orden' => 3]]);
        $edicion = $this->cohorte($programa, 'DEMO Edición');
        $edicion->update(['fecha_inicio' => '2026-06-01', 'fecha_fin' => '2026-07-30']);
        $suGrupo = $this->grupo($grupo + [
            'cohorte' => $edicion,
            'modulo_id' => $modulos[0]->id,
            'nombre' => 'DEMO G1',
            'enlace_videoconferencia' => self::ENLACE,
        ]);

        return [$programa, $modulos, $edicion, $suGrupo];
    }

    // RF-10, RF-11, RF-12, CA-04
    public function test_el_administrador_ve_el_programa_con_sus_modulos_en_orden(): void
    {
        [$programa] = $this->escenario();

        $respuesta = $this->detalle($this->admin(), 'programas', $programa->id)->assertOk();

        $this->assertSame('DEMO Programa', $respuesta->json('nombre'));
        $this->assertSame(['DEMO Uno', 'DEMO Dos', 'DEMO Tres'], array_column($respuesta->json('modulos'), 'nombre'));
        $this->assertSame('DEMO descripción', $respuesta->json('modulos.0.descripcion'));
        $this->assertSame('DEMO previo', $respuesta->json('modulos.0.prerrequisito'));
        $this->assertSame(['DEMO Edición'], array_column($respuesta->json('ediciones'), 'nombre'));
        // El Administrador consulta los grupos de un programa en "Grupos".
        $this->assertSame([[], [], []], array_column($respuesta->json('modulos'), 'grupos'));
    }

    // RF-13, RF-14, CA-05
    public function test_el_docente_ve_su_grupo_solo_en_los_modulos_que_dicta(): void
    {
        $docente = $this->docente();
        [$programa] = $this->escenario(['docente_id' => $docente->id]);

        $respuesta = $this->detalle($docente, 'programas', $programa->id)->assertOk();

        $this->assertSame([true, false, false], array_column($respuesta->json('modulos'), 'propio'));
        $this->assertSame('DEMO G1', $respuesta->json('modulos.0.grupos.0.nombre'));
        $this->assertSame(self::ENLACE, $respuesta->json('modulos.0.grupos.0.enlace_videoconferencia'));
        $this->assertSame([], $respuesta->json('modulos.1.grupos'));
    }

    // RF-14, CA-06
    public function test_el_estudiante_ve_el_enlace_solo_con_la_matricula_activa(): void
    {
        [$programa, , $edicion, $grupo] = $this->escenario();
        $alumno = $this->alumno();
        $matricula = $this->matricula(['estudiante_id' => $alumno->id, 'cohorte' => $edicion, 'estado' => EstadoMatricula::Pendiente]);
        $this->inscribir($matricula, $grupo);

        $pendiente = $this->detalle($alumno, 'programas', $programa->id)->assertOk();
        $this->assertTrue($pendiente->json('pendiente_pago'));
        $this->assertSame('DEMO G1', $pendiente->json('modulos.0.grupos.0.nombre'));
        $this->assertStringNotContainsString('demo-clase', $pendiente->getContent());

        $matricula->update(['estado' => EstadoMatricula::Activo]);
        $this->assertSame(self::ENLACE, $this->detalle($alumno, 'programas', $programa->id)->json('modulos.0.grupos.0.enlace_videoconferencia'));
    }

    // RF-18, CA-07 y caso borde "no existe"
    public function test_lo_ajeno_se_niega_sin_datos_y_lo_inexistente_se_avisa(): void
    {
        [$programa, $modulos] = $this->escenario();

        foreach ([$this->alumno(), $this->docente()] as $ajeno) {
            foreach (['programas' => $programa->id, 'modulos' => $modulos[0]->id] as $tipo => $id) {
                $respuesta = $this->detalle($ajeno, $tipo, $id)->assertForbidden();
                $this->assertStringNotContainsString('DEMO', $respuesta->getContent());
            }
        }

        $this->detalle($this->admin(), 'programas', '00000000-0000-0000-0000-000000000000')->assertNotFound();
    }

    // RF-18: retirado no da acceso
    public function test_la_matricula_retirada_no_da_acceso(): void
    {
        [$programa, , $edicion] = $this->escenario();
        $alumno = $this->alumno();
        $this->matricula(['estudiante_id' => $alumno->id, 'cohorte' => $edicion, 'estado' => EstadoMatricula::Retirado]);

        $this->detalle($alumno, 'programas', $programa->id)->assertForbidden();
    }

    // RF-12, RF-16
    public function test_el_detalle_del_modulo_suelto_trae_grupos_segun_el_rol(): void
    {
        $this->travelTo('2026-06-15');
        $modulo = $this->modulo(EstadoComercial::Abierto, 'DEMO Suelto');
        $docente = $this->docente();
        $this->grupo(['modulo_id' => $modulo->id, 'docente_id' => $docente->id, 'nombre' => 'DEMO Mío']);
        $this->grupo(['modulo_id' => $modulo->id, 'nombre' => 'DEMO Otro']);

        $mio = $this->detalle($docente, 'modulos', $modulo->id)->assertOk();
        $this->assertSame(['DEMO Mío'], array_column($mio->json('grupos'), 'nombre'));
        $this->assertStringNotContainsString('DEMO Otro', $mio->getContent());

        $todos = $this->detalle($this->admin(), 'modulos', $modulo->id)->assertOk();
        $this->assertEqualsCanonicalizing(['DEMO Mío', 'DEMO Otro'], array_column($todos->json('grupos'), 'nombre'));
    }
}
