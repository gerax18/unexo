<?php

namespace Tests\Feature;

use App\Enums\EstadoComercial;
use App\Enums\EstadoMatricula;
use App\Enums\EstadoPlanificacion;
use App\Enums\Rol;
use App\Http\Resources\CrmModuloResource;
use App\Models\Modulo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 028: temario del módulo en PDF. */
class TemarioTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private const ENLACE = 'https://example.com/temario.pdf';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
    }

    private function pdf(string $nombre = 'temario.pdf', int $kb = 100): UploadedFile
    {
        return UploadedFile::fake()->create($nombre, $kb, 'application/pdf');
    }

    private function alumno(): User
    {
        return User::factory()->create(['rol' => Rol::Estudiante]);
    }

    private function datos(Modulo $modulo, array $extra = []): array
    {
        return $extra + [
            'codigo' => $modulo->codigo,
            'nombre' => $modulo->nombre,
            'estado_comercial' => $modulo->estado_comercial->value,
        ];
    }

    private function guardar(Modulo $modulo, array $extra): TestResponse
    {
        return $this->actingAs($this->admin())->post(
            "/api/panel/catalogo/modulos/{$modulo->id}",
            $this->datos($modulo, $extra) + ['_method' => 'PUT'],
            ['Accept' => 'application/json'],
        );
    }

    private function subir(User $usuario, Modulo $modulo, UploadedFile $archivo): TestResponse
    {
        return $this->actingAs($usuario)->post(
            "/api/panel/modulos/{$modulo->id}/temario",
            ['temario' => $archivo],
            ['Accept' => 'application/json'],
        );
    }

    private function abrir(User $usuario, Modulo $modulo): TestResponse
    {
        return $this->actingAs($usuario)->getJson("/api/panel/modulos/{$modulo->id}/temario");
    }

    /** Módulo suelto con un grupo del docente indicado. */
    private function dictado(User $docente, array $grupo = []): Modulo
    {
        $modulo = $this->modulo(EstadoComercial::Abierto, 'DEMO Dictado');
        $this->grupo($grupo + ['modulo_id' => $modulo->id, 'docente_id' => $docente->id]);

        return $modulo;
    }

    // RF-01, RF-08, CA-01
    public function test_el_administrador_sube_un_pdf_al_crear_y_se_puede_abrir(): void
    {
        $respuesta = $this->actingAs($this->admin())->post('/api/panel/catalogo/modulos', [
            'codigo' => 'DEMO-T1',
            'nombre' => 'DEMO Con temario',
            'estado_comercial' => 'borrador',
            'temario' => $this->pdf(),
        ], ['Accept' => 'application/json'])->assertCreated();

        $modulo = Modulo::where('codigo', 'DEMO-T1')->firstOrFail();
        Storage::assertExists($modulo->temario_archivo);
        $this->assertStringStartsWith('temarios/', $modulo->temario_archivo);
        $this->assertStringNotContainsString('temario.pdf', $modulo->temario_archivo);
        $this->assertTrue($respuesta->json('modulo.tiene_temario_archivo'));
        $this->assertStringEndsWith("/api/panel/modulos/{$modulo->id}/temario", $respuesta->json('modulo.temario_url'));
        $this->assertStringNotContainsString($modulo->temario_archivo, $respuesta->getContent());
        $this->abrir($this->admin(), $modulo)->assertOk()->assertHeader('content-type', 'application/pdf');
    }

    // RF-04, RF-07, CA-03
    public function test_el_archivo_reemplaza_al_enlace_y_a_otro_archivo(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $modulo->update(['pdf_temario_url' => self::ENLACE]);

        $this->guardar($modulo, ['temario' => $this->pdf()])->assertOk();
        $primero = $modulo->fresh()->temario_archivo;
        $this->assertNull($modulo->fresh()->pdf_temario_url);

        $this->guardar($modulo, ['temario' => $this->pdf('nuevo.pdf')])->assertOk();
        Storage::assertMissing($primero);
        Storage::assertExists($modulo->fresh()->temario_archivo);
        $this->assertCount(1, Storage::allFiles('temarios'));
    }

    // RF-04, RF-07: el enlace reemplaza al archivo
    public function test_el_enlace_reemplaza_al_archivo(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $this->guardar($modulo, ['temario' => $this->pdf()])->assertOk();

        $this->guardar($modulo, ['pdf_temario_url' => self::ENLACE])->assertOk();

        $this->assertSame(self::ENLACE, $modulo->fresh()->pdf_temario_url);
        $this->assertNull($modulo->fresh()->temario_archivo);
        $this->assertSame([], Storage::allFiles('temarios'));
    }

    // RF-06: el envío con archivo no cambia los textos de varias líneas
    public function test_los_saltos_de_linea_del_formulario_cuentan_una_sola_vez(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $texto = str_repeat('a', 249)."\n".str_repeat('b', 250);
        $enviado = str_replace("\n", "\r\n", $texto);

        $this->guardar($modulo, ['prerrequisito' => $enviado, 'descripcion' => $enviado])->assertOk();

        $this->assertSame($texto, $modulo->fresh()->prerrequisito);
        $this->assertSame($texto, $modulo->fresh()->descripcion);
    }

    // RF-06, CA-04
    public function test_guardar_otros_datos_conserva_el_temario(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $this->guardar($modulo, ['temario' => $this->pdf()])->assertOk();
        $ruta = $modulo->fresh()->temario_archivo;

        // El formulario envía el enlace vacío cuando hay un archivo.
        $this->guardar($modulo, ['nombre' => 'DEMO Otro nombre', 'pdf_temario_url' => ''])->assertOk();

        $this->assertSame($ruta, $modulo->fresh()->temario_archivo);
        Storage::assertExists($ruta);
    }

    // HU-03
    public function test_el_administrador_quita_el_archivo(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $this->guardar($modulo, ['temario' => $this->pdf()])->assertOk();

        $this->guardar($modulo, ['quitar_temario' => '1'])->assertOk();

        $this->assertNull($modulo->fresh()->temario_archivo);
        $this->assertSame([], Storage::allFiles('temarios'));
    }

    // Casos borde: formato, tamaño y otro dato no válido
    public function test_rechaza_lo_que_no_es_pdf_o_pesa_demasiado_sin_guardar_nada(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $modulo->update(['pdf_temario_url' => self::ENLACE]);

        $this->guardar($modulo, ['temario' => UploadedFile::fake()->create('notas.txt', 10, 'text/plain')])
            ->assertJsonValidationErrors(['temario' => 'El temario debe ser un archivo PDF.']);
        $this->guardar($modulo, ['temario' => $this->pdf(kb: 5121)])
            ->assertJsonValidationErrors(['temario' => 'El temario no puede pesar más de 5 MB.']);
        $this->guardar($modulo, ['temario' => $this->pdf(), 'nombre' => ''])->assertJsonValidationErrors(['nombre']);
        $this->guardar($modulo, ['temario' => $this->pdf(), 'pdf_temario_url' => self::ENLACE])
            ->assertJsonValidationErrors(['pdf_temario_url']);

        $this->assertSame(self::ENLACE, $modulo->fresh()->pdf_temario_url);
        $this->assertNull($modulo->fresh()->temario_archivo);
        $this->assertSame([], Storage::allFiles('temarios'));
    }

    // RF-03, CA-02
    public function test_el_docente_que_dicta_sube_y_quita_y_su_estudiante_lo_abre(): void
    {
        $docente = $this->docente();
        $modulo = $this->dictado($docente);
        $alumno = $this->alumno();
        $matricula = $this->matricula(['estudiante_id' => $alumno->id, 'estado' => EstadoMatricula::Activo]);
        $this->inscribir($matricula, $modulo->grupos()->firstOrFail());

        $this->subir($docente, $modulo, $this->pdf())->assertOk();
        $this->abrir($alumno, $modulo)->assertOk();
        $this->abrir($docente, $modulo)->assertOk();

        $detalle = $this->actingAs($docente)->getJson("/api/panel/catalogo-publico/modulos/{$modulo->id}")->assertOk();
        $this->assertTrue($detalle->json('puede_editar_temario'));
        $this->assertTrue($detalle->json('tiene_temario'));
        $this->assertFalse($this->actingAs($alumno)->getJson("/api/panel/catalogo-publico/modulos/{$modulo->id}")->json('puede_editar_temario'));

        $this->actingAs($docente)->deleteJson("/api/panel/modulos/{$modulo->id}/temario")->assertOk();
        $this->assertNull($modulo->fresh()->temario_archivo);
        $this->assertSame([], Storage::allFiles('temarios'));
        $this->abrir($alumno, $modulo)->assertNotFound();
    }

    // RF-03: quien dicta puede quitar el enlace que puso el Administrador
    public function test_el_docente_que_dicta_quita_un_enlace(): void
    {
        $docente = $this->docente();
        $modulo = $this->dictado($docente);
        $modulo->update(['pdf_temario_url' => self::ENLACE]);

        $this->actingAs($docente)->deleteJson("/api/panel/modulos/{$modulo->id}/temario")->assertOk();

        $this->assertNull($modulo->fresh()->pdf_temario_url);
    }

    // RF-10, CA-06 y grupo cancelado
    public function test_quien_no_dicta_no_puede_cambiar_el_temario(): void
    {
        $docente = $this->docente();
        $modulo = $this->dictado($docente);
        $modulo->update(['pdf_temario_url' => self::ENLACE]);
        $cancelado = $this->docente();
        $this->grupo(['modulo_id' => $modulo->id, 'docente_id' => $cancelado->id, 'estado' => EstadoPlanificacion::Cancelado]);
        $alumno = $this->alumno();
        $this->inscribir(
            $this->matricula(['estudiante_id' => $alumno->id, 'estado' => EstadoMatricula::Activo]),
            $modulo->grupos()->firstOrFail(),
        );

        foreach ([$this->docente(), $cancelado, $alumno] as $ajeno) {
            $this->subir($ajeno, $modulo, $this->pdf())->assertForbidden();
            $this->actingAs($ajeno)->deleteJson("/api/panel/modulos/{$modulo->id}/temario")->assertForbidden();
        }

        $this->assertSame(self::ENLACE, $modulo->fresh()->pdf_temario_url);
        $this->assertSame([], Storage::allFiles('temarios'));
    }

    // RF-09, CA-05
    public function test_el_archivo_no_se_entrega_sin_sesion_ni_a_quien_no_ve_el_modulo(): void
    {
        $modulo = $this->modulo(nombre: 'DEMO M');
        $modulo->forceFill(['temario_archivo' => $this->pdf()->store('temarios')])->save();

        $this->getJson("/api/panel/modulos/{$modulo->id}/temario")->assertUnauthorized();
        $this->abrir($this->alumno(), $modulo)->assertForbidden();
        $this->abrir($this->docente(), $modulo)->assertForbidden();
    }

    // RF-09: el plan de un programa propio se ve completo
    public function test_el_estudiante_abre_el_temario_de_cualquier_modulo_de_su_programa(): void
    {
        $programa = $this->programa(nombre: 'DEMO P');
        $modulo = $this->modulo(nombre: 'DEMO Sin grupo');
        $programa->modulos()->attach($modulo->id, ['orden' => 1]);
        $modulo->forceFill(['temario_archivo' => $this->pdf()->store('temarios')])->save();
        $alumno = $this->alumno();
        $matricula = $this->matricula(['estudiante_id' => $alumno->id, 'cohorte' => $this->cohorte($programa, 'DEMO E')]);

        $this->abrir($alumno, $modulo)->assertOk();

        $matricula->update(['estado' => EstadoMatricula::Retirado]);
        $this->abrir($alumno, $modulo)->assertForbidden();
    }

    // RF-11, CA-07
    public function test_el_crm_no_recibe_enlace_de_un_archivo_subido(): void
    {
        $modulo = $this->modulo(EstadoComercial::Abierto, 'DEMO M');
        $modulo->update(['pdf_temario_url' => self::ENLACE]);
        $this->guardar($modulo, ['temario' => $this->pdf()])->assertOk();

        $enviado = (new CrmModuloResource($modulo->fresh()->load('programas', 'grupos')))->response()->getContent();

        $this->assertNull(json_decode($enviado, true)['data']['pdf_temario_url']);
        $this->assertStringNotContainsString('temarios', $enviado);
    }
}
