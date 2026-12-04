import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agruparHorarios, describirBloque } from '../../resources/js/spa/lib/horarios.js';

const clase = (dia_semana, hora_inicio = '19:00', hora_fin = '21:00') => ({ dia_semana, hora_inicio, hora_fin });
const textos = (horarios) => agruparHorarios(horarios).map(describirBloque);

// RF-03, CA-02
test('junta en un solo bloque los días con la misma hora, en orden de la semana', () => {
    assert.deepEqual(textos([clase(6), clase('1'), clase(3)]), ['Lu · Mi · Sá  19:00–21:00']);
});

// RF-03, CA-02
test('separa las franjas distintas y las ordena por su primer día y hora', () => {
    assert.deepEqual(textos([clase(6, '08:00', '12:00'), clase(3), clase(1), clase(1, '08:00', '10:00')]), [
        'Lu  08:00–10:00',
        'Lu · Mi  19:00–21:00',
        'Sá  08:00–12:00',
    ]);
});

// CA-03
test('sin horarios no hay bloques', () => {
    assert.deepEqual(agruparHorarios([]), []);
});
