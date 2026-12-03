<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\ClienteApi;
use App\Models\CompraCrm;
use App\Models\Grupo;
use App\Models\Matricula;
use App\Models\Modulo;
use App\Models\Programa;
use App\Models\User;
use App\Services\MatriculaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ComprasCrmApiTest extends TestCase
{
    use RefreshDatabase;

    private function cabecera(): array
    {
        $cliente = ClienteApi::create(['nombre' => 'CRM de prueba']);

        return ['Authorization' => 'Bearer '.$cliente->createToken('crm')->plainTextToken];
    }

    private function envio(array $compras): array
    {
        return [
            'id_externo_crm' => '6100000',
            'nombres' => 'DEMO-Ana',
            'apellidos' => 'Rojas',
            'email' => 'ana@example.test',
            'documento_identidad' => '6100000',
            'compras' => $compras,
        ];
    }

    private function dosCompras(): array
    {
        $programa = Programa::create(['codigo' => 'P-1', 'nombre' => 'Diplomado', 'version' => '1.0']);
        $programa->modulos()->attach(Modulo::create(['codigo' => 'M-1', 'nombre' => 'Excel'])->id, ['orden' => 1]);
        Modulo::create(['codigo' => 'M-2', 'nombre' => 'SQL']);

        return [
            ['referencia' => '15', 'modulo_codigo' => 'M-1', 'programa_codigo' => 'P-1', 'precio_acordado' => 700],
            ['referencia' => '16', 'modulo_codigo' => 'M-2', 'precio_acordado' => 520.5],
        ];
    }

    private function admin(): User
    {
        return User::factory()->create(['rol' => Rol::Administrador]);
    }

    private function comoAdministrador(): self
    {
        // El token del CRM queda en el guard dentro del mismo test.
        $this->app['auth']->forgetGuards();

        return $this->actingAs($this->admin(), 'web');
    }

    // CA-04 (RF-07, RF-08): estudiante sin matrícula y dos compras pendientes.
    public function test_recibir_compras_crea_estudiante_sin_matricula_y_las_deja_pendientes(): void
    {
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio($this->dosCompras()), $this->cabecera())
            ->assertCreated()
            ->assertJsonPath('matricula', null);

        $this->assertSame(0, Matricula::count());
        $this->assertSame(2, CompraCrm::count());

        $this->comoAdministrador()->getJson('/api/panel/compras-crm')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.estudiante.email', 'ana@example.test')
            ->assertJsonPath('data.0.modulo.codigo', 'M-1')
            ->assertJsonPath('data.0.programa', 'Diplomado')
            ->assertJsonPath('data.0.precio_acordado', 700)
            ->assertJsonPath('data.1.programa', null);
    }

    private function conOrden(array $compra, float $pagado): array
    {
        return $compra + ['orden' => ['numero' => '4', 'total' => 900, 'pagado' => $pagado, 'saldo' => 900 - $pagado]];
    }

    private function grupoDe(string $codigo): Grupo
    {
        return Grupo::create([
            'modulo_id' => Modulo::where('codigo', $codigo)->value('id'),
            'docente_id' => User::factory()->create(['rol' => Rol::Docente])->id,
            'nombre' => 'A', 'modalidad' => 'virtual', 'estado' => 'programado',
        ]);
    }

    // CA-11, CA-12 (RF-18..RF-20): se ve el saldo y un reenvío lo actualiza sin duplicar.
    public function test_muestra_total_pagado_y_saldo_y_el_reenvio_los_actualiza(): void
    {
        $cabecera = $this->cabecera();
        $compra = $this->dosCompras()[0];
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio([$this->conOrden($compra, 300)]), $cabecera)->assertCreated();
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio([$this->conOrden($compra, 600)]), $cabecera)->assertOk();

        $this->assertSame(1, CompraCrm::count());
        $this->comoAdministrador()->getJson('/api/panel/compras-crm')
            ->assertJsonPath('data.0.orden', ['numero' => '4', 'total' => 900, 'pagado' => 600, 'saldo' => 300]);
    }

    public function test_un_envio_sin_orden_no_borra_el_saldo_ya_recibido(): void
    {
        $cabecera = $this->cabecera();
        $compra = $this->dosCompras()[0];
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio([$this->conOrden($compra, 300)]), $cabecera)->assertCreated();
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio([$compra]), $cabecera)->assertOk();

        $this->assertSame(600.0, CompraCrm::first()->orden_saldo);
    }

    // CA-13 (RF-20, RF-21): saldo cero no cobra ni matricula; el saldo se ve en la matrícula.
    public function test_el_saldo_no_genera_cobros_y_aparece_en_el_detalle_de_la_matricula(): void
    {
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio([$this->conOrden($this->dosCompras()[0], 900)]), $this->cabecera())
            ->assertCreated();

        $this->assertSame(0, Matricula::count());
        $this->assertSame(0, \App\Models\Transaccion::count());

        $matricula = app(MatriculaService::class)->inscribirEnGrupoSuelto(
            User::where('email', 'ana@example.test')->first(), $this->grupoDe('M-1'),
        );

        $this->comoAdministrador()->getJson("/api/panel/matriculas/{$matricula->id}")
            ->assertOk()
            ->assertJsonPath('compras_crm.0.orden.saldo', 0)
            ->assertJsonPath('data.estado', 'pendiente');
    }

    // CA-05 (RF-09): repetir el envío no duplica.
    public function test_repetir_el_envio_no_duplica_estudiante_ni_compras(): void
    {
        $cabecera = $this->cabecera();
        $envio = $this->envio($this->dosCompras());

        $this->postJson('/api/v1/estudiantes-convertidos', $envio, $cabecera)->assertCreated();
        $this->postJson('/api/v1/estudiantes-convertidos', $envio, $cabecera)->assertOk();

        $this->assertSame(1, User::where('rol', Rol::Estudiante->value)->count());
        $this->assertSame(2, CompraCrm::count());
    }

    // RF-08: una compra con un módulo inexistente se rechaza sin guardar nada.
    public function test_un_modulo_desconocido_rechaza_todo_el_envio(): void
    {
        $compras = $this->dosCompras();
        $compras[1]['modulo_codigo'] = 'NO-EXISTE';

        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio($compras), $this->cabecera())
            ->assertUnprocessable()
            ->assertJsonValidationErrors('compras.1.modulo_codigo');

        $this->assertSame(0, User::where('rol', Rol::Estudiante->value)->count());
        $this->assertSame(0, CompraCrm::count());
    }

    // C-03: deja de estar pendiente al matricularse en un grupo de ese módulo.
    public function test_la_compra_deja_de_estar_pendiente_al_matricular_el_modulo(): void
    {
        $this->postJson('/api/v1/estudiantes-convertidos', $this->envio($this->dosCompras()), $this->cabecera())->assertCreated();
        $grupo = Grupo::create([
            'modulo_id' => Modulo::where('codigo', 'M-1')->value('id'),
            'docente_id' => User::factory()->create(['rol' => Rol::Docente])->id,
            'nombre' => 'A', 'modalidad' => 'virtual', 'estado' => 'programado',
        ]);

        app(MatriculaService::class)->inscribirEnGrupoSuelto(User::where('email', 'ana@example.test')->first(), $grupo);

        $this->comoAdministrador()->getJson('/api/panel/compras-crm')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.modulo.codigo', 'M-2');
    }

    public function test_solo_el_administrador_ve_las_compras(): void
    {
        $this->getJson('/api/panel/compras-crm')->assertUnauthorized();

        $this->actingAs(User::factory()->create(['rol' => Rol::Estudiante]), 'web')
            ->getJson('/api/panel/compras-crm')
            ->assertForbidden();
    }
}
