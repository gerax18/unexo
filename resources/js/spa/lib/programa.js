import { coincidencias } from './coincidencias.js';

/** Cantidad de módulos y horas totales del plan; sin horas registradas no se mencionan (spec 029). */
export function resumenDelPlan(modulos) {
    const horas = modulos.reduce((total, m) => total + (m.duracion_horas ?? 0), 0);
    const cantidad = `${modulos.length} ${modulos.length === 1 ? 'módulo' : 'módulos'}`;

    return horas > 0 ? [cantidad, `${horas} horas`] : [cantidad];
}

export const ESTADOS_DE_MODULO = [
    { valor: '', etiqueta: 'Todos' },
    { valor: 'borrador', etiqueta: 'Borrador' },
    { valor: 'abierto', etiqueta: 'Abierto' },
    { valor: 'cerrado', etiqueta: 'Cerrado' },
];

/** Búsqueda y filtro sobre el plan, sin alterar su orden (spec 032). */
export function filtrarPlan(plan, { busqueda = '', estado = '' }) {
    const delEstado = estado ? plan.filter((m) => m.estado_comercial === estado) : plan;

    return coincidencias(delEstado, busqueda, (m) => `${m.nombre}\n${m.codigo}`);
}

/** Página en la que se ve el módulo que ocupa esa posición del plan (la primera es 1). */
export function paginaDePosicion(posicion, porPagina) {
    return Math.max(1, Math.ceil(posicion / porPagina));
}
