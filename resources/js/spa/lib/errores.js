/** Textos que pone el framework, en inglés y para programadores. */
const DEL_FRAMEWORK =
    /^(The route .* could not be found\.?|No query results for model.*|The .* method is not supported.*|Not Found|Server Error|Service Unavailable|Too Many (Attempts|Requests)\.?|This action is unauthorized\.?)$/s;

function porEstado(estado) {
    if (estado === 403) return 'No tienes permiso para esta acción.';
    if (estado === 404 || estado === 405) return 'No encontramos lo que buscabas. Recarga la página e inténtalo de nuevo.';
    if (estado === 429) return 'Hiciste demasiados intentos. Espera un momento e inténtalo de nuevo.';
    return 'Algo falló en el sistema. Inténtalo de nuevo en un momento.';
}

/** El mensaje que ve la persona: el del sistema si está en español; si no, uno propio. */
export function mensajeDeError(estado, datos) {
    if (!estado) return 'No pudimos conectarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.';

    const mensaje = datos?.message;
    // En modo de depuración una falla interna trae la excepción y su texto técnico.
    const tecnico = estado >= 500 && datos?.exception;

    return mensaje && !tecnico && !DEL_FRAMEWORK.test(mensaje) ? mensaje : porEstado(estado);
}
