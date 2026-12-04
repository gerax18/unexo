// Spec 023 (RF-18, RF-20). Ejecutar: node --test tests/js/fechas.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATAJOS_DE_FECHA, PERIODOS, atajoAplicado, periodoAplicado, rangoDeAtajo, rangoDePeriodo } from '../../resources/js/spa/lib/fechas.js';
import { avisoDeControl } from '../../resources/js/spa/validacionCampo.js';

// Casi medianoche y a principios de año: la fecha es la local, no la UTC.
const HOY = new Date(2027, 0, 3, 23, 30);

test('RF-20: cada atajo cuenta el día de hoy', () => {
    assert.deepEqual(ATAJOS_DE_FECHA.map(([, etiqueta]) => etiqueta), ['Hoy', 'Últimos 7 días', 'Últimos 30 días']);
    assert.deepEqual(rangoDeAtajo(1, HOY), { desde: '2027-01-03', hasta: '2027-01-03' });
    assert.deepEqual(rangoDeAtajo(7, HOY), { desde: '2026-12-28', hasta: '2027-01-03' });
    assert.deepEqual(rangoDeAtajo(30, HOY), { desde: '2026-12-05', hasta: '2027-01-03' });
});

test('RF-20: solo se marca el atajo cuyo rango coincide', () => {
    assert.equal(atajoAplicado('2026-12-28', '2027-01-03', HOY), 7);
    assert.equal(atajoAplicado('2026-12-28', '2027-01-02', HOY), null);
    assert.equal(atajoAplicado('', '', HOY), null);
});

test('RF-18: una fecha fuera de rango se explica con la fecha en formato local', () => {
    const control = (validity) => ({
        type: 'date', value: '2027-01-01', min: '2027-01-05', max: '2026-12-01', validity,
    });

    assert.equal(avisoDeControl(control({ rangeUnderflow: true })), 'Elige una fecha desde el 05/01/2027.');
    assert.equal(avisoDeControl(control({ rangeOverflow: true })), 'Elige una fecha hasta el 01/12/2026.');
});

test('024 RF-24: mes, mes anterior y año abarcan el período completo', () => {
    assert.deepEqual(PERIODOS.map(([, etiqueta]) => etiqueta), ['Este mes', 'Mes anterior', 'Este año']);
    assert.deepEqual(rangoDePeriodo('mes', HOY), { desde: '2027-01-01', hasta: '2027-01-31' });
    assert.deepEqual(rangoDePeriodo('mes_anterior', HOY), { desde: '2026-12-01', hasta: '2026-12-31' });
    assert.deepEqual(rangoDePeriodo('anio', HOY), { desde: '2027-01-01', hasta: '2027-12-31' });
    assert.equal(periodoAplicado('2026-12-01', '2026-12-31', HOY), 'mes_anterior');
    assert.equal(periodoAplicado('2026-12-01', '', HOY), null);
});
