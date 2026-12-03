<?php

namespace Tests\Feature;

use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Enums\EstadoUsuario;
use App\Enums\Rol;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use OpenSpout\Reader\XLSX\Reader;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

class ReportesAmpliadosTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private const CONTACTO = ['documento_identidad', 'email', 'correo_institucional', 'telefono'];

    private function reporte(string $slug, array $filtros = [], ?User $como = null): TestResponse
    {
        $q = $filtros === [] ? '' : '?'.http_build_query($filtros);

        return $this->actingAs($como ?? $this->admin())->getJson("/api/panel/reportes/{$slug}{$q}");
    }

    private function filas(TestResponse $respuesta, string $titulo): array
    {
        foreach ($respuesta->assertOk()->json('secciones') as $seccion) {
            if ($seccion['titulo'] === $titulo) {
                return $seccion['filas'];
            }
        }
        $this->fail("Falta la sección «{$titulo}».");
    }

    private function conContacto(array $atributos): User
    {
        return User::factory()->create($atributos + [
            'documento_identidad' => 'DOC-SECRETO-1',
            'email' => 'secreto@example.test',
            'correo_institucional' => 'secreto@nexo.edu.test',
            'telefono' => '70000001',
        ]);
    }

    /** Todo el texto de un Excel descargado. */
    private function textoExcel(string $ruta, User $admin): string
    {
        $archivo = $this->actingAs($admin)->get($ruta)->assertOk()->baseResponse->getFile()->getPathname();
        $lector = new Reader;
        $lector->open($archivo);
        $texto = '';
        foreach ($lector->getSheetIterator() as $hoja) {
            foreach ($hoja->getRowIterator() as $fila) {
                $texto .= json_encode($fila->toArray(), JSON_UNESCAPED_UNICODE)."\n";
            }
        }
        $lector->close();

        return $texto;
    }

    // CA-54.1, CA-55.1
    public function test_usuarios_total_y_desglose_por_rol_y_estado(): void
    {
        $admin = $this->admin();
        User::factory()->count(2)->create(['rol' => Rol::Docente]);
        User::factory()->count(2)->create(['rol' => Rol::Estudiante]);
        User::factory()->create(['rol' => Rol::Estudiante, 'estado' => 'inactivo']);

        $respuesta = $this->reporte('usuarios', como: $admin);

        $respuesta->assertJsonPath('totales', [['etiqueta' => 'Total de usuarios', 'valor' => 6]]);
        $this->assertSame([
            ['Administrador', '1', '16,7 %'], ['Docente', '2', '33,3 %'], ['Estudiante', '3', '50,0 %'],
        ], $this->filas($respuesta, 'Usuarios por rol'));
        $this->assertSame([['Activo', '5', '83,3 %'], ['Inactivo', '1', '16,7 %']], $this->filas($respuesta, 'Usuarios por estado'));
    }

    // CA-57.1, RF-57
    public function test_usuarios_los_filtros_recalculan_y_sin_coincidencias_avisan(): void
    {
        $this->docente(['nombres' => 'Beto', 'apellidos' => 'DEMO']);
        User::factory()->create(['rol' => Rol::Estudiante]);

        $docentes = $this->reporte('usuarios', ['rol' => 'docente']);
        $docentes->assertJsonPath('totales.0.valor', 1);
        $this->assertSame([['Beto DEMO', 'Docente', 'Activo']], $this->filas($docentes, 'Listado de usuarios'));

        $this->reporte('usuarios', ['rol' => 'docente', 'estado' => 'inactivo'])
            ->assertJsonPath('sin_datos', true)->assertJsonPath('totales.0.valor', 0)->assertJsonPath('secciones', []);
        $this->reporte('usuarios', ['rol' => 'otro'])->assertJsonValidationErrors('rol');
        $this->reporte('usuarios', ['estado' => 'otro'])->assertJsonValidationErrors('estado');
    }

    // CA-58.1, CA-60.1, RF-59
    public function test_ediciones_cada_fila_cuenta_todos_los_grupos_y_matriculas(): void
    {
        $cohorte = $this->cohorte($this->programa(nombre: 'DEMO Programa X'), 'Edición 2');
        $this->grupo(['cohorte' => $cohorte]);
        $this->grupo(['cohorte' => $cohorte]);
        $this->grupo(['cohorte' => $cohorte, 'estado' => EstadoPlanificacion::Cancelado]);
        foreach (range(1, 8) as $i) {
            $this->matricula(['cohorte' => $cohorte]);
        }
        $this->matricula(['cohorte' => $cohorte, 'estado' => EstadoMatricula::Retirado]);
        $this->matricula(['cohorte' => $cohorte, 'estado' => EstadoMatricula::Retirado]);
        $this->cohorte($this->programa(nombre: 'DEMO Programa Z'), 'Vacía');

        $respuesta = $this->reporte('ediciones');

        $respuesta->assertJsonPath('totales', [['etiqueta' => 'Total de ediciones', 'valor' => 2]]);
        $this->assertSame([
            ['DEMO Programa X', 'Edición 2', '01/03/2026', '30/08/2026', 'Programado', '3', '10'],
            ['DEMO Programa Z', 'Vacía', '01/03/2026', '30/08/2026', 'Programado', '0', '0'],
        ], $this->filas($respuesta, 'Ediciones'));
        $this->assertSame(
            array_map(fn (EstadoPlanificacion $e) => [$e->label(), $e === EstadoPlanificacion::Programado ? '2' : '0'], EstadoPlanificacion::cases()),
            $this->filas($respuesta, 'Ediciones por estado'),
        );
    }

    // CA-61.1, RF-61
    public function test_ediciones_filtra_por_solapamiento_programa_y_estado(): void
    {
        $programa = $this->programa();
        $this->cohorte($programa, 'Borde')->update(['fecha_inicio' => '2026-01-01', 'fecha_fin' => '2026-03-01']);
        $this->cohorte($programa, 'Después')->update(['fecha_inicio' => '2026-07-01', 'fecha_fin' => '2026-12-30']);
        $this->cohorte(nombre: 'Otro programa');
        $nombres = fn (array $filtros) => array_column($this->filas($this->reporte('ediciones', $filtros), 'Ediciones'), 1);

        $rango = ['desde' => '2026-03-01', 'hasta' => '2026-06-30'];
        $this->assertEqualsCanonicalizing(['Borde', 'Otro programa'], $nombres($rango));
        $this->assertSame(['Borde'], $nombres($rango + ['programa_id' => $programa->id]));
        $this->assertSame(['Después'], $nombres(['desde' => '2026-12-30']));
        $this->reporte('ediciones', ['estado' => 'cancelado'])->assertJsonPath('sin_datos', true);
        $this->reporte('ediciones', ['desde' => '2026-05-01', 'hasta' => '2026-01-01'])->assertJsonValidationErrors('hasta');
        $this->reporte('ediciones', ['programa_id' => 'abc'])->assertJsonValidationErrors('programa_id');
    }

    // CA-62.1, CA-64.1, RF-63
    public function test_nominal_una_fila_por_matricula_y_modulo_suelto_sin_cohorte(): void
    {
        $ana = User::factory()->create(['nombres' => 'Ana', 'apellidos' => 'DEMO']);
        $cohorte = $this->cohorte($this->programa(nombre: 'DEMO Programa X'), 'Edición 2');
        $this->matricula(['estudiante_id' => $ana->id, 'cohorte' => $cohorte]);
        $this->matricula(['estudiante_id' => $ana->id, 'estado' => EstadoMatricula::Pendiente, 'fecha_matricula' => '2026-03-09']);

        $respuesta = $this->reporte('matriculas-nominal');

        $respuesta->assertJsonPath('totales', [['etiqueta' => 'Total de matrículas', 'valor' => 2]]);
        $this->assertSame([
            ['Ana DEMO', 'DEMO Programa X', 'Edición 2', 'Activo (pagado)', '10/03/2026', '—'],
            ['Ana DEMO', '—', 'Sin cohorte', 'Pendiente de pago', '09/03/2026', '—'],
        ], $this->filas($respuesta, 'Matrículas'));
    }

    // CA-65.1, RF-65
    public function test_nominal_los_filtros_se_combinan(): void
    {
        $cohorte = $this->cohorte();
        $this->matricula(['cohorte' => $cohorte, 'estado' => EstadoMatricula::Retirado, 'fecha_retiro' => '2026-04-02']);
        $this->matricula(['cohorte' => $cohorte]);
        $this->matricula(['estado' => EstadoMatricula::Retirado, 'fecha_matricula' => '2026-05-01']);

        $retiradas = $this->filas($this->reporte('matriculas-nominal', ['estado' => 'retirado']), 'Matrículas');
        $this->assertCount(2, $retiradas);
        $this->assertContains('02/04/2026', array_column($retiradas, 5));

        $this->reporte('matriculas-nominal', [
            'estado' => 'retirado', 'programa_id' => $cohorte->programa_id, 'cohorte_id' => $cohorte->id,
            'desde' => '2026-03-10', 'hasta' => '2026-03-10',
        ])->assertJsonPath('totales.0.valor', 1);
        $this->reporte('matriculas-nominal', ['estado' => 'otro'])->assertJsonValidationErrors('estado');
        $this->reporte('matriculas-nominal', ['cohorte_id' => 'abc'])->assertJsonValidationErrors('cohorte_id');
    }

    // CA-56.1, CA-62.1: ni la consulta ni ninguna salida llevan datos de contacto.
    public function test_los_reportes_con_personas_no_leen_ni_muestran_datos_de_contacto(): void
    {
        $admin = $this->conContacto(['rol' => Rol::Administrador]);
        $estudiante = $this->conContacto([
            'rol' => Rol::Estudiante, 'documento_identidad' => 'DOC-SECRETO-2', 'email' => 'secreto2@example.test',
            'correo_institucional' => 'secreto2@nexo.edu.test', 'telefono' => '70000002',
        ]);
        $this->matricula(['estudiante_id' => $estudiante->id]);

        foreach (['usuarios', 'matriculas-nominal'] as $slug) {
            $this->actingAs($admin);
            $consultas = [];
            DB::listen(function ($consulta) use (&$consultas) {
                $consultas[] = $consulta->sql;
            });
            $json = $this->getJson("/api/panel/reportes/{$slug}")->assertOk()->getContent();
            $excel = $this->textoExcel("/api/panel/reportes/{$slug}/excel", $admin);
            $this->get("/api/panel/reportes/{$slug}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');

            foreach (['SECRETO', 'secreto', '7000000'] as $marca) {
                $this->assertStringNotContainsString($marca, $json.$excel);
            }
            // La sesión del administrador sí puede cargar su propia fila completa.
            foreach (array_filter($consultas, fn ($sql) => ! str_contains($sql, 'select *')) as $sql) {
                foreach (self::CONTACTO as $columna) {
                    $this->assertStringNotContainsString('"'.$columna.'"', $sql);
                }
            }
            $personas = array_filter($consultas, fn ($sql) => str_contains($sql, 'from "users"') && str_contains($sql, '"nombres"'));
            $this->assertNotEmpty($personas);
        }
    }

    public function test_los_reportes_nuevos_descargan_pdf_y_excel_con_titulo(): void
    {
        $this->cohorte();
        $admin = $this->admin();

        foreach (['usuarios' => 'Reporte de usuarios', 'ediciones' => 'Reporte de ediciones', 'matriculas-nominal' => 'Reporte de matrículas nominal'] as $slug => $titulo) {
            $this->actingAs($admin)->get("/api/panel/reportes/{$slug}/pdf")->assertOk()
                ->assertHeader('Content-Type', 'application/pdf');
            $this->assertStringContainsString($titulo, $this->textoExcel("/api/panel/reportes/{$slug}/excel", $admin));
        }
    }

    public function test_los_estados_de_usuario_son_los_de_la_tabla(): void
    {
        $this->assertSame(['activo', 'inactivo'], array_column(EstadoUsuario::cases(), 'value'));
    }
}
