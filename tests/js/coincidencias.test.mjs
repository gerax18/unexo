// Spec 025 (RF-20). Ejecutar: node --test tests/js/coincidencias.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coincidencias } from '../../resources/js/spa/lib/coincidencias.js';

const opciones = [{ nombre: 'Lucía Salvatierra' }, { nombre: 'Carlos Mendoza' }, { nombre: 'Análisis de datos' }];
const nombres = (termino) => coincidencias(opciones, termino, (o) => o.nombre).map((o) => o.nombre);

test('busca sin distinguir mayúsculas ni tildes, en cualquier parte del texto', () => {
    assert.deepEqual(nombres('lucia'), ['Lucía Salvatierra']);
    assert.deepEqual(nombres('ANALISIS'), ['Análisis de datos']);
    assert.deepEqual(nombres('mendo'), ['Carlos Mendoza']);
});

test('sin escribir nada están todas; sin coincidencias, ninguna', () => {
    assert.equal(nombres('  ').length, 3);
    assert.deepEqual(nombres('zzz'), []);
});
