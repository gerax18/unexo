import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FASES, ordenarYFiltrarGrupos } from '../../resources/js/spa/lib/gruposDeEdicion.js';

const grupo = (id, modulo, codigo, docente, fase = 'por-iniciar', nombre = 'Grupo 1') => ({
    id,
    nombre,
    docente,
    fase,
    modulo: { nombre: modulo, codigo },
});

const grupos = [
    grupo(1, 'Publicidad en Línea', 'M08', 'Lucía Salvatierra'),
    grupo(2, 'Fundamentos', 'M06', 'Carlos Mendoza', 'en-curso'),
    grupo(3, 'Álgebra', 'M07', null, 'finalizado', 'Grupo B'),
];

const ids = (opciones) => ordenarYFiltrarGrupos(grupos, opciones).map((g) => g.id);

// RF-05, CA-02
test('busca por grupo, módulo, código o docente sin mayúsculas ni tildes', () => {
    assert.deepEqual(ids({ busqueda: 'lucia' }), [1]);
    assert.deepEqual(ids({ busqueda: 'ALGEBRA' }), [3]);
    assert.deepEqual(ids({ busqueda: 'm06' }), [2]);
    assert.deepEqual(ids({ busqueda: 'grupo b' }), [3]);
    assert.deepEqual(ids({ busqueda: 'nada' }), []);
});

// RF-06, CA-03
test('filtra por la fase que muestra la tabla', () => {
    assert.deepEqual(FASES.map((f) => f.etiqueta), ['Todos', 'Por iniciar', 'En curso', 'Finalizado', 'Cancelado']);
    assert.deepEqual(ids({ fase: 'en-curso' }), [2]);
    assert.deepEqual(ids({ fase: 'cancelado' }), []);
    assert.deepEqual(ids({}), [1, 2, 3]);
});

// RF-07, CA-04
test('ordena por módulo y conserva el orden de entrada por defecto', () => {
    assert.deepEqual(ids({ orden: 'modulo-asc' }), [3, 2, 1]);
    assert.deepEqual(ids({ orden: 'modulo-desc' }), [1, 2, 3]);
    assert.deepEqual(ids({ orden: '' }), [1, 2, 3]);
    assert.deepEqual(grupos.map((g) => g.id), [1, 2, 3]);
});
