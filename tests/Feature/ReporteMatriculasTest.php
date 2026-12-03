<?php

namespace Tests\Feature;

use App\Enums\EstadoMatricula;
use App\Enums\OrigenMatricula;
use App\Services\ReporteMatriculasService;
use App\Support\Reporte;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

class ReporteMatriculasTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private function reporte(array $filtros = []): Reporte
    {
        $this->actingAs($this->admin())
            ->getJson('/api/panel/reportes/matriculas?'.http_build_query($filtros))
            ->assertOk();

        return app(ReporteMatriculasService::class)->generar($filtros);
    }

    private function crear(int $cantidad, array $atributos = []): void
    {
        for ($i = 0; $i < $cantidad; $i++) {
            $this->matricula($atributos);
        }
    }

    // RF-30 / CA-39
    public function test_el_total_es_una_tarjeta_con_solo_el_numero(): void
    {
        $this->crear(6);

        $res = $this->actingAs($this->admin())->getJson('/api/panel/reportes/matriculas')->assertOk();

        $this->assertSame(6, $res->json('totales.0.valor'));
        $this->assertStringNotContainsString('6 matrículas', $res->getContent());
    }

    // RF-06 / CA-06
    public function test_el_rango_incluye_ambos_extremos(): void
    {
        foreach (['2026-03-01', '2026-03-15', '2026-03-30', '2026-04-01'] as $fecha) {
            $this->matricula(['fecha_matricula' => $fecha]);
        }

        $reporte = $this->reporte(['desde' => '2026-03-15', 'hasta' => '2026-03-30']);

        $this->assertSame(2, $this->totalDe($reporte, 'Total de matrículas'));
    }

    // RF-06: se puede indicar un solo extremo
    public function test_se_puede_filtrar_con_un_solo_extremo(): void
    {
        foreach (['2026-03-01', '2026-03-15', '2026-04-01'] as $fecha) {
            $this->matricula(['fecha_matricula' => $fecha]);
        }

        $this->assertSame(2, $this->totalDe($this->reporte(['desde' => '2026-03-15']), 'Total de matrículas'));
        $this->assertSame(2, $this->totalDe($this->reporte(['hasta' => '2026-03-15']), 'Total de matrículas'));
    }

    // RF-06 / CA-30
    public function test_filtra_por_programa_y_excluye_los_modulos_sueltos(): void
    {
        $programaA = $this->programa();
        $programaB = $this->programa();
        $this->crear(2, ['cohorte' => $this->cohorte($programaA)]);
        $this->crear(1, ['cohorte' => $this->cohorte($programaB)]);
        $this->crear(4); // módulos sueltos

        $reporte = $this->reporte(['programa_id' => $programaA->id]);

        $this->assertSame(2, $this->totalDe($reporte, 'Total de matrículas'));
    }

    // RF-06 / CA-31
    public function test_cohorte_y_rango_se_combinan_a_la_vez(): void
    {
        $cohorteA = $this->cohorte();
        $cohorteB = $this->cohorte();
        $this->matricula(['cohorte' => $cohorteA, 'fecha_matricula' => '2026-03-10']);
        $this->matricula(['cohorte' => $cohorteA, 'fecha_matricula' => '2026-05-10']);
        $this->matricula(['cohorte' => $cohorteB, 'fecha_matricula' => '2026-03-10']);

        $reporte = $this->reporte(['cohorte_id' => $cohorteA->id, 'desde' => '2026-03-01', 'hasta' => '2026-03-31']);

        $this->assertSame(1, $this->totalDe($reporte, 'Total de matrículas'));
    }

    // RF-07 / CA-07
    public function test_la_matricula_sin_cohorte_se_lista_bajo_sin_cohorte(): void
    {
        $programa = $this->programa(nombre: 'DEMO Diplomado');
        $cohorte = $this->cohorte($programa, 'DEMO Cohorte A');
        $this->matricula(['cohorte' => $cohorte]);
        $this->matricula();

        $filas = $this->filasDe($this->reporte(), 'Matrículas');

        $this->assertEqualsCanonicalizing(
            [['DEMO Diplomado', 'DEMO Cohorte A'], [null, 'Sin cohorte']],
            array_map(fn (array $fila) => [$fila[1], $fila[2]], $filas),
        );
    }

    // CA-37
    public function test_sin_matriculas_muestra_ceros_y_el_aviso(): void
    {
        $res = $this->actingAs($this->admin())->getJson('/api/panel/reportes/matriculas')->assertOk();
        $reporte = $this->reporte();

        $this->assertTrue($reporte->sinDatos);
        $this->assertSame(0, $this->totalDe($reporte, 'Total de matrículas'));
        $this->assertSame([], $reporte->secciones);
        $this->assertSame(Reporte::AVISO_SIN_DATOS, $res->json('aviso_sin_datos'));
    }

    // RF-17: filtros sin resultados
    public function test_un_filtro_sin_resultados_muestra_el_aviso(): void
    {
        $this->matricula(['fecha_matricula' => '2026-03-10']);

        $res = $this->actingAs($this->admin())->getJson('/api/panel/reportes/matriculas?desde=2027-01-01')->assertOk();

        $this->assertTrue($res->json('sin_datos'));
        $this->assertSame(Reporte::AVISO_SIN_DATOS, $res->json('aviso_sin_datos'));
    }

    // RNF-05
    public function test_las_etiquetas_de_estado_y_origen_son_las_del_sistema(): void
    {
        foreach (EstadoMatricula::cases() as $estado) {
            $this->matricula(['estado' => $estado]);
        }
        $this->matricula(['origen' => OrigenMatricula::Crm]);
        $contenido = $this->actingAs($this->admin())->getJson('/api/panel/reportes/matriculas')->assertOk()->getContent();

        foreach (EstadoMatricula::cases() as $estado) {
            $this->assertStringContainsString($estado->label(), $contenido);
        }
        foreach (OrigenMatricula::cases() as $origen) {
            $this->assertStringContainsString($origen->label(), $contenido);
        }
    }

    public function test_los_filtros_aplicados_se_listan_con_todos_en_los_no_aplicados(): void
    {
        $programa = $this->programa(nombre: 'DEMO Diplomado');

        $filtros = $this->reporte(['programa_id' => $programa->id, 'desde' => '2026-03-01'])->filtros;

        $this->assertSame([
            ['etiqueta' => 'Programa', 'valor' => 'DEMO Diplomado'],
            ['etiqueta' => 'Edición', 'valor' => 'Todas'],
            ['etiqueta' => 'Estado', 'valor' => 'Todos'],
            ['etiqueta' => 'Origen', 'valor' => 'Todos'],
            ['etiqueta' => 'Fecha de matrícula desde', 'valor' => '01/03/2026'],
            ['etiqueta' => 'Fecha de matrícula hasta', 'valor' => 'Todas'],
            ['etiqueta' => 'Módulo', 'valor' => 'Todos'],
            ['etiqueta' => 'Saldo', 'valor' => 'Todos'],
        ], $filtros);
    }
}
