<?php

namespace Tests\Feature;

use App\Enums\EstadoComercial;
use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Enums\Rol;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 026: el docente y el estudiante ven en el catálogo solo lo suyo. */
class CatalogoPropioTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private function alumno(): User
    {
        return User::factory()->create(['rol' => Rol::Estudiante]);
    }

    private function catalogo(User $usuario, string $q = ''): TestResponse
    {
        return $this->actingAs($usuario)->getJson('/api/panel/catalogo-publico?'.http_build_query(['q' => $q]))->assertOk();
    }

    private function nombres(TestResponse $respuesta, string $lista = 'programas'): array
    {
        return array_column($respuesta->json($lista), 'nombre');
    }

    // RF-01, RF-03, RF-06, RF-10, CA-01, CA-03
    public function test_el_estudiante_ve_solo_sus_programas_aunque_esten_cerrados(): void
    {
        $alumno = $this->alumno();
        $mio = $this->programa(EstadoComercial::Cerrado, 'DEMO Mío');
        [$cursado, $otroModulo] = [$this->modulo(nombre: 'DEMO Cursado'), $this->modulo(EstadoComercial::Cerrado, 'DEMO Pendiente de cursar')];
        $mio->modulos()->attach([$cursado->id => ['orden' => 1], $otroModulo->id => ['orden' => 2]]);
        $edicion = $this->cohorte($mio, 'Mi edición');
        $this->cohorte($mio, 'Otra edición');
        $matricula = $this->matricula(['estudiante_id' => $alumno->id, 'cohorte' => $edicion]);
        $this->inscribir($matricula, $this->grupo(['cohorte' => $edicion, 'modulo_id' => $cursado->id]));
        $this->programa(nombre: 'DEMO Ajeno');

        $respuesta = $this->catalogo($alumno);

        $this->assertSame(['DEMO Mío'], $this->nombres($respuesta));
        $this->assertSame(['Mi edición'], array_column($respuesta->json('programas.0.ediciones'), 'nombre'));
        $this->assertSame([true, false], array_column($respuesta->json('programas.0.modulos'), 'propio'));
        $this->assertFalse($respuesta->json('programas.0.pendiente_pago'));
        $this->assertSame([], $respuesta->json('modulos'));
        $this->assertTrue($respuesta->json('hay_propios'));
        $this->assertStringNotContainsString('DEMO Ajeno', $respuesta->getContent());
    }

    // RF-01, RF-04, CA-04
    public function test_el_estudiante_ve_su_modulo_suelto_marca_lo_pendiente_y_no_lo_retirado(): void
    {
        $alumno = $this->alumno();
        $suelto = $this->modulo(nombre: 'DEMO Suelto');
        $this->programa(nombre: 'DEMO Contiene')->modulos()->attach($suelto->id, ['orden' => 1]);
        $pendiente = $this->matricula(['estudiante_id' => $alumno->id, 'estado' => EstadoMatricula::Pendiente]);
        $this->inscribir($pendiente, $this->grupo(['modulo_id' => $suelto->id, 'nombre' => 'DEMO G suelto']));
        $retirada = $this->cohorte($this->programa(nombre: 'DEMO Retirado'), 'R');
        $this->matricula(['estudiante_id' => $alumno->id, 'cohorte' => $retirada, 'estado' => EstadoMatricula::Retirado]);
        $porPagar = $this->cohorte($this->programa(nombre: 'DEMO Por pagar'), 'P');
        $this->matricula(['estudiante_id' => $alumno->id, 'cohorte' => $porPagar, 'estado' => EstadoMatricula::Pendiente]);

        $respuesta = $this->catalogo($alumno);

        $this->assertSame(['DEMO Por pagar'], $this->nombres($respuesta));
        $this->assertTrue($respuesta->json('programas.0.pendiente_pago'));
        $this->assertSame(['DEMO Suelto'], $this->nombres($respuesta, 'modulos'));
        $this->assertTrue($respuesta->json('modulos.0.pendiente_pago'));
        $this->assertSame('DEMO G suelto', $respuesta->json('modulos.0.grupos_sueltos.0.nombre'));
        // No se nombran programas en los que no está.
        $this->assertSame([], $respuesta->json('modulos.0.programas'));
        $this->assertStringNotContainsString('DEMO Retirado', $respuesta->getContent());
    }

    // RF-02, RF-05, RF-06, CA-02, CA-05
    public function test_el_docente_ve_solo_lo_que_dicta(): void
    {
        $docente = $this->docente();
        $programa = $this->programa(nombre: 'DEMO Dicto');
        [$a, $b] = [$this->modulo(nombre: 'DEMO A'), $this->modulo(nombre: 'DEMO B')];
        $programa->modulos()->attach([$a->id => ['orden' => 1], $b->id => ['orden' => 2]]);
        $edicion = $this->cohorte($programa, 'E');
        $this->grupo(['cohorte' => $edicion, 'modulo_id' => $a->id, 'docente_id' => $docente->id]);
        $suelto = $this->modulo(nombre: 'DEMO Suelto mío');
        $this->grupo(['modulo_id' => $suelto->id, 'docente_id' => $docente->id]);
        $cancelado = $this->modulo(nombre: 'DEMO Cancelado');
        $this->grupo(['modulo_id' => $cancelado->id, 'docente_id' => $docente->id, 'estado' => EstadoPlanificacion::Cancelado]);
        $this->grupo(['modulo_id' => $this->modulo(nombre: 'DEMO De otro')->id]);

        $respuesta = $this->catalogo($docente);

        $this->assertSame(['DEMO Dicto'], $this->nombres($respuesta));
        $this->assertSame([true, false], array_column($respuesta->json('programas.0.modulos'), 'propio'));
        $this->assertSame(['DEMO Suelto mío'], $this->nombres($respuesta, 'modulos'));
        $this->assertStringNotContainsString('DEMO De otro', $respuesta->getContent());
        $this->assertStringNotContainsString('DEMO Cancelado', $respuesta->getContent());
    }

    // RF-07
    public function test_la_tarjeta_trae_su_edicion_con_el_estado_actual(): void
    {
        $this->travelTo('2026-06-15');
        $docente = $this->docente();
        $programa = $this->programa();
        foreach (['Pasada' => ['2026-01-01', '2026-02-01'], 'Futura' => ['2026-09-01', '2026-10-01'], 'Actual' => ['2026-06-01', '2026-07-01']] as $nombre => [$inicio, $fin]) {
            $edicion = $this->cohorte($programa, $nombre);
            $edicion->update(['fecha_inicio' => $inicio, 'fecha_fin' => $fin]);
            $this->grupo(['cohorte' => $edicion, 'docente_id' => $docente->id]);
        }

        $ediciones = $this->catalogo($docente)->json('programas.0.ediciones');

        $this->assertSame(['Actual', 'Futura', 'Pasada'], array_column($ediciones, 'nombre'));
        $this->assertSame(['En curso', 'Programado', 'Finalizado'], array_column($ediciones, 'estado_label'));
    }

    // RF-08 y casos borde
    public function test_la_busqueda_es_solo_sobre_lo_propio_y_distingue_sin_nada(): void
    {
        $docente = $this->docente();
        $this->grupo(['modulo_id' => $this->modulo(nombre: 'DEMO Excel')->id, 'docente_id' => $docente->id]);
        $this->programa(nombre: 'DEMO Ajeno');

        $sinCoincidencias = $this->catalogo($docente, 'Ajeno');
        $this->assertSame([[], []], [$sinCoincidencias->json('programas'), $sinCoincidencias->json('modulos')]);
        $this->assertTrue($sinCoincidencias->json('hay_propios'));
        $this->assertSame(['DEMO Excel'], $this->nombres($this->catalogo($docente, 'excel'), 'modulos'));
        $this->assertFalse($this->catalogo($this->alumno())->json('hay_propios'));
    }
}
