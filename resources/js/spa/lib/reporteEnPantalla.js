/**
 * Cómo se ve en pantalla la lista de un reporte: reúne columnas que van juntas y pinta
 * los estados. El PDF y el Excel conservan cada dato en su columna.
 */
const TONO_DE_ESTADO = {
    'Pendiente de pago': 'aviso',
    'Activo (pagado)': 'exito',
    Retirado: 'error',
    Programado: 'aviso',
    'En curso': 'exito',
    Finalizado: 'neutro',
    Cancelado: 'error',
    Activo: 'exito',
    Inactivo: 'error',
};

const CUPO = {
    'Alcanza el mínimo': { texto: 'Alcanza', tono: 'exito' },
    'No alcanza el mínimo': { texto: 'No alcanza', tono: 'aviso' },
};

const VACIO = '—';

/** El dato principal con otro debajo, si lo hay. */
const conDetalle = (texto, detalle) => ({ texto, ...(detalle && detalle !== VACIO && { detalle }) });

const periodo = {
    titulo: 'Período',
    de: ['Inicio', 'Fin'],
    celda: (inicio, fin) => ({ texto: inicio === VACIO && fin === VACIO ? VACIO : `${inicio} – ${fin}` }),
};

/** Cada unión toma el lugar de la primera columna que nombra; las otras desaparecen. */
const UNIONES = {
    matriculas: [
        { titulo: 'Programa', de: ['Programa', 'Edición'], celda: (programa, edicion) => ({ texto: programa, detalle: edicion }) },
        { titulo: 'Módulo', de: ['Módulo', 'Grupo'], celda: conDetalle },
        {
            titulo: 'Fecha de matrícula',
            de: ['Fecha de matrícula', 'Fecha de retiro'],
            celda: (matricula, retiro) => conDetalle(matricula, retiro !== VACIO && `Retiro: ${retiro}`),
        },
    ],
    ocupacion: [
        { titulo: 'Grupo', de: ['Grupo', 'Módulo'], celda: (grupo, modulo) => ({ texto: grupo, detalle: modulo }) },
        {
            titulo: 'Período y horario',
            de: ['Inicio', 'Fin', 'Horario'],
            // Un día por línea: en una sola columna estrecha el horario se cortaba mal.
            celda: (inicio, fin, horario = VACIO) => ({
                ...periodo.celda(inicio, fin),
                ...(horario !== VACIO && { detalle: horario.split(', ').join('\n'), detalleFijo: true }),
            }),
        },
        {
            titulo: 'Aula',
            de: ['Aula', 'Capacidad'],
            celda: (aula, capacidad) => conDetalle(aula, capacidad !== VACIO && `Capacidad ${capacidad}`),
        },
        {
            titulo: 'Inscritos',
            de: ['Inscritos', 'Cupo mínimo', 'Cupo'],
            celda: (inscritos, minimo, cupo) => {
                if (cupo === 'Sin cupo definido') return { texto: inscritos, detalle: cupo };
                return { texto: `${inscritos} / ${minimo}`, ...(CUPO[cupo] && { insignia: CUPO[cupo] }) };
            },
        },
    ],
    ediciones: [
        {
            titulo: 'Programa',
            de: ['Programa', 'Precio (Bs)'],
            celda: (programa, precio) => conDetalle(programa, precio !== VACIO && `Bs ${precio}`),
        },
        periodo,
        {
            titulo: 'Matrículas',
            de: ['Matrículas', 'Observación'],
            celda: (cantidad, nota) => ({
                texto: cantidad,
                ...(nota && nota !== VACIO && { insignia: { texto: nota, tono: 'aviso' } }),
            }),
        },
    ],
};

/** Columna que además se compara con una barra (025 RF-15). */
const CON_BARRA = { ocupacion: 'Inscritos', ediciones: 'Matrículas' };

export function vistaEnPantalla(clave, seccion) {
    const titulos = seccion.columnas.map((c) => c.titulo);
    const uniones = (UNIONES[clave] ?? []).filter((u) => u.de.every((t) => titulos.includes(t) || t === 'Horario'));
    // La primera columna de cada unión conserva el lugar; las demás desaparecen.
    const absorbidas = new Set(uniones.flatMap((u) => u.de.slice(1)));

    const planes = seccion.columnas.flatMap((columna, i) => {
        if (absorbidas.has(columna.titulo)) return [];
        const union = uniones.find((u) => u.de[0] === columna.titulo);
        if (union) {
            const indices = union.de.map((t) => titulos.indexOf(t));
            return [{ titulo: union.titulo, numerica: false, celda: (fila) => union.celda(...indices.map((n) => fila[n])) }];
        }
        const celda =
            columna.titulo === 'Estado'
                ? (fila) => ({ insignia: { texto: fila[i], tono: TONO_DE_ESTADO[fila[i]] ?? 'neutro' } })
                : (fila) => ({ texto: fila[i] });
        return [{ titulo: columna.titulo, numerica: ['entero', 'monto'].includes(columna.tipo), celda }];
    });

    const medida = titulos.indexOf(CON_BARRA[clave]);
    const tope = medida < 0 ? 0 : Math.max(0, ...seccion.filas.map((fila) => Number(fila[medida])));
    const plan = tope > 0 && planes.find((p) => p.titulo === CON_BARRA[clave]);
    if (plan) {
        const { celda } = plan;
        plan.celda = (fila) => ({ ...celda(fila), barra: Number(fila[medida]) / tope });
    }

    return {
        columnas: planes.map(({ titulo, numerica }) => ({ titulo, numerica })),
        filas: seccion.filas.map((fila) => planes.map((p) => p.celda(fila))),
    };
}
