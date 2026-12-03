import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mensajeDeError } from '../../resources/js/spa/lib/errores.js';

const SIN_CONEXION = 'No pudimos conectarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.';
const NO_ENCONTRADO = 'No encontramos lo que buscabas. Recarga la página e inténtalo de nuevo.';
const FALLA = 'Algo falló en el sistema. Inténtalo de nuevo en un momento.';

test('sin respuesta del servidor avisa de la conexión', () => {
    assert.equal(mensajeDeError(undefined, null), SIN_CONEXION);
});

test('una dirección inexistente no muestra el texto en inglés del servidor', () => {
    for (const message of [
        'The route api/panel/reportes/catalogo could not be found.',
        'No query results for model [App\Models\Grupo] 123',
        'Not Found',
        '',
    ]) {
        assert.equal(mensajeDeError(404, { message }), NO_ENCONTRADO);
    }
    assert.equal(mensajeDeError(405, { message: 'The POST method is not supported for route x.' }), NO_ENCONTRADO);
});

test('respeta el mensaje en español que envía el sistema', () => {
    assert.equal(mensajeDeError(404, { message: 'La edición solicitada no está disponible.' }), 'La edición solicitada no está disponible.');
    assert.equal(mensajeDeError(500, { message: 'No pudimos generar el archivo PDF en este momento.' }), 'No pudimos generar el archivo PDF en este momento.');
    assert.equal(mensajeDeError(403, { message: 'No puedes ver este curso.' }), 'No puedes ver este curso.');
});

test('una falla interna no muestra detalles técnicos', () => {
    assert.equal(mensajeDeError(500, { message: 'Server Error' }), FALLA);
    assert.equal(mensajeDeError(500, { message: 'SQLSTATE[42P01]: ...', exception: 'Illuminate\Database\QueryException' }), FALLA);
    assert.equal(mensajeDeError(502, null), FALLA);
});

test('permisos y exceso de intentos se explican en español', () => {
    assert.equal(mensajeDeError(403, { message: 'This action is unauthorized.' }), 'No tienes permiso para esta acción.');
    assert.equal(mensajeDeError(429, { message: 'Too Many Attempts.' }), 'Hiciste demasiados intentos. Espera un momento e inténtalo de nuevo.');
});
