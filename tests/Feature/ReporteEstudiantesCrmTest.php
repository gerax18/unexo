<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\ClienteCrm;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 025: quinto reporte, "Estudiantes del CRM". */
class ReporteEstudiantesCrmTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private const RUTA = '/api/panel/reportes/estudiantes-crm';

    private function reporte(array $filtros = []): TestResponse
    {
        return $this->actingAs($this->admin())->getJson(self::RUTA.'?'.http_build_query($filtros));
    }

    private function cliente(string $id, array $datos = []): ClienteCrm
    {
        return ClienteCrm::create([
            'id_externo_crm' => $id, 'nombres' => 'DEMO', 'apellidos' => $id, 'email' => "{$id}@demo.test",
            'telefono' => '70000000', 'estado' => 'Interesado', 'origen' => 'Facebook', 'profesion' => 'Contador',
            'ubicacion' => 'Santa Cruz', 'fecha_registro' => '2026-03-10', ...$datos,
        ]);
    }

    private function nombres(TestResponse $respuesta): array
    {
        $respuesta->assertOk();

        return array_column($respuesta->json('secciones.0.filas') ?? [], 0);
    }

    // RF-10, RNF-01
    public function test_lista_los_estudiantes_sin_datos_de_contacto(): void
    {
        $this->cliente('B', ['ubicacion' => null, 'profesion' => null, 'origen' => null, 'fecha_registro' => null]);
        $this->cliente('A');

        $respuesta = $this->reporte()->assertOk();

        $this->assertSame(
            ['Nombre completo', 'Ciudad', 'Profesión', 'Cómo llegó', 'Estado', 'Fecha de registro'],
            array_column($respuesta->json('secciones.0.columnas'), 'titulo'),
        );
        $this->assertSame([
            ['DEMO A', 'Santa Cruz', 'Contador', 'Facebook', 'Interesado', '10/03/2026'],
            ['DEMO B', '—', '—', '—', 'Interesado', '—'],
        ], $respuesta->json('secciones.0.filas'));
        $respuesta->assertJsonPath('totales', [['etiqueta' => 'Total de estudiantes', 'valor' => 2]]);
        $this->assertStringNotContainsString('demo.test', $respuesta->getContent());
        $this->assertStringNotContainsString('70000000', $respuesta->getContent());
    }

    // RF-11, CA-05
    public function test_filtra_por_ciudad_profesion_origen_estado_y_fecha(): void
    {
        $this->cliente('Base');
        $this->cliente('Ciudad', ['ubicacion' => 'Montero']);
        $this->cliente('Profesion', ['profesion' => 'Abogado']);
        $this->cliente('Origen', ['origen' => 'Feria']);
        $this->cliente('Estado', ['estado' => 'Inscrito']);
        $this->cliente('Fecha', ['fecha_registro' => '2026-05-01']);

        $this->assertSame(['DEMO Ciudad'], $this->nombres($this->reporte(['ciudad' => 'Montero'])));
        $this->assertSame(['DEMO Profesion'], $this->nombres($this->reporte(['profesion' => 'Abogado'])));
        $this->assertSame(['DEMO Origen'], $this->nombres($this->reporte(['origen' => 'Feria'])));
        $this->assertSame(['DEMO Estado'], $this->nombres($this->reporte(['estado' => 'Inscrito'])));
        $this->assertSame(['DEMO Fecha'], $this->nombres($this->reporte(['desde' => '2026-04-01', 'hasta' => '2026-05-31'])));
    }

    // RF-11, RF-18
    public function test_las_opciones_salen_de_los_datos_y_los_filtros_figuran_en_el_encabezado(): void
    {
        $this->cliente('A', ['ubicacion' => 'Montero']);
        $this->cliente('B', ['ubicacion' => null]);

        $respuesta = $this->reporte(['ciudad' => 'Montero'])->assertOk();

        $this->assertSame([['value' => 'Montero', 'label' => 'Montero']], $respuesta->json('opciones.ciudades'));
        foreach (['profesiones' => 'Contador', 'origenes' => 'Facebook', 'estados' => 'Interesado'] as $lista => $valor) {
            $this->assertSame([['value' => $valor, 'label' => $valor]], $respuesta->json("opciones.{$lista}"));
        }
        $this->assertContains(['etiqueta' => 'Ciudad', 'valor' => 'Montero'], $respuesta->json('filtros_aplicados'));
    }

    // Casos borde: filtro inválido, sin datos y acceso.
    public function test_rechaza_opciones_desconocidas_avisa_sin_datos_y_solo_entra_el_administrador(): void
    {
        $this->reporte()->assertOk()->assertJsonPath('sin_datos', true);
        $this->cliente('A');

        foreach (['ciudad', 'profesion', 'origen', 'estado'] as $campo) {
            $this->reporte([$campo => 'No existe'])->assertStatus(422)
                ->assertJsonPath("errors.{$campo}.0", 'El filtro elegido no es válido.');
        }
        $this->reporte(['desde' => '2026-05-01', 'hasta' => '2026-04-01'])->assertJsonValidationErrors('hasta');
        $this->actingAs(User::factory()->create(['rol' => Rol::Estudiante]))->getJson(self::RUTA)->assertForbidden();
    }

    // RF-18
    public function test_se_descarga_en_pdf_y_excel(): void
    {
        $this->cliente('A');

        foreach (['pdf', 'excel'] as $formato) {
            $this->actingAs($this->admin())->get(self::RUTA."/{$formato}")->assertOk();
        }
    }
}
