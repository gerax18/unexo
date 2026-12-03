export function formatoFecha(iso) {
    if (!iso || typeof iso !== 'string') return '—';
    const [anio, mes, dia] = iso.slice(0, 10).split('-');
    if (!anio || !mes || !dia) return iso;
    return `${dia}/${mes}/${anio}`;
}

// Atajos de rango: cuántos días abarcan, contando hoy.
export const ATAJOS_DE_FECHA = [
    [1, 'Hoy'],
    [7, 'Últimos 7 días'],
    [30, 'Últimos 30 días'],
];

// La fecha local: `toISOString` daría el día siguiente por la noche.
function fechaLocal(fecha) {
    const dos = (n) => String(n).padStart(2, '0');
    return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function rangoDeAtajo(dias, hoy = new Date()) {
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (dias - 1));
    return { desde: fechaLocal(inicio), hasta: fechaLocal(hoy) };
}

export function atajoAplicado(desde, hasta, hoy = new Date()) {
    const atajo = ATAJOS_DE_FECHA.find(([dias]) => {
        const rango = rangoDeAtajo(dias, hoy);
        return rango.desde === desde && rango.hasta === hasta;
    });
    return atajo?.[0] ?? null;
}

export function semanasEntre(inicio, fin) {
    if (!inicio || !fin) return null;
    const ms = new Date(`${fin}T00:00:00`) - new Date(`${inicio}T00:00:00`);
    if (Number.isNaN(ms) || ms < 0) return null;
    return Math.max(1, Math.round(ms / (7 * 24 * 60 * 60 * 1000)));
}

export function gradienteDeCodigo(codigo = '') {
    let hash = 0;
    for (let i = 0; i < codigo.length; i++) {
        hash = (hash * 31 + codigo.charCodeAt(i)) | 0;
    }
    return `grad-card-${Math.abs(hash) % 6}`;
}

export function gradienteNeonAleatorio() {
    return `grad-card-${Math.floor(Math.random() * 6)}`;
}
