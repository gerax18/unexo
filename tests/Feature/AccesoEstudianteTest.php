<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Mail\EnlaceAcceso;
use App\Models\ClienteApi;
use App\Models\User;
use App\Services\AccesoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class AccesoEstudianteTest extends TestCase
{
    use RefreshDatabase;

    private const CORREO = 'demo.nuevo@example.test';

    private function enviarDesdeCrm(): TestResponse
    {
        $token = ClienteApi::firstOrCreate(['nombre' => 'CRM de prueba'])->createToken('crm')->plainTextToken;

        $respuesta = $this->postJson('/api/v1/estudiantes-convertidos', [
            'id_externo_crm' => '9900002',
            'nombres' => 'DEMO-Nuevo',
            'apellidos' => 'Rojas',
            'email' => self::CORREO,
        ], ['Authorization' => 'Bearer '.$token]);
        $this->app['auth']->forgetGuards();

        return $respuesta;
    }

    private function admin(): self
    {
        return $this->actingAs(User::factory()->create(['rol' => Rol::Administrador]), 'web');
    }

    private function definir(string $token, array $cambios = []): TestResponse
    {
        return $this->postJson('/api/panel/acceso/contrasena', $cambios + [
            'correo' => self::CORREO,
            'token' => $token,
            'password' => 'clave-nueva-1',
            'password_confirmation' => 'clave-nueva-1',
        ]);
    }

    private function estudiante(array $cambios = []): User
    {
        return User::factory()->create($cambios + ['rol' => Rol::Estudiante, 'email' => self::CORREO]);
    }

    // CA-01, CA-05 (RF-01, RF-03, RF-06)
    public function test_el_comprador_nuevo_recibe_un_solo_correo_sin_contrasena(): void
    {
        Mail::fake();

        $this->enviarDesdeCrm()->assertCreated();
        $this->enviarDesdeCrm()->assertOk();

        Mail::assertSent(EnlaceAcceso::class, 1);
        Mail::assertSent(EnlaceAcceso::class, function (EnlaceAcceso $correo) {
            $html = $correo->render();

            return $correo->hasTo(self::CORREO)
                && str_contains($html, self::CORREO)
                && str_contains($html, '/crear-contrasena#token=')
                && str_contains($html, '72 horas')
                && str_contains($html, 'DEMO-Nuevo');
        });
    }

    // CA-03, CA-04 (RF-04, RF-05)
    public function test_el_enlace_define_la_contrasena_una_sola_vez(): void
    {
        $usuario = $this->estudiante();
        $token = Password::createToken($usuario);

        $this->definir($token)->assertOk();
        $this->assertTrue(Hash::check('clave-nueva-1', $usuario->fresh()->password));
        $this->postJson('/api/panel/login', ['usuario' => self::CORREO, 'password' => 'clave-nueva-1'])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->definir($token, ['password' => 'otra-clave-2', 'password_confirmation' => 'otra-clave-2'])
            ->assertUnprocessable()->assertJsonValidationErrors('token');
        $this->assertTrue(Hash::check('clave-nueva-1', $usuario->fresh()->password));
    }

    public function test_el_enlace_vence_a_las_72_horas(): void
    {
        $usuario = $this->estudiante();
        $vigente = Password::createToken($usuario);
        $this->travel(71)->hours();
        $this->definir($vigente)->assertOk();

        $vencido = Password::createToken($usuario);
        $this->travel(73)->hours();
        $this->definir($vencido)->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_una_contrasena_invalida_conserva_el_enlace(): void
    {
        $token = Password::createToken($this->estudiante());

        $this->definir($token, ['password' => 'corta', 'password_confirmation' => 'corta'])
            ->assertJsonValidationErrors('password');
        $this->definir($token, ['password_confirmation' => 'distinta-123'])->assertJsonValidationErrors('password');
        $this->definir($token)->assertOk();
    }

    public function test_una_cuenta_inactiva_no_recibe_ni_usa_enlaces(): void
    {
        Mail::fake();
        $usuario = $this->estudiante(['estado' => 'inactivo']);

        $this->definir(Password::createToken($usuario))->assertUnprocessable();
        $this->postJson('/api/panel/acceso/olvide', ['correo' => self::CORREO])->assertOk();
        $this->admin()->postJson("/api/panel/usuarios/{$usuario->id}/enlace-acceso")->assertUnprocessable();

        Mail::assertNothingSent();
    }

    // CA-06 (RF-07, RNF-03)
    public function test_pedir_un_enlace_responde_igual_exista_o_no_la_cuenta(): void
    {
        Mail::fake();
        $this->estudiante(['correo_institucional' => 'dnuevo@nexo.edu.test']);

        $inexistente = $this->postJson('/api/panel/acceso/olvide', ['correo' => 'nadie@example.test'])->assertOk();
        Mail::assertNothingSent();

        $existente = $this->postJson('/api/panel/acceso/olvide', ['correo' => 'dnuevo@nexo.edu.test'])->assertOk();
        $this->postJson('/api/panel/acceso/olvide', ['correo' => 'dnuevo@nexo.edu.test'])->assertOk();

        $this->assertSame($inexistente->json(), $existente->json());
        Mail::assertSent(EnlaceAcceso::class, 1);
        Mail::assertSent(EnlaceAcceso::class, fn (EnlaceAcceso $c) => $c->hasTo(self::CORREO));
    }

    // CA-02 (RF-02)
    public function test_el_administrador_crea_un_estudiante_sin_contrasena(): void
    {
        Mail::fake();
        $datos = ['rol' => 'estudiante', 'nombres' => 'DEMO-Eva', 'apellidos' => 'Paz', 'email' => self::CORREO];

        $this->admin()->postJson('/api/panel/usuarios', $datos)->assertCreated();

        Mail::assertSent(EnlaceAcceso::class, fn (EnlaceAcceso $c) => $c->hasTo(self::CORREO));
        $this->postJson('/api/panel/usuarios', ['rol' => 'docente', 'email' => 'd@example.test'] + $datos)
            ->assertJsonValidationErrors('password');
    }

    // CA-07 (RF-08)
    public function test_reenviar_invalida_el_enlace_anterior(): void
    {
        Mail::fake();
        $usuario = $this->estudiante();
        $anterior = Password::createToken($usuario);

        $this->admin()->postJson("/api/panel/usuarios/{$usuario->id}/enlace-acceso")->assertOk();

        Mail::assertSent(EnlaceAcceso::class, 1);
        $nuevo = Mail::sent(EnlaceAcceso::class)->first()->token;
        $this->app['auth']->forgetGuards();
        $this->definir($anterior)->assertUnprocessable();
        $this->definir($nuevo)->assertOk();
    }

    public function test_solo_el_administrador_reenvia_el_enlace(): void
    {
        $usuario = $this->estudiante();

        $this->actingAs($usuario, 'web')->postJson("/api/panel/usuarios/{$usuario->id}/enlace-acceso")->assertForbidden();
    }

    // CA-08 (RF-09, RNF-04)
    public function test_si_el_correo_falla_la_cuenta_se_crea_y_el_fallo_queda_visible(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);

        $this->enviarDesdeCrm()->assertCreated();

        $usuario = User::where('email', self::CORREO)->firstOrFail();
        $this->assertNotNull($usuario->acceso_fallo_at);
        $this->admin()->getJson("/api/panel/usuarios/{$usuario->id}")->assertJsonPath('data.aviso_acceso_fallo', true);
        $this->postJson("/api/panel/usuarios/{$usuario->id}/enlace-acceso")->assertStatus(502);

        config(['mail.default' => 'array']);
        app('mail.manager')->forgetMailers();
        $this->postJson("/api/panel/usuarios/{$usuario->id}/enlace-acceso")->assertOk();
        $this->assertNull($usuario->fresh()->acceso_fallo_at);
    }

    // RNF-02, RF-09: en uso real el correo "de registro" no entrega nada y dejaría el enlace en los registros.
    public function test_en_produccion_sin_servidor_de_correo_no_se_escribe_el_enlace_y_queda_el_fallo(): void
    {
        Mail::fake();
        $usuario = $this->estudiante();
        $this->app['env'] = 'production';
        config(['mail.default' => 'log']);

        $this->assertFalse(app(AccesoService::class)->enviarEnlace($usuario));

        Mail::assertNothingSent();
        $this->assertNotNull($usuario->fresh()->acceso_fallo_at);
    }

    // RNF-04, RF-07: el cliente da la respuesta por completa sin esperar el envío.
    public function test_las_respuestas_que_envian_despues_declaran_su_longitud(): void
    {
        Mail::fake();

        $respuestas = [$this->enviarDesdeCrm(), $this->postJson('/api/panel/acceso/olvide', ['correo' => self::CORREO])];

        foreach ($respuestas as $respuesta) {
            $respuesta->assertHeader('Content-Length', (string) strlen($respuesta->getContent()))
                ->assertHeader('Connection', 'close');
        }
        $this->assertNotNull(config('mail.mailers.smtp.timeout'));
    }
}
