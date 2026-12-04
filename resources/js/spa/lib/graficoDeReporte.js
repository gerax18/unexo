/**
 * El gráfico de cada reporte (025 RF-12), calculado con las filas que ya trae: son todas
 * las del resultado, porque la página se corta en pantalla.
 */
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const VACIO = '—';
const MAXIMO = 10;

/** Cantidad por mes de una columna "dd/mm/aaaa", en orden de calendario. */
function porMes(valores) {
    const meses = new Map();
    for (const valor of valores) {
        const [, mes, anio] = /^\d{2}\/(\d{2})\/(\d{4})$/.exec(valor) ?? [];
        if (!mes) continue;
        const clave = `${anio}-${mes}`;
        meses.set(clave, (meses.get(clave) ?? 0) + 1);
    }
    return [...meses]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([clave, valor]) => {
            const [anio, mes] = clave.split('-');
            return { id: clave, etiqueta: `${MESES[Number(mes) - 1]} ${anio}`, valor };
        });
}

const mayores = (datos) => [...datos].sort((a, b) => b.valor - a.valor).slice(0, MAXIMO);

const GRAFICOS = {
    matriculas: {
        titulo: 'Matrículas por mes',
        descripcion: 'Cantidad de matrículas según su fecha.',
        ordenar: false,
        datos: (columna) => porMes(columna('Fecha de matrícula')),
    },
    ocupacion: {
        titulo: 'Grupos con más inscritos',
        descripcion: 'Los 10 primeros. La marca señala el cupo mínimo.',
        meta: true,
        datos: (columna) => {
            const modulos = columna('Módulo');
            const inscritos = columna('Inscritos');
            const minimos = columna('Cupo mínimo');
            return mayores(
                columna('Grupo').map((grupo, i) => ({
                    id: i,
                    etiqueta: `${grupo} · ${modulos[i]}`,
                    valor: Number(inscritos[i]),
                    meta: minimos[i] === VACIO ? null : Number(minimos[i]),
                })),
            );
        },
    },
    ediciones: {
        titulo: 'Ediciones con más matrículas',
        descripcion: 'Las 10 primeras, sin contar las retiradas.',
        datos: (columna) => {
            const ediciones = columna('Edición');
            const cantidades = columna('Matrículas');
            return mayores(
                columna('Programa').map((programa, i) => ({
                    id: i,
                    etiqueta: `${programa} · ${ediciones[i]}`,
                    valor: Number(cantidades[i]),
                })),
            );
        },
    },
    usuarios: {
        titulo: 'Registros por mes',
        descripcion: 'Usuarios según su fecha de registro.',
        ordenar: false,
        datos: (columna) => porMes(columna('Fecha de registro')),
    },
    'estudiantes-crm': {
        titulo: 'Estudiantes por ciudad',
        descripcion: 'Las 10 ciudades con más estudiantes.',
        datos: (columna) => {
            const ciudades = new Map();
            for (const valor of columna('Ciudad')) {
                const ciudad = valor === VACIO ? 'Sin dato' : valor;
                ciudades.set(ciudad, (ciudades.get(ciudad) ?? 0) + 1);
            }
            return mayores(
                [...ciudades]
                    .sort(([a], [b]) => a.localeCompare(b, 'es'))
                    .map(([etiqueta, valor]) => ({ id: etiqueta, etiqueta, valor })),
            );
        },
    },
};

/** Devuelve las propiedades del gráfico, o null si no hay nada que dibujar (025 RF-14). */
export function graficoDe(clave, seccion) {
    const definicion = GRAFICOS[clave];
    if (!definicion || !seccion?.filas.length) return null;

    const titulos = seccion.columnas.map((c) => c.titulo);
    // Justo al cambiar de pestaña llegan las filas del reporte anterior: no tienen estas columnas.
    let ajeno = false;
    const datos = definicion.datos((titulo) => {
        const i = titulos.indexOf(titulo);
        if (i < 0) ajeno = true;
        return seccion.filas.map((fila) => fila[i]);
    });
    if (ajeno || !datos.length) return null;

    const { titulo, descripcion, meta = false, ordenar = true } = definicion;
    return { titulo, descripcion, meta, ordenar, datos };
}
