/** Índice = día de la semana (1 = lunes). */
export const NOMBRES_DIA = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DIAS_CORTOS = ['', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

export const MAX_HORARIOS = 14;

/**
 * Suma un bloque (varios días, una misma hora) a la lista. Entra completo o no entra.
 * El servidor vuelve a validar al guardar.
 */
export function agregarBloque(actuales, bloque, maximo = MAX_HORARIOS) {
    const rechazar = (error) => ({ horarios: actuales, error });
    const { dias, hora_inicio: inicio, hora_fin: fin } = bloque;

    if (dias.length === 0) return rechazar('Marca al menos un día.');
    if (!inicio || !fin) return rechazar('Completa la hora de inicio y de fin.');
    if (fin <= inicio) return rechazar('La hora de fin debe ser posterior a la de inicio.');

    const nuevos = [];
    for (const dia of [...dias].map(Number).sort((a, b) => a - b)) {
        const delDia = actuales.filter((h) => Number(h.dia_semana) === dia);

        if (delDia.some((h) => h.hora_inicio === inicio && h.hora_fin === fin)) continue;
        // Dos horarios que solo se tocan no se solapan.
        if (delDia.some((h) => inicio < h.hora_fin && h.hora_inicio < fin)) {
            return rechazar(`En ${NOMBRES_DIA[dia]}, los horarios se solapan.`);
        }

        nuevos.push({ dia_semana: String(dia), hora_inicio: inicio, hora_fin: fin });
    }

    if (actuales.length + nuevos.length > maximo) {
        return rechazar(`Un grupo admite hasta ${maximo} horarios.`);
    }

    return { horarios: [...actuales, ...nuevos], error: null };
}

/** "Lu · Mi  19:00–21:00": varios días con una misma hora. */
export const describirBloque = (b) => `${b.dias.map((d) => DIAS_CORTOS[d]).join(' · ')}  ${b.hora_inicio}–${b.hora_fin}`;

/** Junta los horarios que comparten hora, en orden de la semana (spec 033). */
export function agruparHorarios(horarios) {
    const bloques = new Map();
    const enOrden = [...horarios].sort(
        (a, b) => Number(a.dia_semana) - Number(b.dia_semana) || a.hora_inicio.localeCompare(b.hora_inicio),
    );

    for (const { dia_semana: dia, hora_inicio, hora_fin } of enOrden) {
        const clave = `${hora_inicio}-${hora_fin}`;
        if (!bloques.has(clave)) bloques.set(clave, { dias: [], hora_inicio, hora_fin });
        bloques.get(clave).dias.push(Number(dia));
    }

    return [...bloques.values()];
}
