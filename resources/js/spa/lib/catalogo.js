/** Lo que muestran las tarjetas y la lista del catálogo (spec 027). */

const comparar = (a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es', { sensitivity: 'base' });

function programa(p) {
    const cantidad = p.modulos?.length ?? 0;

    return {
        tipo: 'programa',
        id: p.id,
        ruta: `/catalogo/programas/${p.id}`,
        codigo: p.codigo,
        nombre: p.nombre,
        imagen: p.imagen_portada_url ?? null,
        linea: `Programa · ${cantidad} ${cantidad === 1 ? 'módulo' : 'módulos'}`,
        cantidadModulos: cantidad,
        horas: p.duracion_total_horas || null,
        estado: p.ediciones?.[0]?.estado_label ?? 'Sin edición vigente',
        pendientePago: Boolean(p.pendiente_pago),
        inicio: p.ediciones?.[0]?.fecha_inicio ?? null,
    };
}

function modulo(m) {
    const grupo = m.grupos_sueltos?.[0];

    return {
        tipo: 'modulo',
        id: m.id,
        ruta: `/catalogo/modulos/${m.id}`,
        codigo: m.codigo,
        nombre: m.nombre,
        imagen: null,
        linea: m.duracion_horas ? `Módulo · ${m.duracion_horas} h` : 'Módulo',
        cantidadModulos: null,
        horas: m.duracion_horas || null,
        estado: grupo?.fase_etiqueta ?? grupo?.estado_label ?? 'Sin grupo abierto',
        pendientePago: Boolean(m.pendiente_pago),
        inicio: grupo?.periodo_inicio ?? null,
    };
}

export function elementosDelCatalogo(datos) {
    return [...(datos.programas ?? []).map(programa), ...(datos.modulos ?? []).map(modulo)];
}

/** `inicio`: la fecha más próxima en el calendario primero; sin fecha, al final. Si no, por nombre. */
export function ordenarElementos(elementos, orden) {
    const porInicio = (a, b) => (a.inicio ?? '9999').localeCompare(b.inicio ?? '9999') || comparar(a, b);

    return [...elementos].sort(orden === 'inicio' ? porInicio : comparar);
}
