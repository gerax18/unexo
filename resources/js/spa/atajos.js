/** Acciones rápidas y combinaciones de teclas por rol (spec 021). Fuente única para el inicio y la ventana de atajos. */

export const ACCIONES_RAPIDAS = {
    administrador: [
        { etiqueta: 'Compras por matricular', ruta: '/matriculas#compras', icono: 'tarjeta' },
        { etiqueta: 'Nueva matrícula', ruta: '/matriculas/nueva', icono: 'matricula' },
        { etiqueta: 'Nueva edición', ruta: '/cohortes/nueva', icono: 'calendario' },
        { etiqueta: 'Nuevo grupo', ruta: '/grupos/nuevo', icono: 'modulos' },
        { etiqueta: 'Nuevo docente', ruta: '/usuarios/nuevo?rol=docente', icono: 'usuarios' },
        { etiqueta: 'Reportes', ruta: '/reportes', icono: 'reportes' },
    ],
    docente: [
        { etiqueta: 'Mis grupos', ruta: '/mis-grupos', icono: 'usuarios' },
        { etiqueta: 'Calendario', ruta: '/calendario', icono: 'calendario' },
        { etiqueta: 'Mi perfil', ruta: '/perfil', icono: 'editar' },
    ],
    estudiante: [
        { etiqueta: 'Mis cursos', ruta: '/mis-cursos', icono: 'catalogo' },
        { etiqueta: 'Mis pagos', ruta: '/pagos', icono: 'tarjeta' },
        { etiqueta: 'Catálogo', ruta: '/catalogo', icono: 'ojo' },
    ],
};

const COMUNES = [
    { teclas: ['Ctrl', 'K'], accion: 'buscar', etiqueta: 'Buscar', detalle: 'Lleva el cursor al buscador.' },
    { teclas: ['Alt', 'Shift', 'I'], ruta: '/', etiqueta: 'Inicio', detalle: 'Vuelve a la pantalla principal.' },
    { teclas: ['?'], accion: 'ayuda', etiqueta: 'Ver atajos', detalle: 'Abre esta ventana.' },
];

const altShift = (letra, ruta, etiqueta, detalle) => ({ teclas: ['Alt', 'Shift', letra], ruta, etiqueta, detalle });

const POR_ROL = {
    administrador: [
        altShift('M', '/matriculas', 'Matrículas', 'Lista de matrículas.'),
        altShift('C', '/matriculas#compras', 'Compras por matricular', 'Compras del CRM pendientes.'),
        altShift('R', '/reportes', 'Reportes', 'Reportes y descargas.'),
    ],
    docente: [
        altShift('G', '/mis-grupos', 'Mis grupos', 'Tus grupos asignados.'),
        altShift('L', '/calendario', 'Calendario', 'Tus fechas de clase.'),
    ],
    estudiante: [
        altShift('U', '/mis-cursos', 'Mis cursos', 'Tus cursos.'),
        altShift('L', '/calendario', 'Calendario', 'Tus fechas de clase.'),
        altShift('P', '/pagos', 'Mis pagos', 'Tus pagos y cuotas.'),
    ],
};

export function atajosDe(rol) {
    return [...COMUNES, ...(POR_ROL[rol] ?? [])];
}

/** El atajo del rol que corresponde a una pulsación, o null. `escribiendo` protege lo que se está tecleando. */
export function atajoDeTecla(evento, rol, escribiendo) {
    const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = evento;
    if (repeat) return null;

    return (
        atajosDe(rol).find((atajo) => {
            const letra = atajo.teclas.at(-1);
            if (atajo.teclas[0] === 'Ctrl') {
                return (ctrlKey || metaKey) && !altKey && !shiftKey && code === `Key${letra}`;
            }
            if (escribiendo || ctrlKey || metaKey) return false;
            if (letra === '?') return key === '?' && !altKey;
            return altKey && shiftKey && code === `Key${letra}`;
        }) ?? null
    );
}
