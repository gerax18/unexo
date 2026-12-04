<?php

namespace Tests\Feature;

use App\Models\Aula;
use App\Models\ClienteCrm;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreaDatosDeReportes;
use Tests\TestCase;

/** Spec 025 RF-19: cada lista de filtro ofrece solo lo que existe junto con lo elegido en las otras. */
class ReportesFiltrosDependientesTest extends TestCase
{
    use CreaDatosDeReportes;
    use RefreshDatabase;

    private function opciones(string $slug, array $filtros = []): array
    {
        return $this->actingAs($this->admin())->getJson("/api/panel/reportes/{$slug}?".http_build_query($filtros))
            ->assertOk()->json('opciones');
    }

    private function ids(array $opciones, string $lista): array
    {
        return array_column($opciones[$lista], 'id');
    }

    public function test_grupos_ofrece_solo_lo_del_docente_o_modulo_elegido(): void
    {
        $ana = $this->docente();
        $beto = $this->docente();
        [$excel, $word] = [$this->modulo(nombre: 'DEMO Excel'), $this->modulo(nombre: 'DEMO Word')];
        [$a1, $a2] = [Aula::create(['nombre' => 'DEMO A1', 'capacidad' => 20]), Aula::create(['nombre' => 'DEMO A2', 'capacidad' => 20])];
        $deAna = $this->grupo(['cohorte' => $this->cohorte(), 'docente_id' => $ana->id, 'modulo_id' => $excel->id, 'aula_id' => $a1->id]);
        $deBeto = $this->grupo(['cohorte' => $this->cohorte(), 'docente_id' => $beto->id, 'modulo_id' => $word->id, 'aula_id' => $a2->id]);

        $porDocente = $this->opciones('ocupacion', ['docente_id' => $ana->id]);
        $this->assertSame([$excel->id], $this->ids($porDocente, 'modulos'));
        $this->assertSame([$a1->id], $this->ids($porDocente, 'aulas'));
        $this->assertSame([$deAna->cohorte_id], $this->ids($porDocente, 'cohortes'));
        // La lista del propio filtro sigue completa, para poder cambiarlo.
        $this->assertEqualsCanonicalizing([$ana->id, $beto->id], $this->ids($porDocente, 'docentes'));

        $porModulo = $this->opciones('ocupacion', ['modulo_id' => $word->id]);
        $this->assertSame([$beto->id], $this->ids($porModulo, 'docentes'));
        $this->assertSame([$a2->id], $this->ids($porModulo, 'aulas'));
        $this->assertSame([$deBeto->cohorte_id], $this->ids($porModulo, 'cohortes'));

        // Una dirección guardada con una combinación imposible conserva el nombre de lo elegido.
        $imposible = $this->opciones('ocupacion', ['docente_id' => $ana->id, 'modulo_id' => $word->id]);
        $this->assertContains($word->id, $this->ids($imposible, 'modulos'));
        $this->assertContains($ana->id, $this->ids($imposible, 'docentes'));
    }

    public function test_matriculas_relaciona_programa_edicion_y_modulo(): void
    {
        [$excel, $word] = [$this->modulo(nombre: 'DEMO Excel'), $this->modulo(nombre: 'DEMO Word')];
        $uno = $this->cohorte($this->programa(nombre: 'DEMO Uno'), 'A');
        $dos = $this->cohorte($this->programa(nombre: 'DEMO Dos'), 'B');
        $this->grupo(['cohorte_id' => $uno->id, 'modulo_id' => $excel->id]);
        $this->grupo(['cohorte_id' => $dos->id, 'modulo_id' => $word->id]);

        $porPrograma = $this->opciones('matriculas', ['programa_id' => $uno->programa_id]);
        $this->assertSame([$uno->id], $this->ids($porPrograma, 'cohortes'));
        $this->assertSame([$excel->id], $this->ids($porPrograma, 'modulos'));

        $porModulo = $this->opciones('matriculas', ['modulo_id' => $word->id]);
        $this->assertSame([$dos->programa_id], $this->ids($porModulo, 'programas'));
        $this->assertSame([$dos->id], $this->ids($porModulo, 'cohortes'));

        $this->assertSame([$excel->id], $this->ids($this->opciones('matriculas', ['cohorte_id' => $uno->id]), 'modulos'));
    }

    public function test_estudiantes_del_crm_relaciona_ciudad_profesion_y_origen(): void
    {
        foreach ([['1', 'Montero', 'Contador', 'Web'], ['2', 'Santa Cruz', 'Abogado', 'Feria']] as [$id, $ciudad, $profesion, $origen]) {
            ClienteCrm::create(['id_externo_crm' => $id, 'nombres' => 'DEMO', 'estado' => 'Nuevo',
                'ubicacion' => $ciudad, 'profesion' => $profesion, 'origen' => $origen]);
        }

        $opciones = $this->opciones('estudiantes-crm', ['ciudad' => 'Montero']);

        $this->assertSame(['Contador'], array_column($opciones['profesiones'], 'value'));
        $this->assertSame(['Web'], array_column($opciones['origenes'], 'value'));
        $this->assertSame(['Montero', 'Santa Cruz'], array_column($opciones['ciudades'], 'value'));

        $imposible = $this->opciones('estudiantes-crm', ['ciudad' => 'Montero', 'profesion' => 'Abogado']);
        $this->assertContains('Abogado', array_column($imposible['profesiones'], 'value'));
    }
}
