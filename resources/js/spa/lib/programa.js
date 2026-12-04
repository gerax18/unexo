/** Cantidad de módulos y horas totales del plan; sin horas registradas no se mencionan (spec 029). */
export function resumenDelPlan(modulos) {
    const horas = modulos.reduce((total, m) => total + (m.duracion_horas ?? 0), 0);
    const cantidad = `${modulos.length} ${modulos.length === 1 ? 'módulo' : 'módulos'}`;

    return horas > 0 ? [cantidad, `${horas} horas`] : [cantidad];
}
