// Spec 025 (RF-12 a RF-14). Ejecutar: node --test tests/js/graficoDeReporte.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { graficoDe } from '../../resources/js/spa/lib/graficoDeReporte.js';

const seccion = (titulos, filas) => ({ columnas: titulos.map((titulo) => ({ titulo, tipo: 'texto' })), filas });
const pares = (grafico) => grafico.datos.map((d) => [d.etiqueta, d.valor]);

test('RF-12 y CA-06: matrículas cuenta todas las filas por mes, en orden de calendario', () => {
    const filas = [...Array(10).fill(['02/03/2026']), ['15/12/2025'], ['01/01/2026'], ['—']];
    const grafico = graficoDe('matriculas', seccion(['Fecha de matrícula'], filas));

    assert.deepEqual(pares(grafico), [['Dic 2025', 1], ['Ene 2026', 1], ['Mar 2026', 10]]);
    assert.equal(grafico.ordenar, false);
    assert.ok(grafico.titulo && grafico.descripcion);
});

test('RF-12: usuarios cuenta registros por mes', () => {
    const grafico = graficoDe('usuarios', seccion(['Fecha de registro'], [['02/03/2026'], ['09/03/2026']]));

    assert.deepEqual(pares(grafico), [['Mar 2026', 2]]);
});

test('RF-12: grupos muestra los 10 con más inscritos y su cupo mínimo', () => {
    const filas = Array.from({ length: 12 }, (_, i) => [`G${i}`, 'Excel', String(i), i === 11 ? '8' : '—']);
    const grafico = graficoDe('ocupacion', seccion(['Grupo', 'Módulo', 'Inscritos', 'Cupo mínimo'], filas));

    assert.equal(grafico.datos.length, 10);
    assert.equal(grafico.meta, true);
    assert.deepEqual([grafico.datos[0].etiqueta, grafico.datos[0].valor, grafico.datos[0].meta], ['G11 · Excel', 11, 8]);
    assert.equal(grafico.datos[1].meta, null);
    assert.equal(grafico.datos[9].valor, 2);
});

test('RF-12: ediciones muestra las de más matrículas, sin confundir nombres repetidos', () => {
    const grafico = graficoDe('ediciones', seccion(['Programa', 'Edición', 'Matrículas'],
        [['Curso', '2026', '1'], ['Diplomado', '2026', '4']]));

    assert.deepEqual(pares(grafico), [['Diplomado · 2026', 4], ['Curso · 2026', 1]]);
    assert.notEqual(grafico.datos[0].id, grafico.datos[1].id);
});

test('RF-12: estudiantes del CRM por ciudad, con "Sin dato"', () => {
    const grafico = graficoDe('estudiantes-crm', seccion(['Ciudad'], [['Montero'], ['—'], ['Santa Cruz'], ['Santa Cruz']]));

    assert.deepEqual(pares(grafico), [['Santa Cruz', 2], ['Montero', 1], ['Sin dato', 1]]);
});

test('RF-14: sin datos no hay gráfico', () => {
    assert.equal(graficoDe('matriculas', undefined), null);
    assert.equal(graficoDe('matriculas', seccion(['Fecha de matrícula'], [])), null);
    assert.equal(graficoDe('usuarios', seccion(['Fecha de registro'], [['—']])), null);
});

test('al cambiar de pestaña no dibuja con las filas del reporte anterior', () => {
    assert.equal(graficoDe('ocupacion', seccion(['Grupo', 'Módulo'], [['G1', 'Excel']])), null);
});
