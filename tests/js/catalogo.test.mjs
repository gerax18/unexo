import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elementosDelCatalogo, ordenarElementos } from '../../resources/js/spa/lib/catalogo.js';

const datos = {
    programas: [
        {
            id: 'p1',
            codigo: 'DEMO-P1',
            version: '1.0',
            nombre: 'Zeta',
            duracion_total_horas: 120,
            modulos: [{}, {}, {}],
            ediciones: [{ estado_label: 'Programado', fecha_inicio: '2026-09-01' }],
        },
        { id: 'p2', codigo: 'DEMO-P2', nombre: 'Álgebra', duracion_total_horas: 0, modulos: [{}], ediciones: [], pendiente_pago: true },
    ],
    modulos: [
        { id: 'm1', codigo: 'DEMO-M1', nombre: 'Excel', duracion_horas: 24, grupos_sueltos: [{ fase_etiqueta: 'En curso', periodo_inicio: '2026-06-01' }] },
        { id: 'm2', codigo: 'DEMO-M2', nombre: 'Redes', duracion_horas: null, grupos_sueltos: [] },
    ],
};

const de = (id) => elementosDelCatalogo(datos).find((e) => e.id === id);

test('cada tarjeta lleva el tipo, un solo dato y un estado', () => {
    assert.equal(de('p1').linea, 'Programa · 3 módulos');
    assert.equal(de('p2').linea, 'Programa · 1 módulo');
    assert.equal(de('m1').linea, 'Módulo · 24 h');
    assert.equal(de('m2').linea, 'Módulo');
    assert.equal(de('p1').estado, 'Programado');
    assert.equal(de('p2').estado, 'Sin edición vigente');
    assert.equal(de('m1').estado, 'En curso');
    assert.equal(de('m2').estado, 'Sin grupo abierto');
    assert.equal(de('p2').pendientePago, true);
});

test('la lista tiene código, cantidad de módulos y horas, sin ceros inventados', () => {
    assert.deepEqual([de('p1').codigo, de('p1').cantidadModulos, de('p1').horas], ['DEMO-P1', 3, 120]);
    assert.equal(de('p2').horas, null);
    assert.deepEqual([de('m1').cantidadModulos, de('m1').horas], [null, 24]);
    assert.equal(de('p1').ruta, '/catalogo/programas/p1');
    assert.equal(de('m1').ruta, '/catalogo/modulos/m1');
});

test('el estado de un grupo sin fase usa su etiqueta de estado', () => {
    const [propio] = elementosDelCatalogo({ programas: [], modulos: [{ id: 'm', grupos_sueltos: [{ estado_label: 'Finalizado' }] }] });
    assert.equal(propio.estado, 'Finalizado');
});

test('ordena por nombre sin que las tildes alteren, o por fecha de inicio con lo sin fecha al final', () => {
    const elementos = elementosDelCatalogo(datos);
    assert.deepEqual(ordenarElementos(elementos, '').map((e) => e.nombre), ['Álgebra', 'Excel', 'Redes', 'Zeta']);
    assert.deepEqual(ordenarElementos(elementos, 'inicio').map((e) => e.nombre), ['Excel', 'Zeta', 'Álgebra', 'Redes']);
});
