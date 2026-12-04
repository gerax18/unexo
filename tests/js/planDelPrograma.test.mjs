import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESTADOS_DE_MODULO, filtrarPlan, paginaDePosicion } from '../../resources/js/spa/lib/programa.js';

const plan = [
    { id: 1, codigo: 'M04', nombre: 'Comunicación efectiva', estado_comercial: 'abierto' },
    { id: 2, codigo: 'M02', nombre: 'Excel Intermedio', estado_comercial: 'borrador' },
];

const ids = (filtros) => filtrarPlan(plan, filtros).map((m) => m.id);

// RF-03, CA-02
test('busca módulos del plan por nombre o código sin mayúsculas ni tildes', () => {
    assert.deepEqual(ids({ busqueda: 'COMUNICACION' }), [1]);
    assert.deepEqual(ids({ busqueda: 'm02' }), [2]);
    assert.deepEqual(ids({}), [1, 2]);
});

// RF-04, CA-03
test('filtra por el estado del módulo', () => {
    assert.deepEqual(ESTADOS_DE_MODULO.map((e) => e.etiqueta), ['Todos', 'Borrador', 'Abierto', 'Cerrado']);
    assert.deepEqual(ids({ estado: 'borrador' }), [2]);
    assert.deepEqual(ids({ estado: 'cerrado' }), []);
});

// RF-08, CA-04
test('calcula la página en la que queda una posición del plan', () => {
    assert.equal(paginaDePosicion(5, 5), 1);
    assert.equal(paginaDePosicion(6, 5), 2);
    assert.equal(paginaDePosicion(1, 5), 1);
});
