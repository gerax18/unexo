/** Búsqueda en una lista que ya está completa en pantalla: sin distinguir mayúsculas ni tildes. */
const normal = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function coincidencias(opciones, termino, texto) {
    const buscado = normal(termino);
    return buscado ? opciones.filter((o) => normal(texto(o)).includes(buscado)) : opciones;
}
