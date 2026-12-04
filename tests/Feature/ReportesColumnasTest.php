<?php

namespace Tests\Feature;

use App\Enums\EstadoMatricula;
use App\Models\Aula;
use App\Models\Bitacora;
use App\Models\Transaccion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 025: columnas y filtros nuevos de los reportes. */
class ReportesColumnasTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private function reporte(string $slug, array $filtros = []): TestResponse
    {
        return $this->actingAs($this->admin())->getJson("/api/panel/reportes/{$slug}?".http_build_query($filtros));
    }

    /** Cada fila como [título de columna => valor]. */
    private function filas(TestResponse $respuesta): array
    {
        $respuesta->assertOk();
        $titulos = array_column($respuesta->json('secciones.0.columnas') ?? [], 'titulo');

        return array_map(fn (array $fila) => array_combine($titulos, $fila), $respuesta->json('secciones.0.filas') ?? []);
    }

    private function pago(string $matriculaId, float $monto, string $estado): void
    {
        static $n = 0;
        $n++;

        Transaccion::create(['matricula_id' => $matriculaId, 'monto' => $monto, 'estado' => $estado, 'referencia' => "DEMO-R{$n}"]);
    }

    // RF-01, RF-02, RF-03, CA-01, CA-02
    public function test_matriculas_muestra_modulo_grupo_y_saldo_y_filtra_por_ellos(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO Excel');
        $grupo = $this->grupo(['nombre' => 'DEMO G1', 'modulo_id' => $modulo->id]);
        $debe = $this->matricula(['estudiante_id' => User::factory()->create(['apellidos' => 'A'])->id]);
        $this->inscribir($debe, $grupo);
        $this->pago($debe->id, 100, 'aprobada');
        $this->pago($debe->id, 50, 'pendiente');
        $pagada = $this->matricula(['estudiante_id' => User::factory()->create(['apellidos' => 'B'])->id]);
        $this->pago($pagada->id, 80, 'aprobada');
        $this->matricula(['estudiante_id' => User::factory()->create(['apellidos' => 'C'])->id]);

        $filas = $this->filas($this->reporte('matriculas'));

        $this->assertSame(['DEMO Excel', 'DEMO G1', '50,00'], [$filas[0]['Módulo'], $filas[0]['Grupo'], $filas[0]['Saldo pendiente (Bs)']]);
        $this->assertSame(['—', '—', '0,00'], [$filas[1]['Módulo'], $filas[1]['Grupo'], $filas[1]['Saldo pendiente (Bs)']]);
        $this->assertSame('—', $filas[2]['Saldo pendiente (Bs)']);

        $this->assertCount(1, $this->filas($this->reporte('matriculas', ['modulo_id' => $modulo->id])));
        $con = $this->reporte('matriculas', ['saldo' => 'con']);
        $this->assertSame(['50,00'], array_column($this->filas($con), 'Saldo pendiente (Bs)'));
        $this->assertSame(['0,00'], array_column($this->filas($this->reporte('matriculas', ['saldo' => 'al_dia'])), 'Saldo pendiente (Bs)'));
        $this->assertContains(['etiqueta' => 'Saldo', 'valor' => 'Con saldo pendiente'], $con->json('filtros_aplicados'));
        $this->assertSame(['con', 'al_dia'], array_column($con->json('opciones.saldos'), 'value'));
        $this->assertSame(['DEMO Excel'], array_column($con->json('opciones.modulos'), 'nombre'));
    }

    // RF-04, RF-05, CA-03
    public function test_grupos_muestra_aula_y_horario_y_filtra_por_docente_modulo_y_aula(): void
    {
        $aula = Aula::create(['nombre' => 'DEMO Aula 1', 'capacidad' => 30]);
        $docente = $this->docente(['nombres' => 'Dora', 'apellidos' => 'DEMO']);
        $grupo = $this->grupo(['nombre' => 'DEMO Con aula', 'docente_id' => $docente->id, 'aula_id' => $aula->id]);
        $grupo->horarios()->create(['dia_semana' => 3, 'hora_inicio' => '19:00', 'hora_fin' => '21:00']);
        $grupo->horarios()->create(['dia_semana' => 1, 'hora_inicio' => '19:00', 'hora_fin' => '21:00']);
        $this->grupo(['nombre' => 'DEMO Otro']);

        foreach (['docente_id' => $docente->id, 'modulo_id' => $grupo->modulo_id, 'aula_id' => $aula->id] as $campo => $valor) {
            $filas = $this->filas($this->reporte('ocupacion', [$campo => $valor]));
            $this->assertSame(['DEMO Con aula'], array_column($filas, 'Grupo'), $campo);
        }

        $this->assertSame(
            ['DEMO Aula 1', '30', 'Lunes 19:00–21:00, Miércoles 19:00–21:00'],
            [$filas[0]['Aula'], $filas[0]['Capacidad'], $filas[0]['Horario']],
        );
        $respuesta = $this->reporte('ocupacion', ['docente_id' => $docente->id]);
        $this->assertContains(['etiqueta' => 'Docente', 'valor' => 'Dora DEMO'], $respuesta->json('filtros_aplicados'));
        $this->assertContains(['id' => $docente->id, 'nombre' => 'Dora DEMO'], $respuesta->json('opciones.docentes'));
    }

    // RF-06
    public function test_ediciones_muestra_el_precio_del_programa(): void
    {
        $diplomado = $this->programa(nombre: 'DEMO Diplomado');
        $diplomado->update(['precio' => 1500]);
        $this->cohorte($diplomado, 'Con precio');

        $filas = $this->filas($this->reporte('ediciones'));

        $this->assertSame('1.500,00', $filas[0]['Precio (Bs)']);
    }

    // RF-08, RF-09, CA-04
    public function test_usuarios_muestra_el_ultimo_acceso_y_filtra_a_quienes_no_ingresan(): void
    {
        $admin = $this->admin();
        $admin->update(['apellidos' => 'A Admin']);
        $entrar = fn (User $u, string $momento) => Bitacora::create(['user_id' => $u->id, 'evento' => 'login_exitoso'])
            ->forceFill(['created_at' => $momento])->save();
        $entrar($admin, '2026-05-20 10:00:00');
        $antiguo = User::factory()->create(['nombres' => 'Viejo', 'apellidos' => 'B']);
        $entrar($antiguo, '2026-01-05 10:00:00');
        $entrar($antiguo, '2026-02-01 10:00:00');
        User::factory()->create(['nombres' => 'Nunca', 'apellidos' => 'C']);

        $filas = $this->filas($this->actingAs($admin)->getJson('/api/panel/reportes/usuarios'));
        $accesos = array_column($filas, 'Último acceso', 'Nombre');
        $this->assertSame('01/02/2026', $accesos['Viejo B']);
        $this->assertSame('Nunca', $accesos['Nunca C']);

        $respuesta = $this->actingAs($admin)->getJson('/api/panel/reportes/usuarios?sin_acceso_desde=2026-03-01');
        $nombres = array_column($this->filas($respuesta), 'Nombre');
        $this->assertContains('Viejo B', $nombres);
        $this->assertContains('Nunca C', $nombres);
        $this->assertNotContains(trim("{$admin->nombres} {$admin->apellidos}"), $nombres);
        $this->assertContains(['etiqueta' => 'Sin ingresar desde', 'valor' => '01/03/2026'], $respuesta->json('filtros_aplicados'));
    }

    // RF-18: las descargas aceptan los filtros nuevos.
    public function test_las_descargas_responden_con_los_filtros_y_columnas_nuevos(): void
    {
        $matricula = $this->matricula(['estado' => EstadoMatricula::Activo]);
        $this->pago($matricula->id, 10, 'pendiente');
        User::factory()->create();

        foreach (['matriculas/excel?saldo=con', 'matriculas/pdf?saldo=con', 'usuarios/excel', 'ediciones/excel', 'ocupacion/excel'] as $ruta) {
            $this->actingAs($this->admin())->get("/api/panel/reportes/{$ruta}")->assertOk();
        }
    }

    // Spec §6
    public function test_un_filtro_nuevo_desconocido_no_calcula_el_reporte(): void
    {
        $casos = ['matriculas' => ['modulo_id', 'saldo'], 'ocupacion' => ['docente_id', 'modulo_id', 'aula_id']];

        foreach ($casos as $slug => $campos) {
            foreach ($campos as $campo) {
                $this->reporte($slug, [$campo => 'otro'])->assertStatus(422)
                    ->assertJsonPath("errors.{$campo}.0", 'El filtro elegido no es válido.');
            }
        }
        $this->reporte('usuarios', ['sin_acceso_desde' => 'ayer'])->assertStatus(422)
            ->assertJsonPath('errors.sin_acceso_desde.0', 'La fecha ingresada no es válida.');
    }
}
