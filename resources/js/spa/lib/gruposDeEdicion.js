// Búsqueda, filtro y orden de los grupos de una edición, que ya están completos en pantalla (spec 031).
import { coincidencias } from './coincidencias.js';

export const FASES = [
    { valor: '', etiqueta: 'Todos' },
    { valor: 'por-iniciar', etiqueta: 'Por iniciar' },
    { valor: 'en-curso', etiqueta: 'En curso' },
    { valor: 'finalizado', etiqueta: 'Finalizado' },
    { valor: 'cancelado', etiqueta: 'Cancelado' },
];

/** El primero es el orden con el que llegan los grupos. */
export const ORDENES = [
    { valor: '', etiqueta: 'Orden actual' },
    { valor: 'modulo-asc', etiqueta: 'Módulo (A–Z)' },
    { valor: 'modulo-desc', etiqueta: 'Módulo (Z–A)' },
];

const porModulo = (a, b) => (a.modulo?.nombre ?? '').localeCompare(b.modulo?.nombre ?? '', 'es');

export function ordenarYFiltrarGrupos(grupos, { busqueda = '', fase = '', orden = '' }) {
    const deLaFase = fase ? grupos.filter((g) => g.fase === fase) : grupos;
    const filtrados = coincidencias(deLaFase, busqueda, (g) =>
        [g.nombre, g.modulo?.nombre, g.modulo?.codigo, g.docente].filter(Boolean).join('\n'),
    );

    if (!orden) return filtrados;

    return [...filtrados].sort(orden === 'modulo-desc' ? (a, b) => porModulo(b, a) : porModulo);
}
