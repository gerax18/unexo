<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\ClienteApi;
use App\Models\ClienteCrm;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientesCrmApiTest extends TestCase
{
    use RefreshDatabase;

    private ?array $cabecera = null;

    private function cabecera(): array
    {
        return $this->cabecera ??= $this->nuevaCabecera();
    }

    private function nuevaCabecera(): array
    {
        $cliente = ClienteApi::create(['nombre' => 'CRM de prueba']);

        return ['Authorization' => 'Bearer '.$cliente->createToken('crm')->plainTextToken];
    }

    private function cliente(string $id, array $cambios = []): array
    {
        return $cambios + [
            'id_externo_crm' => $id,
            'nombres' => 'DEMO-Ana',
            'apellidos' => 'Rojas',
            'email' => "c{$id}@example.test",
            'telefono' => '71000000',
            'estado' => 'Nuevo',
            'origen' => 'Facebook',
            'fecha_registro' => '2026-12-01',
        ];
    }

    private function enviar(array $clientes)
    {
        return $this->postJson('/api/v1/clientes-crm', ['clientes' => $clientes], $this->cabecera());
    }

    private function como(Rol $rol): self
    {
        // El token del CRM queda en el guard dentro del mismo test.
        $this->app['auth']->forgetGuards();

        return $this->actingAs(User::factory()->create(['rol' => $rol]), 'web');
    }

    // CA-07 (RF-15, RF-16): repetir no duplica y no se crea ninguna cuenta.
    public function test_repetir_el_envio_actualiza_sin_duplicar_ni_crear_cuentas(): void
    {
        $this->enviar([$this->cliente('1'), $this->cliente('2')])->assertOk()->assertJsonPath('recibidos', 2);
        $this->enviar([$this->cliente('1', ['estado' => 'Interesado'])])->assertOk();

        $this->assertSame(2, ClienteCrm::count());
        $this->assertSame('Interesado', ClienteCrm::where('id_externo_crm', '1')->value('estado'));
        $this->assertSame(0, User::count());
    }

    public function test_un_envio_con_un_dato_invalido_no_guarda_nada(): void
    {
        $this->enviar([$this->cliente('1'), $this->cliente('2', ['nombres' => ''])])->assertUnprocessable();

        $this->assertSame(0, ClienteCrm::count());
    }

    public function test_sin_token_no_se_reciben_clientes(): void
    {
        $this->postJson('/api/v1/clientes-crm', ['clientes' => [$this->cliente('1')]])->assertUnauthorized();
    }

    // CA-10 (RF-17): listado de solo lectura con búsqueda, estado y marca de estudiante.
    public function test_el_administrador_lista_busca_filtra_y_ve_quien_es_estudiante(): void
    {
        $this->enviar([
            $this->cliente('1', ['nombres' => 'DEMO-Bruno', 'estado' => 'Convertido']),
            $this->cliente('2'),
        ])->assertOk();
        User::factory()->create(['rol' => Rol::Estudiante, 'id_externo_crm' => '1']);

        $admin = $this->como(Rol::Administrador);

        $admin->getJson('/api/panel/clientes-crm')->assertOk()->assertJsonCount(2, 'data');
        $admin->getJson('/api/panel/clientes-crm?q=bruno')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.es_estudiante', true);
        $admin->getJson('/api/panel/clientes-crm?estado=Nuevo')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.es_estudiante', false)
            ->assertJsonPath('estados', ['Convertido', 'Nuevo']);
    }

    public function test_solo_el_administrador_ve_los_clientes_y_tiene_el_enlace_en_el_menu(): void
    {
        $this->como(Rol::Estudiante)->getJson('/api/panel/clientes-crm')->assertForbidden();

        $menu = $this->como(Rol::Administrador)->getJson('/api/panel/menu')->assertOk()->json('menu');

        $this->assertContains('/clientes-crm', array_column($menu, 'ruta'));
    }
}
