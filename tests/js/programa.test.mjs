import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resumenDelPlan } from '../../resources/js/spa/lib/programa.js';

// RF-03, RF-05, CA-02 y casos borde
test('resume la cantidad de módulos y las horas del plan', () => {
    assert.deepEqual(resumenDelPlan([{ duracion_horas: 16 }, { duracion_horas: 24 }]), ['2 módulos', '40 horas']);
    assert.deepEqual(resumenDelPlan([{ duracion_horas: 16 }]), ['1 módulo', '16 horas']);
    assert.deepEqual(resumenDelPlan([]), ['0 módulos']);
    assert.deepEqual(resumenDelPlan([{ duracion_horas: null }]), ['1 módulo']);
});
