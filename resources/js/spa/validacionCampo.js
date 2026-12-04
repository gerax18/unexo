import { formatoFecha } from './lib/fechas.js';

export const FALTA_DATO = 'Completa este campo.';
const FALTA_OPCION = 'Elige una opción.';

// El tipo "email" del navegador acepta "juan@gmail"; aquí se pide el dominio completo.
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Aviso que corresponde a un control al salir de él, o null si no hay nada que avisar. */
export function avisoDeControl(control, requerido = false) {
    const { type, value, validity } = control;

    if (type === 'checkbox' || type === 'radio' || type === 'file') return null;
    if (validity?.badInput) return type === 'number' ? 'Escribe un número.' : 'Completa la fecha.';

    const vacio = type === 'password' ? value === '' : value.trim() === '';
    if (vacio) {
        if (!requerido && !control.required) return null;
        const esLista = control.tagName === 'SELECT' || control.getAttribute?.('role') === 'combobox';
        return esLista ? FALTA_OPCION : FALTA_DATO;
    }

    if (type === 'email' && !CORREO.test(value.trim())) {
        return 'Escribe un correo completo, como nombre@correo.com.';
    }
    if (type === 'url' && validity?.typeMismatch) {
        return 'Escribe una dirección completa, como https://ejemplo.com.';
    }
    if (type === 'date') {
        if (validity?.rangeUnderflow) return `Elige una fecha desde el ${formatoFecha(control.min)}.`;
        if (validity?.rangeOverflow) return `Elige una fecha hasta el ${formatoFecha(control.max)}.`;
    }
    if (validity?.rangeUnderflow) return `El valor mínimo es ${control.min}.`;
    if (validity?.rangeOverflow) return `El valor máximo es ${control.max}.`;

    return null;
}
