import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guiaAbierta, pasosDeLaGuia } from '../../resources/js/spa/lib/primerosPasos.js';

const todos = (valor) => ({ equipo: valor, modulos: valor, programa: valor, edicion: valor, matriculas: valor });

// RF-01, RF-02, CA-01
test('lista los cinco pasos en orden con lo cumplido', () => {
    const pasos = pasosDeLaGuia({ ...todos(false), equipo: true });

    assert.deepEqual(pasos.map((p) => p.clave), ['equipo', 'modulos', 'programa', 'edicion', 'matriculas']);
    assert.deepEqual(pasos.map((p) => p.cumplido), [true, false, false, false, false]);
    assert.ok(pasos.every((p) => p.titulo && p.detalle && p.acciones.length > 0));
});

// RF-04, RF-06, CA-03, CA-04 y caso borde sin datos
test('se abre sola solo con pasos pendientes y sin haberla ocultado', () => {
    assert.equal(guiaAbierta(pasosDeLaGuia(todos(false)), false), true);
    assert.equal(guiaAbierta(pasosDeLaGuia(todos(false)), true), false);
    assert.equal(guiaAbierta(pasosDeLaGuia(todos(true)), false), false);
    assert.deepEqual(pasosDeLaGuia(null), []);
    assert.equal(guiaAbierta([], false), false);
});
