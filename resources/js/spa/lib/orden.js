/** Orden de las listas; el servidor aplica los mismos valores por defecto. */
export const CRITERIOS = [
    { valor: 'creacion', etiqueta: 'Fecha de creación' },
    { valor: 'nombre', etiqueta: 'Nombre (A–Z)' },
];

export function ordenActual(orden, dir) {
    const criterio = orden === 'nombre' ? 'nombre' : 'creacion';
    const porDefecto = criterio === 'nombre' ? 'asc' : 'desc';

    return { criterio, sentido: dir === 'asc' || dir === 'desc' ? dir : porDefecto };
}
