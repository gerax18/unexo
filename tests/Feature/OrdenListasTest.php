<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Aula;
use App\Models\Programa;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrdenListasTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['rol' => Rol::Administrador, 'apellidos' => 'Mmm']);
    }

    private function programas(string ...$nombres): void
    {
        foreach ($nombres as $i => $nombre) {
            $this->travel(1)->minutes();
            Programa::create(['codigo' => "O-$i", 'nombre' => $nombre, 'version' => '1.0']);
        }
    }

    private function nombres(string $consulta = ''): array
    {
        return $this->actingAs($this->admin())
            ->getJson("/api/panel/catalogo/programas$consulta")
            ->assertOk()
            ->json('data.*.nombre');
    }

    public function test_por_defecto_se_muestran_cinco_y_lo_recien_creado_va_primero(): void
    {
        $this->programas('Beta', 'Zeta', 'Alfa', 'Gama', 'Delta', 'Epsilon');

        $this->assertSame(['Epsilon', 'Delta', 'Gama', 'Alfa', 'Zeta'], $this->nombres());
    }

    public function test_se_ordena_por_nombre_en_ambos_sentidos_sobre_todos_los_registros(): void
    {
        $this->programas('Beta', 'Zeta', 'Alfa', 'Gama', 'Delta', 'Epsilon');

        $this->assertSame(['Alfa', 'Beta', 'Delta', 'Epsilon', 'Gama'], $this->nombres('?orden=nombre'));
        $this->assertSame(['Zeta', 'Gama', 'Epsilon', 'Delta', 'Beta'], $this->nombres('?orden=nombre&dir=desc'));
        $this->assertSame(['Beta', 'Zeta', 'Alfa', 'Gama', 'Delta'], $this->nombres('?orden=creacion&dir=asc'));
    }

    public function test_un_orden_no_permitido_usa_el_orden_por_defecto(): void
    {
        $this->programas('Beta', 'Alfa');

        $this->assertSame(['Alfa', 'Beta'], $this->nombres('?orden=password&dir=cualquiera'));
    }

    public function test_las_demas_listas_aceptan_ordenar_por_nombre(): void
    {
        $this->travel(1)->minutes();
        Aula::create(['nombre' => 'Aula A']);
        $this->travel(1)->minutes();
        Aula::create(['nombre' => 'Aula B']);
        $admin = $this->admin();

        $this->actingAs($admin)->getJson('/api/panel/aulas')->assertJsonPath('data.0.nombre', 'Aula B');
        $this->actingAs($admin)->getJson('/api/panel/aulas?orden=nombre')->assertJsonPath('data.0.nombre', 'Aula A');

        foreach (['usuarios', 'catalogo/modulos', 'cohortes', 'grupos', 'matriculas', 'clientes-crm', 'aulas', 'clientes-api'] as $lista) {
            foreach (['creacion', 'nombre'] as $orden) {
                $this->actingAs($admin)->getJson("/api/panel/$lista?orden=$orden&dir=desc")->assertOk();
            }
        }
    }
}
