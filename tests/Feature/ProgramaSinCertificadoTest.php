<?php

namespace Tests\Feature;

use App\Enums\Certificado;
use App\Enums\Rol;
use App\Models\Programa;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Spec 023: el formulario ya no envía el certificado y no por eso se borra. */
class ProgramaSinCertificadoTest extends TestCase
{
    use RefreshDatabase;

    public function test_editar_sin_enviar_certificado_conserva_el_que_tenia(): void
    {
        $programa = Programa::create(['codigo' => 'C-1', 'nombre' => 'Antes', 'version' => '1.0', 'certificado_otorga' => Certificado::Certificado]);
        $admin = User::factory()->create(['rol' => Rol::Administrador]);

        $this->actingAs($admin)->putJson("/api/panel/catalogo/programas/{$programa->id}", [
            'codigo' => 'C-1', 'nombre' => 'Después', 'version' => '1.0', 'estado_comercial' => 'borrador',
        ])->assertSuccessful();

        $programa->refresh();
        $this->assertSame('Después', $programa->nombre);
        $this->assertSame(Certificado::Certificado, $programa->certificado_otorga);
    }
}
