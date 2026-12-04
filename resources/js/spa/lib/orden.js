/** Orden de las listas; el servidor aplica los mismos valores por defecto. */
export const OPCIONES = [
    { criterio: 'creacion', sentido: 'desc', etiqueta: 'Más recientes primero' },
    { criterio: 'creacion', sentido: 'asc', etiqueta: 'Más antiguos primero' },
    { criterio: 'nombre', sentido: 'asc', etiqueta: 'Nombre de la A a la Z' },
    { criterio: 'nombre', sentido: 'desc', etiqueta: 'Nombre de la Z a la A' },
];

export function ordenActual(orden, dir) {
    const criterio = orden === 'nombre' ? 'nombre' : 'creacion';
    const porDefecto = criterio === 'nombre' ? 'asc' : 'desc';

    return { criterio, sentido: dir === 'asc' || dir === 'desc' ? dir : porDefecto };
}

/** Parámetros de la dirección para una opción; el orden por defecto no deja rastro. */
export function parametrosDeOrden({ criterio, sentido }) {
    return {
        orden: criterio === 'creacion' ? '' : criterio,
        dir: sentido === ordenActual(criterio, '').sentido ? '' : sentido,
    };
}
