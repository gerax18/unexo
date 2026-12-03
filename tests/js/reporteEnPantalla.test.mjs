// Spec 024 (RF-28, RF-32, RF-33). Ejecutar: node --test tests/js/reporteEnPantalla.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vistaEnPantalla } from '../../resources/js/spa/lib/reporteEnPantalla.js';

const seccion = (titulos, ...filas) => ({ columnas: titulos.map((titulo) => ({ titulo, tipo: 'texto' })), filas });

const GRUPOS = ['Grupo', 'Módulo', 'Edición', 'Docente', 'Modalidad', 'Inicio', 'Fin', 'Estado', 'Inscritos', 'Cupo mínimo', 'Cupo'];
const grupo = (estado, inscritos, minimo, cupo) => ['Grupo 1', 'Excel', 'Cohorte A', 'Ana', 'Virtual', '01/03/2026', '30/04/2026', estado, inscritos, minimo, cupo];

test('RF-32: grupos reúne nombre y módulo, período y cupo', () => {
    const vista = vistaEnPantalla('ocupacion', seccion(GRUPOS, grupo('En curso', '3', '20', 'No alcanza el mínimo')));

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Grupo', 'Edición', 'Docente', 'Modalidad', 'Período', 'Estado', 'Inscritos']);
    const [nombre, , , , periodo, estado, inscritos] = vista.filas[0];
    assert.deepEqual(nombre, { texto: 'Grupo 1', detalle: 'Excel' });
    assert.deepEqual(periodo, { texto: '01/03/2026 – 30/04/2026' });
    assert.deepEqual(estado, { insignia: { texto: 'En curso', tono: 'exito' } });
    assert.deepEqual(inscritos, { texto: '3 / 20', insignia: { texto: 'No alcanza', tono: 'aviso' } });
});

test('RF-32: sin cupo o cancelado no inventa un indicador', () => {
    const vista = vistaEnPantalla('ocupacion', seccion(GRUPOS,
        grupo('Programado', '3', '—', 'Sin cupo definido'),
        grupo('Cancelado', '0', '20', '—')));

    assert.deepEqual(vista.filas[0][6], { texto: '3', detalle: 'Sin cupo definido' });
    assert.deepEqual(vista.filas[1][6], { texto: '0 / 20' });
});

test('RF-32 y RF-33: matrículas reúne programa y edición, con el estado en color', () => {
    const vista = vistaEnPantalla('matriculas', seccion(['Estudiante', 'Programa', 'Edición', 'Estado'],
        ['Ana', 'Diplomado', 'Cohorte A', 'Pendiente de pago']));

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Estudiante', 'Programa', 'Estado']);
    assert.deepEqual(vista.filas[0][1], { texto: 'Diplomado', detalle: 'Cohorte A' });
    assert.deepEqual(vista.filas[0][2], { insignia: { texto: 'Pendiente de pago', tono: 'aviso' } });
});

test('RF-28: la edición sin matrículas se señala junto a su cantidad', () => {
    const vista = vistaEnPantalla('ediciones', seccion(['Edición', 'Matrículas', 'Retiradas', 'Observación'],
        ['Vacía', '0', '1', 'Sin matrículas'], ['Llena', '3', '0', '—']));

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Edición', 'Matrículas', 'Retiradas']);
    assert.deepEqual(vista.filas[0][1], { texto: '0', insignia: { texto: 'Sin matrículas', tono: 'aviso' } });
    assert.deepEqual(vista.filas[1][1], { texto: '3' });
});

test('los demás reportes se muestran tal cual', () => {
    const vista = vistaEnPantalla('usuarios', seccion(['Nombre', 'Estado'], ['Ana', 'Inactivo']));

    assert.deepEqual(vista.filas[0], [{ texto: 'Ana' }, { insignia: { texto: 'Inactivo', tono: 'error' } }]);
});
