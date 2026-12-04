/** Reglas del temario (spec 028); el servidor las vuelve a comprobar. */
export const MAXIMO_TEMARIO_MB = 5;

export const MENSAJES_TEMARIO = {
    formato: 'El temario debe ser un archivo PDF.',
    tamano: `El temario no puede pesar más de ${MAXIMO_TEMARIO_MB} MB.`,
};

/**
 * Qué le pasa al temario guardado si se envía el formulario del módulo:
 * 'reemplazar', 'quitar' o null cuando no había temario o no se toca.
 */
export function cambioDeTemario({ guardado, archivo, quitar, enlace }) {
    if (!guardado.url) return null;
    if (archivo) return 'reemplazar';
    // Con un archivo guardado, el campo de enlace empieza vacío.
    if (enlace !== guardado.enlace) return enlace ? 'reemplazar' : 'quitar';

    return quitar ? 'quitar' : null;
}
