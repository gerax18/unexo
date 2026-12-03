<?php

namespace Tests\Feature;

use App\Enums\EstadoMatricula;
use App\Enums\Modalidad;
use App\Enums\OrigenMatricula;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 024: cada reporte es una lista según los filtros aplicados. */
class ReportesPorFiltrosTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private function reporte(string $slug, array $filtros = []): TestResponse
    {
        return $this->actingAs($this->admin())->getJson("/api/panel/reportes/{$slug}?".http_build_query($filtros));
    }

    private function filas(TestResponse $respuesta): array
    {
        return $respuesta->assertOk()->json('secciones.0.filas') ?? [];
    }

    private function columnas(TestResponse $respuesta): array
    {
        return array_column($respuesta->json('secciones.0.columnas'), 'titulo');
    }

    // RF-03, RF-07, RF-10, RF-13, RF-14, CA-08
    public function test_cada_reporte_es_una_sola_lista_sin_porcentajes(): void
    {
        $cohorte = $this->cohorte();
        $this->inscribir($this->matricula(['cohorte' => $cohorte]), $this->grupo(['cohorte' => $cohorte]));

        $esperadas = [
            'matriculas' => ['Estudiante', 'Programa', 'Edición', 'Estado', 'Origen', 'Fecha de matrícula', 'Fecha de retiro', 'Módulo', 'Grupo', 'Saldo pendiente (Bs)'],
            'ocupacion' => ['Grupo', 'Módulo', 'Edición', 'Docente', 'Modalidad', 'Inicio', 'Fin', 'Estado', 'Inscritos', 'Cupo mínimo', 'Cupo', 'Aula', 'Capacidad', 'Horario'],
            'ediciones' => ['Programa', 'Edición', 'Inicio', 'Fin', 'Estado', 'Grupos', 'Matrículas', 'Retiradas', 'Observación', 'Precio (Bs)'],
            'usuarios' => ['Nombre', 'Rol', 'Estado', 'Fecha de registro', 'Último acceso'],
        ];

        foreach ($esperadas as $slug => $columnas) {
            $respuesta = $this->reporte($slug)->assertOk();
            $this->assertCount(1, $respuesta->json('secciones'), $slug);
            $this->assertSame($columnas, $this->columnas($respuesta), $slug);
        }
    }

    // RF-04, RF-08, CA-02
    public function test_matriculas_filtra_por_origen_junto_con_el_estado(): void
    {
        $busca = User::factory()->create(['nombres' => 'Ana', 'apellidos' => 'DEMO']);
        $this->matricula(['estudiante_id' => $busca->id, 'origen' => OrigenMatricula::Crm, 'estado' => EstadoMatricula::Retirado]);
        $this->matricula(['origen' => OrigenMatricula::Crm]);
        $this->matricula(['estado' => EstadoMatricula::Retirado]);

        $respuesta = $this->reporte('matriculas', ['origen' => 'crm', 'estado' => 'retirado']);

        $this->assertSame([['Ana DEMO', '—', 'Sin cohorte', 'Retirado', 'Desde el CRM', '10/03/2026', '—', '—', '—', '—']], $this->filas($respuesta));
        $respuesta->assertJsonPath('totales', [['etiqueta' => 'Total de matrículas', 'valor' => 1]]);
        $this->assertContains(['etiqueta' => 'Origen', 'valor' => 'Desde el CRM'], $respuesta->json('filtros_aplicados'));
        $this->assertSame(['crm', 'manual'], array_column($respuesta->json('opciones.origenes'), 'value'));
    }

    // RF-11, CA-05
    public function test_grupos_filtra_por_tipo_y_modalidad(): void
    {
        $this->grupo(['nombre' => 'DEMO De edición', 'cohorte' => $this->cohorte(), 'modalidad' => Modalidad::Presencial]);
        $this->grupo(['nombre' => 'DEMO Suelto virtual', 'modalidad' => Modalidad::Virtual]);
        $this->grupo(['nombre' => 'DEMO Suelto presencial', 'modalidad' => Modalidad::Presencial]);
        $nombres = fn (array $filtros) => array_column($this->filas($this->reporte('ocupacion', $filtros)), 0);

        $this->assertEqualsCanonicalizing(['DEMO Suelto virtual', 'DEMO Suelto presencial'], $nombres(['tipo' => 'suelto']));
        $this->assertSame(['DEMO De edición'], $nombres(['tipo' => 'cohorte']));
        $this->assertSame(['DEMO Suelto virtual'], $nombres(['modalidad' => 'virtual']));
        $this->assertSame(['DEMO Suelto presencial'], $nombres(['tipo' => 'suelto', 'modalidad' => 'presencial']));

        $respuesta = $this->reporte('ocupacion', ['tipo' => 'suelto', 'modalidad' => 'virtual']);
        $this->assertContains(['etiqueta' => 'Tipo', 'valor' => 'Módulos Sueltos'], $respuesta->json('filtros_aplicados'));
        $this->assertContains(['etiqueta' => 'Modalidad', 'valor' => 'Virtual'], $respuesta->json('filtros_aplicados'));
        $this->assertSame(['cohorte', 'suelto'], array_column($respuesta->json('opciones.tipos'), 'value'));
        $this->assertSame(['virtual', 'presencial', 'mixta'], array_column($respuesta->json('opciones.modalidades'), 'value'));
    }

    // RF-15, CA-06
    public function test_usuarios_filtra_por_fecha_de_registro_con_los_extremos(): void
    {
        $admin = $this->admin();
        $admin->forceFill(['created_at' => '2026-01-01 08:00:00'])->save();
        $registrar = function (string $nombre, string $momento): void {
            User::factory()->create(['nombres' => $nombre, 'apellidos' => 'DEMO'])
                ->forceFill(['created_at' => $momento])->save();
        };
        $registrar('Antes', '2026-02-28 23:59:00');
        $registrar('Primero', '2026-03-01 00:00:00');
        $registrar('Ultimo', '2026-03-31 23:59:00');

        $respuesta = $this->actingAs($admin)->getJson('/api/panel/reportes/usuarios?desde=2026-03-01&hasta=2026-03-31');

        $this->assertSame(
            [['Primero DEMO', 'Estudiante', 'Activo', '01/03/2026', 'Nunca'], ['Ultimo DEMO', 'Estudiante', 'Activo', '31/03/2026', 'Nunca']],
            $this->filas($respuesta),
        );
        $this->assertContains(['etiqueta' => 'Registrado desde', 'valor' => '01/03/2026'], $respuesta->json('filtros_aplicados'));
        $this->actingAs($admin)->getJson('/api/panel/reportes/usuarios?desde=2026-05-01&hasta=2026-01-01')
            ->assertJsonValidationErrors('hasta');
    }

    // Spec §6
    public function test_un_origen_tipo_o_modalidad_desconocido_no_calcula_el_reporte(): void
    {
        foreach (['matriculas' => 'origen', 'ocupacion' => 'tipo'] as $slug => $campo) {
            $this->reporte($slug, [$campo => 'otro'])
                ->assertStatus(422)->assertJsonPath("errors.{$campo}.0", 'El filtro elegido no es válido.');
        }
        $this->reporte('ocupacion', ['modalidad' => 'otro'])
            ->assertStatus(422)->assertJsonPath('errors.modalidad.0', 'El filtro elegido no es válido.');
    }

    // RF-26, RF-29, RF-30, CA-14, CA-16
    public function test_grupos_se_ordena_por_inscritos_con_posicion(): void
    {
        foreach (['DEMO A tres' => 3, 'DEMO B cinco' => 5, 'DEMO C tres' => 3] as $nombre => $cantidad) {
            $grupo = $this->grupo(['nombre' => $nombre]);
            foreach (range(1, $cantidad) as $i) {
                $this->inscribir($this->matricula(), $grupo);
            }
        }
        $orden = fn (TestResponse $r) => array_map(fn (array $f) => [$f[0], $f[1]], $this->filas($r));

        $porFecha = $this->reporte('ocupacion');
        $this->assertSame('Grupo', $this->columnas($porFecha)[0]);
        $this->assertContains(['etiqueta' => 'Orden', 'valor' => 'Fecha'], $porFecha->json('filtros_aplicados'));

        $mas = $this->reporte('ocupacion', ['orden' => 'mas']);
        $this->assertSame('Posición', $this->columnas($mas)[0]);
        $this->assertSame([['1', 'DEMO B cinco'], ['2', 'DEMO A tres'], ['3', 'DEMO C tres']], $orden($mas));
        $this->assertContains(['etiqueta' => 'Orden', 'valor' => 'Más inscritos'], $mas->json('filtros_aplicados'));

        $menos = $this->reporte('ocupacion', ['orden' => 'menos']);
        $this->assertSame([['1', 'DEMO A tres'], ['2', 'DEMO C tres'], ['3', 'DEMO B cinco']], $orden($menos));
        $this->assertSame(['mas', 'menos'], array_column($menos->json('opciones.ordenes'), 'value'));
    }

    // RF-27, RF-28, RF-29, CA-15
    public function test_ediciones_se_ordena_por_matriculas_no_retiradas(): void
    {
        $programa = $this->programa();
        $mucha = $this->cohorte($programa, 'Mucha');
        foreach (range(1, 3) as $i) {
            $this->matricula(['cohorte' => $mucha]);
        }
        $this->matricula(['cohorte' => $mucha, 'estado' => EstadoMatricula::Retirado]);
        $vacia = $this->cohorte($programa, 'Vacía');
        $this->matricula(['cohorte' => $vacia, 'estado' => EstadoMatricula::Retirado]);

        $mas = $this->reporte('ediciones', ['orden' => 'mas']);
        $this->assertSame(
            ['Posición', 'Programa', 'Edición', 'Inicio', 'Fin', 'Estado', 'Grupos', 'Matrículas', 'Retiradas', 'Observación', 'Precio (Bs)'],
            $this->columnas($mas),
        );
        $resumen = fn (array $f) => [$f[0], $f[2], $f[7], $f[8], $f[9]];
        $this->assertSame(
            [['1', 'Mucha', '3', '1', '—'], ['2', 'Vacía', '0', '1', 'Sin matrículas']],
            array_map($resumen, $this->filas($mas)),
        );
        $this->assertSame(['Vacía', 'Mucha'], array_column($this->filas($this->reporte('ediciones', ['orden' => 'menos'])), 2));
        $this->assertContains(['etiqueta' => 'Orden', 'valor' => 'Más matrículas'], $mas->json('filtros_aplicados'));
        $this->assertContains(['etiqueta' => 'Orden', 'valor' => 'Programa'], $this->reporte('ediciones')->json('filtros_aplicados'));
    }

    // Spec §6
    public function test_un_orden_desconocido_no_calcula_el_reporte(): void
    {
        foreach (['ocupacion', 'ediciones'] as $slug) {
            $this->reporte($slug, ['orden' => 'otro'])
                ->assertStatus(422)->assertJsonPath('errors.orden.0', 'El filtro elegido no es válido.');
        }
    }

    // RF-34
    public function test_los_nombres_y_el_genero_de_los_filtros_coinciden(): void
    {
        $this->reporte('ocupacion')->assertJsonPath('titulo', 'Reporte de grupos');

        foreach (['matriculas', 'ocupacion'] as $slug) {
            $this->assertContains(['etiqueta' => 'Edición', 'valor' => 'Todas'], $this->reporte($slug)->json('filtros_aplicados'), $slug);
        }
        $this->assertContains(
            ['etiqueta' => 'Fecha de matrícula desde', 'valor' => 'Todas'],
            $this->reporte('matriculas')->json('filtros_aplicados'),
        );
    }

    // RF-01
    public function test_ya_no_existen_los_reportes_de_catalogo_ni_nominal(): void
    {
        foreach (['catalogo', 'matriculas-nominal'] as $slug) {
            $this->reporte($slug)->assertNotFound();
        }
    }
}
