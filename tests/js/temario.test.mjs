import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cambioDeTemario } from '../../resources/js/spa/lib/temario.js';

const enlace = 'https://example.com/t.pdf';
const conArchivo = { url: '/api/panel/modulos/1/temario', enlace: '' };
const conEnlace = { url: enlace, enlace };
const nada = { url: null, enlace: '' };
const caso = (guardado, cambios = {}) =>
    cambioDeTemario({ guardado, archivo: null, quitar: false, enlace: guardado.enlace, ...cambios });

// RF-05, RF-06
test('solo pide confirmación cuando se reemplaza o se quita un temario existente', () => {
    assert.equal(caso(nada, { archivo: {} }), null);
    assert.equal(caso(nada, { enlace }), null);
    assert.equal(caso(conArchivo), null);
    assert.equal(caso(conEnlace), null);
    assert.equal(caso(conArchivo, { archivo: {} }), 'reemplazar');
    assert.equal(caso(conArchivo, { enlace }), 'reemplazar');
    assert.equal(caso(conEnlace, { enlace: `${enlace}?v=2` }), 'reemplazar');
    assert.equal(caso(conArchivo, { quitar: true }), 'quitar');
    assert.equal(caso(conEnlace, { enlace: '' }), 'quitar');
});
