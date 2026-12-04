// Spec 024 (RF-28, RF-32, RF-33). Ejecutar: node --test tests/js/reporteEnPantalla.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vistaEnPantalla } from '../../resources/js/spa/lib/reporteEnPantalla.js';

const seccion = (titulos, ...filas) => ({ columnas: titulos.map((titulo) => ({ titulo, tipo: 'texto' })), filas });

const GRUPOS = ['Grupo', 'Módulo', 'Edición', 'Docente', 'Modalidad', 'Inicio', 'Fin', 'Estado', 'Inscritos', 'Cupo mínimo', 'Cupo'];
const grupo = (estado, inscritos, minimo, cupo) => ['Grupo 1', 'Excel', 'Cohorte A', 'Ana', 'Virtual', '01/03/2026', '30/04/2026', estado, inscritos, minimo, cupo];

test('RF-32: grupos reúne nombre y módulo, período y cupo', () => {
    const vista = vistaEnPantalla('ocupacion', seccion(GRUPOS, grupo('En curso', '3', '20', 'No alcanza el mínimo')));

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Grupo', 'Edición', 'Docente', 'Modalidad', 'Período y horario', 'Estado', 'Inscritos']);
    const [nombre, , , , periodo, estado, inscritos] = vista.filas[0];
    assert.deepEqual(nombre, { texto: 'Grupo 1', detalle: 'Excel' });
    assert.deepEqual(periodo, { texto: '01/03/2026 – 30/04/2026' });
    assert.deepEqual(estado, { insignia: { texto: 'En curso', tono: 'exito' } });
    assert.deepEqual(inscritos, { texto: '3 / 20', insignia: { texto: 'No alcanza', tono: 'aviso' }, barra: 1 });
});

test('RF-32: sin cupo o cancelado no inventa un indicador', () => {
    const vista = vistaEnPantalla('ocupacion', seccion(GRUPOS,
        grupo('Programado', '3', '—', 'Sin cupo definido'),
        grupo('Cancelado', '0', '20', '—')));

    assert.deepEqual(vista.filas[0][6], { texto: '3', detalle: 'Sin cupo definido', barra: 1 });
    assert.deepEqual(vista.filas[1][6], { texto: '0 / 20', barra: 0 });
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
    assert.deepEqual(vista.filas[0][1], { texto: '0', insignia: { texto: 'Sin matrículas', tono: 'aviso' }, barra: 0 });
    assert.deepEqual(vista.filas[1][1], { texto: '3' , barra: 1 });
});

test('los demás reportes se muestran tal cual', () => {
    const vista = vistaEnPantalla('usuarios', seccion(['Nombre', 'Estado'], ['Ana', 'Inactivo']));

    assert.deepEqual(vista.filas[0], [{ texto: 'Ana' }, { insignia: { texto: 'Inactivo', tono: 'error' } }]);
});

test('025 RF-16: matrículas reúne módulo y grupo, y el retiro bajo la matrícula', () => {
    const base = seccion(['Estudiante', 'Módulo', 'Grupo', 'Fecha de matrícula', 'Fecha de retiro', 'Saldo pendiente (Bs)'],
        ['Ana', 'Excel', 'G1', '01/03/2026', '05/04/2026', '50,00'],
        ['Beto', '—', '—', '02/03/2026', '—', '—']);
    base.columnas[5].tipo = 'monto';
    const vista = vistaEnPantalla('matriculas', base);

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Estudiante', 'Módulo', 'Fecha de matrícula', 'Saldo pendiente (Bs)']);
    assert.deepEqual(vista.filas[0][1], { texto: 'Excel', detalle: 'G1' });
    assert.deepEqual(vista.filas[0][2], { texto: '01/03/2026', detalle: 'Retiro: 05/04/2026' });
    assert.deepEqual(vista.filas[1][1], { texto: '—' });
    assert.deepEqual(vista.filas[1][2], { texto: '02/03/2026' });
    assert.equal(vista.columnas[3].numerica, true);
});

test('025 RF-04: grupos muestra la capacidad bajo el aula y un día por línea bajo el período', () => {
    const vista = vistaEnPantalla('ocupacion', seccion(['Inicio', 'Fin', 'Aula', 'Capacidad', 'Horario'],
        ['01/03/2026', '30/04/2026', 'A-1', '30', 'Lunes 19:00–21:00, Jueves 19:00–21:00'], ['—', '—', '—', '—', '—']));

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Período y horario', 'Aula']);
    assert.equal(vista.filas[0][0].detalle, 'Lunes 19:00–21:00\nJueves 19:00–21:00');
    assert.deepEqual(vista.filas[1][0], { texto: '—' });
    assert.deepEqual(vista.filas[0][1], { texto: 'A-1', detalle: 'Capacidad 30' });
    assert.deepEqual(vista.filas[1][1], { texto: '—' });
});

test('025 RF-06 y RF-07: ediciones muestra el período y el precio bajo el programa', () => {
    const vista = vistaEnPantalla('ediciones', seccion(['Programa', 'Edición', 'Inicio', 'Fin', 'Precio (Bs)'],
        ['Diplomado', 'A', '01/03/2026', '30/04/2026', '1.500,00'], ['Curso', 'B', '—', '—', '—']));

    assert.deepEqual(vista.columnas.map((c) => c.titulo), ['Programa', 'Edición', 'Período']);
    assert.deepEqual(vista.filas[0][0], { texto: 'Diplomado', detalle: 'Bs 1.500,00' });
    assert.deepEqual(vista.filas[0][2], { texto: '01/03/2026 – 30/04/2026' });
    assert.deepEqual(vista.filas[1][0], { texto: 'Curso' });
    assert.deepEqual(vista.filas[1][2], { texto: '—' });
});

test('025 RF-15: inscritos y matrículas llevan una barra proporcional al mayor del resultado', () => {
    const grupos = vistaEnPantalla('ocupacion', seccion(GRUPOS,
        grupo('En curso', '10', '20', 'No alcanza el mínimo'), grupo('En curso', '5', '—', 'Sin cupo definido')));
    assert.deepEqual(grupos.filas.map((f) => f[6].barra), [1, 0.5]);

    const ediciones = vistaEnPantalla('ediciones', seccion(['Edición', 'Matrículas'], ['A', '4'], ['B', '0']));
    assert.deepEqual(ediciones.filas.map((f) => f[1].barra), [1, 0]);

    const vacias = vistaEnPantalla('ediciones', seccion(['Edición', 'Matrículas'], ['A', '0']));
    assert.equal(vacias.filas[0][1].barra, undefined);
});
