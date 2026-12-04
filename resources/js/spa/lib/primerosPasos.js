/** Orden en que se prepara la oferta (spec 030 RF-01). */
const PASOS = [
    {
        clave: 'equipo',
        titulo: 'Registrar docentes y aulas',
        detalle: 'Los grupos necesitan un docente y, si son presenciales, un aula.',
        acciones: [
            { texto: 'Nuevo docente', ruta: '/usuarios/nuevo?rol=docente' },
            { texto: 'Nueva aula', ruta: '/aulas/nueva' },
        ],
    },
    {
        clave: 'modulos',
        titulo: 'Crear módulos',
        detalle: 'Las unidades que se dictan, con sus horas y su precio.',
        acciones: [{ texto: 'Nuevo módulo', ruta: '/modulos/nuevo' }],
    },
    {
        clave: 'programa',
        titulo: 'Crear un programa con sus módulos',
        detalle: 'Agrupa módulos en el orden del plan de estudio.',
        acciones: [{ texto: 'Ir a programas', ruta: '/programas' }],
    },
    {
        clave: 'edicion',
        titulo: 'Abrir una edición con sus grupos',
        detalle: 'Fija las fechas y abre los grupos con docente y horario.',
        acciones: [{ texto: 'Nueva edición', ruta: '/cohortes/nueva' }],
    },
    {
        clave: 'matriculas',
        titulo: 'Matricular estudiantes',
        detalle: 'Inscribe a un estudiante en una edición o en un módulo suelto.',
        acciones: [{ texto: 'Nueva matrícula', ruta: '/matriculas/nueva' }],
    },
];

/** Sin información del servidor no hay guía. */
export function pasosDeLaGuia(cumplidos) {
    return cumplidos ? PASOS.map((paso) => ({ ...paso, cumplido: Boolean(cumplidos[paso.clave]) })) : [];
}

export function guiaAbierta(pasos, oculta) {
    return !oculta && pasos.some((paso) => !paso.cumplido);
}
