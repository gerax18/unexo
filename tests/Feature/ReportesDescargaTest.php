<?php

namespace Tests\Feature;

use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Enums\OrigenMatricula;
use App\Services\ReporteExcelService;
use App\Services\ReporteMatriculasService;
use App\Services\ReporteOcupacionService;
use App\Services\ReportePdfService;
use App\Services\ReporteUsuariosService;
use App\Support\Reporte;
use DateTimeInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use OpenSpout\Reader\XLSX\Reader;
use RuntimeException;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

class ReportesDescargaTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function datosDeEjemplo(): void
    {
        $cohorte = $this->cohorte(nombre: 'DEMO Cohorte A');
        $this->matricula(['cohorte' => $cohorte, 'estado' => EstadoMatricula::Pendiente, 'origen' => OrigenMatricula::Crm]);
        $this->matricula(['cohorte' => $cohorte, 'estado' => EstadoMatricula::Activo]);
        $this->matricula(['estado' => EstadoMatricula::Retirado]);

        $grupo = $this->grupo(['nombre' => 'DEMO Grupo 1', 'cohorte' => $cohorte, 'cupo_minimo' => 5]);
        $this->inscribir($this->matricula(['cohorte' => $cohorte]), $grupo);
        $this->grupo(['nombre' => 'DEMO Cancelado', 'cupo_minimo' => 3, 'estado' => EstadoPlanificacion::Cancelado]);
    }

    /** @return array<int, array<int, mixed>> filas del primer libro, sin las filas en blanco */
    private function leerExcel($respuesta): array
    {
        $ruta = $respuesta->baseResponse->getFile()->getPathname();
        $lector = new Reader;
        $lector->open($ruta);
        $filas = [];
        foreach ($lector->getSheetIterator() as $hoja) {
            $this->assertSame('Reporte', $hoja->getName());
            foreach ($hoja->getRowIterator() as $fila) {
                $filas[] = $fila->toArray();
            }
            break;
        }
        $lector->close();

        return $filas;
    }

    private function filaQueEmpiezaCon(array $filas, string $texto): array
    {
        foreach ($filas as $fila) {
            if (($fila[0] ?? null) === $texto) {
                return $fila;
            }
        }
        $this->fail("El Excel no tiene una fila que empiece con «{$texto}».");
    }

    private function desde(string $ruta, array $filtros = [])
    {
        $q = $filtros !== [] ? '?'.http_build_query($filtros) : '';

        return $this->actingAs($this->admin())->get($ruta.$q);
    }

    public function test_el_pdf_responde_con_cabeceras_y_firma_pdf(): void
    {
        $this->datosDeEjemplo();

        foreach (['matriculas' => 'matriculas', 'ocupacion' => 'ocupacion-grupos', 'usuarios' => 'usuarios'] as $reporte => $archivo) {
            $respuesta = $this->desde("/api/panel/reportes/{$reporte}/pdf")->assertOk();

            $this->assertSame('application/pdf', $respuesta->headers->get('Content-Type'));
            $this->assertMatchesRegularExpression('/^attachment; filename="?reporte-'.$archivo.'-\d{8}-\d{4}\.pdf"?$/', $respuesta->headers->get('Content-Disposition'));
            $this->assertStringStartsWith('%PDF', $respuesta->getContent());
        }
    }

    public function test_la_vista_pdf_trae_titulo_fecha_de_la_paz_filtros_totales_y_el_orden_de_pantalla(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-03-30 16:05:00', 'UTC'));
        $this->datosDeEjemplo();

        $servicios = [
            'matriculas' => fn () => app(ReporteMatriculasService::class)->generar([]),
            'ocupacion' => fn () => app(ReporteOcupacionService::class)->generar([]),
            'usuarios' => fn () => app(ReporteUsuariosService::class)->generar([]),
        ];

        foreach ($servicios as $nombre => $resolver) {
            $reporte = $resolver();
            $html = view('reportes.pdf', ['reporte' => $reporte])->render();

            $this->assertStringContainsString($reporte->titulo, $html);
            $this->assertStringContainsString('Generado el 30/03/2026 12:05', $html);
            $this->assertStringNotContainsString('<script', $html);
            $this->assertStringNotContainsString('http', $html);
            foreach ($reporte->filtros as $filtro) {
                $this->assertStringContainsString(e($filtro['etiqueta']), $html);
                $this->assertStringContainsString(e($filtro['valor']), $html);
            }
            foreach ($reporte->totales as $total) {
                $this->assertStringContainsString(e($total['etiqueta']), $html);
                $this->assertStringContainsString('>'.$total['valor'].'</td>', $html);
            }

            $posicion = 0;
            foreach ($reporte->secciones as $seccion) {
                $this->assertNotFalse($posicion = strpos($html, e($seccion['titulo']), $posicion), "Falta la sección «{$seccion['titulo']}» en el PDF de $nombre.");
                foreach ($seccion['filas'] as $fila) {
                    foreach ($seccion['columnas'] as $i => $columna) {
                        $celda = '>'.e(Reporte::formatear($fila[$i], $columna['tipo'])).'</td>';
                        $this->assertNotFalse($posicion = strpos($html, $celda, $posicion), "«{$celda}» no aparece en el orden de la pantalla en el PDF de $nombre.");
                    }
                }
            }
        }
    }

    public function test_las_etiquetas_de_estado_y_origen_son_las_mismas_en_pdf_y_excel(): void
    {
        $this->datosDeEjemplo();
        $reporte = app(ReporteMatriculasService::class)->generar([]);
        $html = view('reportes.pdf', ['reporte' => $reporte])->render();
        $filas = $this->leerExcel($this->desde('/api/panel/reportes/matriculas/excel')->assertOk());
        $celdas = array_merge(...$filas);

        foreach ([...EstadoMatricula::cases(), ...OrigenMatricula::cases()] as $caso) {
            $this->assertStringContainsString(e($caso->label()), $html);
            $this->assertContains($caso->label(), $celdas);
        }
    }

    public function test_un_filtro_sin_resultados_muestra_el_aviso_en_pantalla_y_en_pdf_y_en_excel(): void
    {
        $this->datosDeEjemplo();
        $consulta = ['desde' => '2030-01-01'];

        $this->desde('/api/panel/reportes/matriculas', $consulta)
            ->assertOk()
            ->assertJsonPath('aviso_sin_datos', Reporte::AVISO_SIN_DATOS);

        $reporte = app(ReporteMatriculasService::class)->generar($consulta);
        $html = view('reportes.pdf', ['reporte' => $reporte])->render();
        $this->assertStringContainsString(Reporte::AVISO_SIN_DATOS, $html);

        $filas = $this->leerExcel($this->desde('/api/panel/reportes/matriculas/excel', $consulta)->assertOk());
        $this->filaQueEmpiezaCon($filas, Reporte::AVISO_SIN_DATOS);
    }

    public function test_el_excel_trae_titulo_fecha_filtros_totales_y_tablas_en_el_orden_de_pantalla(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-03-30 16:05:00', 'UTC'));
        $this->datosDeEjemplo();

        $respuesta = $this->desde('/api/panel/reportes/matriculas/excel', ['desde' => '2026-03-01'])->assertOk();
        $filas = $this->leerExcel($respuesta);

        $this->assertSame(self::XLSX, $respuesta->headers->get('Content-Type'));
        $this->assertMatchesRegularExpression('/filename="?reporte-matriculas-20260330-1205\.xlsx"?/', $respuesta->headers->get('Content-Disposition'));
        $this->assertSame('Reporte de matrículas', $filas[0][0]);
        $this->assertSame('2026-03-30 12:05', $this->filaQueEmpiezaCon($filas, 'Generado el')[1]->format('Y-m-d H:i'));
        $this->assertSame('01/03/2026', $this->filaQueEmpiezaCon($filas, 'Fecha de matrícula desde')[1]);
        $this->assertSame('Todos', $this->filaQueEmpiezaCon($filas, 'Fecha de matrícula hasta')[1]);
        $this->assertSame(4, $this->filaQueEmpiezaCon($filas, 'Total de matrículas')[1]);

        $this->assertSame(
            ['Estudiante', 'Programa', 'Edición', 'Estado', 'Origen', 'Fecha de matrícula', 'Fecha de retiro'],
            array_slice($this->filaQueEmpiezaCon($filas, 'Estudiante'), 0, 7),
        );
    }

    public function test_el_excel_guarda_cantidades_como_numeros_y_fechas_como_fechas(): void
    {
        $this->datosDeEjemplo();

        $ocupacion = $this->leerExcel($this->desde('/api/panel/reportes/ocupacion/excel')->assertOk());
        $grupo = $this->filaQueEmpiezaCon($ocupacion, 'DEMO Grupo 1');
        $this->assertInstanceOf(DateTimeInterface::class, $grupo[5]);
        $this->assertInstanceOf(DateTimeInterface::class, $grupo[6]);
        $this->assertEquals(1, $grupo[8]);
        $this->assertEquals(5, $grupo[9]);
        $this->assertSame('No alcanza el mínimo', $grupo[10]);
        $this->assertContains($this->filaQueEmpiezaCon($ocupacion, 'DEMO Cancelado')[10] ?? null, [null, ''], 'El cancelado debe quedar sin indicador.');
    }

    public function test_si_falla_el_pdf_devuelve_error_en_json(): void
    {
        $this->mock(ReportePdfService::class)->shouldReceive('generar')->andThrow(new RuntimeException('falla simulada'));

        $this->desde('/api/panel/reportes/matriculas/pdf', ['desde' => '2026-03-01'])
            ->assertStatus(500)
            ->assertJsonStructure(['message']);
    }

    public function test_si_falla_el_excel_devuelve_error_en_json(): void
    {
        $this->datosDeEjemplo();
        $this->mock(ReporteExcelService::class)->shouldReceive('generar')->andThrow(new RuntimeException('falla simulada'));

        $this->desde('/api/panel/reportes/ocupacion/excel')
            ->assertStatus(500)
            ->assertJsonStructure(['message']);
    }

    public function test_consultar_y_descargar_no_escribe_en_la_base(): void
    {
        $this->datosDeEjemplo();
        $admin = $this->admin();
        $tablas = ['matriculas', 'grupos', 'inscripciones_grupo', 'cohortes', 'programas', 'modulos', 'programa_modulo', 'users'];
        $contar = fn () => array_map(fn ($tabla) => DB::table($tabla)->count(), $tablas);
        $antes = $contar();

        $auditoria = ['visitas_pagina', 'bitacora'];
        $escrituras = [];
        DB::listen(function ($consulta) use (&$escrituras, $auditoria) {
            if (! preg_match('/^\s*(insert|update|delete|create|drop|alter)\b/i', $consulta->sql)) {
                return;
            }
            foreach ($auditoria as $tabla) {
                if (str_contains($consulta->sql, $tabla)) {
                    return;
                }
            }
            $escrituras[] = $consulta->sql;
        });

        $this->actingAs($admin);
        foreach (['matriculas', 'ocupacion', 'usuarios'] as $reporte) {
            foreach (['', '/pdf', '/excel'] as $sufijo) {
                $this->get("/api/panel/reportes/{$reporte}{$sufijo}")->assertOk();
            }
        }

        $this->assertSame($antes, $contar());
        $this->assertSame([], $escrituras, 'Los reportes ejecutaron sentencias de escritura.');
    }

    public function test_los_datos_reflejan_el_momento_de_la_consulta(): void
    {
        $this->matricula();
        $admin = $this->admin();

        $primero = $this->actingAs($admin)->getJson('/api/panel/reportes/matriculas')->assertOk();
        $this->matricula();
        $segundo = $this->actingAs($admin)->getJson('/api/panel/reportes/matriculas')->assertOk();

        $this->assertSame(1, $primero->json('totales.0.valor'));
        $this->assertSame(2, $segundo->json('totales.0.valor'));
    }

    public function test_el_pdf_de_ocupacion_se_genera_con_muchos_grupos(): void
    {
        for ($i = 0; $i < 40; $i++) {
            $this->grupo(['cupo_minimo' => 5]);
        }

        $respuesta = $this->desde('/api/panel/reportes/ocupacion/pdf')->assertOk();

        $this->assertStringStartsWith('%PDF', $respuesta->getContent());
    }
}
