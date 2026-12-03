import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { claveCache, guardarCache, leerCache } from '../../api/cache';
import cliente, { ErrorDeValidacion } from '../../api/cliente';
import { claseControl } from '../../componentes/Campo';
import Cargador from '../../componentes/Cargador';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import Icono from '../../componentes/Icono';
import Paginacion from '../../componentes/Paginacion';
import TablaDatos from '../../componentes/TablaDatos';
import Tarjeta from '../../componentes/graficos/Tarjeta';
import { useToast } from '../../componentes/ToastContext';
import usePaginaLocal from '../../hooks/usePaginaLocal';

const REPORTES = [
    {
        clave: 'matriculas',
        etiqueta: 'Matrículas',
        subtitulo: 'Distribución por estado, origen y cohorte según el período elegido.',
        fechas: true,
        labelDesde: 'Fecha de matrícula desde',
        programa: true,
        estado: false,
        cohorte: true,
    },
    {
        clave: 'ocupacion',
        etiqueta: 'Ocupación de grupos',
        subtitulo: 'Inscritos activos frente al cupo mínimo definido por grupo.',
        fechas: true,
        labelDesde: 'Período desde',
        programa: false,
        estado: true,
        labelEstado: 'Estado del grupo',
        cohorte: true,
    },
    {
        clave: 'catalogo',
        etiqueta: 'Catálogo y oferta',
        subtitulo: 'Estado comercial de programas, módulos libres y oferta visible para el CRM.',
        fechas: false,
        programa: false,
        estado: false,
        cohorte: false,
    },
    {
        clave: 'usuarios',
        etiqueta: 'Usuarios',
        subtitulo: 'Padrón de usuarios por rol y estado.',
        fechas: false,
        programa: false,
        rol: true,
        estado: true,
        labelEstado: 'Estado del usuario',
        cohorte: false,
    },
    {
        clave: 'ediciones',
        etiqueta: 'Ediciones',
        subtitulo: 'Ediciones de cada programa con su período, grupos y matrículas.',
        fechas: true,
        labelDesde: 'Período desde',
        programa: true,
        estado: true,
        labelEstado: 'Estado de la edición',
        cohorte: false,
    },
    {
        clave: 'matriculas-nominal',
        etiqueta: 'Matrículas nominal',
        subtitulo: 'Estudiantes matriculados con su programa, edición, estado y fechas.',
        fechas: true,
        labelDesde: 'Fecha de matrícula desde',
        programa: true,
        estado: true,
        labelEstado: 'Estado de la matrícula',
        cohorte: true,
    },
];

const CAMPOS_FILTRO = ['desde', 'hasta', 'programa_id', 'rol', 'estado', 'cohorte_id'];

const leerFiltros = (parametros) => Object.fromEntries(CAMPOS_FILTRO.map((c) => [c, parametros.get(c) ?? '']));

const ETIQUETA_ESTADO = {
    programado: 'Programado',
    en_curso: 'En curso',
    finalizado: 'Finalizado',
    cancelado: 'Cancelado',
};

/** Ícono de la tarjeta de total según lo que mide, para que cada cifra se reconozca de un vistazo. */
const ICONOS_TOTAL = [
    [/matr[ií]cul/i, 'matricula'],
    [/cupo|alcanz|m[ií]nimo/i, 'alerta'],
    [/grupo/i, 'modulos'],
    [/programa/i, 'programa'],
    [/m[óo]dulo/i, 'modulos'],
    [/oferta|visible|cat[áa]logo/i, 'catalogo'],
    [/estudiante|usuario|inscrit/i, 'usuarios'],
];

function iconoTotal(etiqueta) {
    for (const [patron, icono] of ICONOS_TOTAL) {
        if (patron.test(etiqueta)) return icono;
    }
    return 'reportes';
}

/** Lee el número de una celda de porcentaje ya formateada ("85,7 %") para dibujar su barra. */
function porcentajeNumero(texto) {
    const n = parseFloat(String(texto).replace('%', '').replace(',', '.').trim());
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null;
}

/** Los totales y las descargas usan todas las filas: solo se pagina lo que se ve. */
function SeccionReporte({ seccion, avisoSinDatos }) {
    const pagina = usePaginaLocal(seccion.filas);

    return (
        <section aria-label={seccion.titulo}>
            <h2 className="mb-3 text-lg font-semibold">{seccion.titulo}</h2>
            <TablaDatos
                caption={seccion.titulo}
                columnas={seccion.columnas.map((c) => ({
                    etiqueta: c.titulo,
                    alinear: c.tipo === 'entero' || c.tipo === 'porcentaje' ? 'derecha' : 'izquierda',
                }))}
                vacio={seccion.filas.length === 0}
                vacioIcono="reportes"
                vacioTitulo="Sin filas"
                vacioDescripcion={seccion.vacio ?? avisoSinDatos}
            >
                {pagina.visibles.map((fila, i) => (
                    <tr key={i} className="transition-colors hover:bg-(--color-superficie-2)/60">
                        {fila.map((celda, j) => {
                            const tipo = seccion.columnas[j]?.tipo;
                            const esNum = tipo === 'entero' || tipo === 'porcentaje';

                            if (tipo === 'porcentaje') {
                                const pct = porcentajeNumero(celda);
                                return (
                                    <td key={j} className="px-6 py-4 text-sm">
                                        <div className="flex flex-col items-end gap-1.5">
                                            <span className="tabular-nums">{celda}</span>
                                            {pct !== null && (
                                                <span
                                                    className="h-1.5 w-24 overflow-hidden rounded-full"
                                                    style={{
                                                        background:
                                                            'color-mix(in oklab, var(--color-acento) 14%, transparent)',
                                                    }}
                                                    role="img"
                                                    aria-label={`${pct} por ciento`}
                                                >
                                                    <span
                                                        className="block h-full rounded-full transition-[width] duration-300"
                                                        style={{
                                                            width: `${Math.max(pct > 0 ? 3 : 0, pct)}%`,
                                                            background: 'var(--color-acento)',
                                                        }}
                                                    />
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                );
                            }

                            return (
                                <td
                                    key={j}
                                    className={`px-6 py-4 text-sm ${esNum ? 'text-right tabular-nums' : ''}`}
                                >
                                    {celda}
                                </td>
                            );
                        })}
                    </tr>
                ))}
            </TablaDatos>
            <Paginacion meta={pagina.meta} irAPagina={pagina.irAPagina} cambiarTamano={pagina.cambiarTamano} sustantivo="filas" />
        </section>
    );
}

export default function Reportes() {
    const { mostrar } = useToast();
    const [parametros, setParametros] = useSearchParams();
    const activo = parametros.get('r') ?? 'matriculas';
    const definicion = REPORTES.find((r) => r.clave === activo) ?? REPORTES[0];

    const [borrador, setBorrador] = useState(() => leerFiltros(parametros));

    const [reporte, setReporte] = useState(null);
    const [opciones, setOpciones] = useState({});
    const [errores, setErrores] = useState({});
    const [aviso, setAviso] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [descargando, setDescargando] = useState(null);

    useEffect(() => {
        setBorrador(leerFiltros(parametros));
    }, [parametros]);

    const consulta = new URLSearchParams();
    for (const campo of CAMPOS_FILTRO) {
        const valor = parametros.get(campo);
        if (valor) consulta.set(campo, valor);
    }
    const query = consulta.toString();

    const cargar = useCallback(async (clave, q) => {
        const llave = claveCache(`/reportes/${clave}`, q);
        const enCache = leerCache(llave);
        if (enCache) {
            setReporte(enCache);
            if (enCache.opciones) setOpciones(enCache.opciones);
            setCargando(false);
        } else {
            setCargando(true);
        }
        setErrores({});
        setAviso(null);
        try {
            const { data } = await cliente.get(`/reportes/${clave}${q ? `?${q}` : ''}`);
            guardarCache(llave, data);
            setReporte(data);
            if (data.opciones) setOpciones(data.opciones);
        } catch (error) {
            if (!enCache) setReporte(null);
            if (error instanceof ErrorDeValidacion) {
                setErrores(Object.fromEntries(Object.entries(error.errores).map(([c, l]) => [c, l[0]])));
                setAviso('Revisa los filtros seleccionados.');
            } else if (!enCache) {
                setAviso(error.message);
            }
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar(activo, query);
    }, [cargar, activo, query]);

    function aplicarFiltros(e) {
        e.preventDefault();
        const siguiente = new URLSearchParams({ r: activo });
        for (const campo of CAMPOS_FILTRO) {
            if (borrador[campo]) siguiente.set(campo, borrador[campo]);
        }
        setParametros(siguiente);
    }

    function quitarFiltros() {
        setParametros(new URLSearchParams({ r: activo }));
    }

    function cambiarReporte(clave) {
        setOpciones({});
        setParametros(new URLSearchParams({ r: clave }));
    }

    async function descargar(formato) {
        setDescargando(formato);
        setAviso(null);
        try {
            const { data, headers } = await cliente.get(
                `/reportes/${activo}/${formato}${query ? `?${query}` : ''}`,
                { responseType: 'blob' },
            );
            const disposicion = headers['content-disposition'] ?? '';
            const coincidencia = disposicion.match(/filename="?([^"]+)"?/i);
            const ext = formato === 'excel' ? 'xlsx' : 'pdf';
            const nombre = coincidencia?.[1] ?? `reporte-${activo}.${ext}`;

            const url = URL.createObjectURL(data);
            const enlace = document.createElement('a');
            enlace.href = url;
            enlace.download = nombre;
            document.body.appendChild(enlace);
            enlace.click();
            document.body.removeChild(enlace);
            URL.revokeObjectURL(url);
            mostrar(`Archivo ${ext.toUpperCase()} descargado.`);
        } catch (error) {
            setAviso(error.message || 'No pudimos generar el reporte.');
        } finally {
            setDescargando(null);
        }
    }

    const puedeDescargar = !cargando && reporte && !aviso;

    return (
        <section>
            <EncabezadoPagina titulo="Reportes" subtitulo={definicion.subtitulo} />

            <nav
                role="tablist"
                aria-label="Reportes disponibles"
                className="mb-6 flex flex-wrap gap-1 border-b border-(--color-borde)"
            >
                {REPORTES.map((r) => {
                    const seleccionado = activo === r.clave;
                    return (
                        <button
                            key={r.clave}
                            type="button"
                            role="tab"
                            aria-selected={seleccionado}
                            onClick={() => cambiarReporte(r.clave)}
                            className={
                                'cursor-pointer border-0 border-b-2 bg-transparent px-4 py-2.5 text-sm font-semibold transition-colors ' +
                                (seleccionado
                                    ? 'border-(--color-acento) text-(--color-acento)'
                                    : 'border-transparent text-(--color-texto-suave) hover:text-(--color-texto)')
                            }
                        >
                            {r.etiqueta}
                        </button>
                    );
                })}
            </nav>

            {(definicion.fechas || definicion.programa || definicion.rol || definicion.estado || definicion.cohorte) && (
                <form onSubmit={aplicarFiltros} noValidate className="superficie mb-6 rounded-xl p-6 shadow-sm">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {definicion.fechas && (
                            <>
                                <label>
                                    <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                        {definicion.labelDesde}
                                    </span>
                                    <input
                                        type="date"
                                        className={claseControl}
                                        max={borrador.hasta || undefined}
                                        value={borrador.desde}
                                        onChange={(e) => setBorrador((b) => ({ ...b, desde: e.target.value }))}
                                    />
                                    {errores.desde && (
                                        <span className="mt-1 block text-xs text-(--color-error)">{errores.desde}</span>
                                    )}
                                </label>
                                <label>
                                    <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                        Hasta
                                    </span>
                                    <input
                                        type="date"
                                        className={claseControl}
                                        min={borrador.desde || undefined}
                                        value={borrador.hasta}
                                        onChange={(e) => setBorrador((b) => ({ ...b, hasta: e.target.value }))}
                                    />
                                    {errores.hasta && (
                                        <span className="mt-1 block text-xs text-(--color-error)">{errores.hasta}</span>
                                    )}
                                </label>
                            </>
                        )}

                        {definicion.programa && (
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                    Programa
                                </span>
                                <select
                                    className={claseControl}
                                    value={borrador.programa_id}
                                    onChange={(e) => setBorrador((b) => ({ ...b, programa_id: e.target.value }))}
                                >
                                    <option value="">Todos</option>
                                    {(opciones.programas ?? []).map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.nombre}
                                        </option>
                                    ))}
                                </select>
                                {errores.programa_id && (
                                    <span className="mt-1 block text-xs text-(--color-error)">{errores.programa_id}</span>
                                )}
                            </label>
                        )}

                        {definicion.rol && (
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                    Rol
                                </span>
                                <select
                                    className={claseControl}
                                    value={borrador.rol}
                                    onChange={(e) => setBorrador((b) => ({ ...b, rol: e.target.value }))}
                                >
                                    <option value="">Todos</option>
                                    {(opciones.roles ?? []).map((r) => (
                                        <option key={r.value} value={r.value}>
                                            {r.label}
                                        </option>
                                    ))}
                                </select>
                                {errores.rol && (
                                    <span className="mt-1 block text-xs text-(--color-error)">{errores.rol}</span>
                                )}
                            </label>
                        )}

                        {definicion.estado && (
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                    {definicion.labelEstado}
                                </span>
                                <select
                                    className={claseControl}
                                    value={borrador.estado}
                                    onChange={(e) => setBorrador((b) => ({ ...b, estado: e.target.value }))}
                                >
                                    <option value="">Todos</option>
                                    {(opciones.estados ?? []).map((est) => {
                                        const valor = typeof est === 'string' ? est : est.value;
                                        return (
                                            <option key={valor} value={valor}>
                                                {est.label ?? ETIQUETA_ESTADO[valor] ?? valor}
                                            </option>
                                        );
                                    })}
                                </select>
                                {errores.estado && (
                                    <span className="mt-1 block text-xs text-(--color-error)">{errores.estado}</span>
                                )}
                            </label>
                        )}

                        {definicion.cohorte && (
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                    Cohorte
                                </span>
                                <select
                                    className={claseControl}
                                    value={borrador.cohorte_id}
                                    onChange={(e) => setBorrador((b) => ({ ...b, cohorte_id: e.target.value }))}
                                >
                                    <option value="">Todas</option>
                                    {(opciones.cohortes ?? []).map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.programa?.nombre ? `${c.programa.nombre} · ${c.nombre}` : c.nombre}
                                        </option>
                                    ))}
                                </select>
                                {errores.cohorte_id && (
                                    <span className="mt-1 block text-xs text-(--color-error)">{errores.cohorte_id}</span>
                                )}
                            </label>
                        )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-(--color-borde) pt-4">
                        <button type="submit" className="btn btn-primario">
                            Aplicar filtros
                        </button>
                        <button type="button" onClick={quitarFiltros} className="btn btn-secundario">
                            Quitar filtros
                        </button>
                    </div>
                </form>
            )}

            {aviso && (
                <p role="alert" className="superficie mb-6 border-(--color-error) p-4 text-sm text-(--color-error)">
                    {aviso}
                </p>
            )}

            {cargando && <Cargador texto="Cargando" />}

            {!cargando && reporte && (
                <div aria-live="polite" className="space-y-8">
                    {/* Cabecera del reporte: título, generación, filtros aplicados y descargas en un solo bloque. */}
                    <div className="superficie rounded-xl p-6 shadow-sm">
                        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                            <div className="min-w-0">
                                <h2 className="text-xl font-semibold tracking-tight">{reporte.titulo}</h2>
                                <p className="mt-1 text-sm text-(--color-texto-suave)">
                                    Generado el {reporte.generado_en}
                                </p>
                            </div>

                            {puedeDescargar && (
                                <div className="flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        disabled={descargando !== null}
                                        onClick={() => descargar('pdf')}
                                        className="btn btn-secundario"
                                    >
                                        <Icono nombre="documento" className="h-4 w-4 opacity-70" />
                                        {descargando === 'pdf' ? 'Generando PDF…' : 'Descargar PDF'}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={descargando !== null}
                                        onClick={() => descargar('excel')}
                                        className="btn btn-secundario"
                                    >
                                        <Icono nombre="guardar" className="h-4 w-4 opacity-70" />
                                        {descargando === 'excel' ? 'Generando Excel…' : 'Descargar Excel'}
                                    </button>
                                </div>
                            )}
                        </div>

                        {reporte.filtros_aplicados?.length > 0 && (
                            <div className="mt-5 flex flex-wrap gap-2 border-t border-(--color-borde) pt-4">
                                {reporte.filtros_aplicados.map((f) => {
                                    const sinAplicar = f.valor === 'Todos' || f.valor === 'Todas' || f.valor === 'Sin filtros';
                                    return (
                                        <span
                                            key={f.etiqueta}
                                            className={
                                                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ' +
                                                (sinAplicar
                                                    ? 'bg-(--color-superficie-2) text-(--color-texto-suave)'
                                                    : 'bg-(--color-acento-suave) text-(--color-acento)')
                                            }
                                        >
                                            <span className="opacity-70">{f.etiqueta}:</span>
                                            {f.valor}
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {reporte.sin_datos && (
                        <div
                            role="status"
                            className="rounded-xl border border-[color-mix(in_srgb,var(--color-aviso)_35%,transparent)] bg-(--color-aviso-fondo) px-5 py-4 text-sm font-medium text-(--color-aviso)"
                        >
                            {reporte.aviso_sin_datos}
                        </div>
                    )}

                    {reporte.totales?.length > 0 && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {reporte.totales.map((t, i) => (
                                <Tarjeta
                                    key={t.etiqueta}
                                    etiqueta={t.etiqueta}
                                    valor={t.valor}
                                    icono={iconoTotal(t.etiqueta)}
                                    destacado={i === 0}
                                />
                            ))}
                        </div>
                    )}

                    {reporte.secciones.map((seccion) => (
                        <SeccionReporte
                            key={`${activo}|${query}|${seccion.titulo}`}
                            seccion={seccion}
                            avisoSinDatos={reporte.aviso_sin_datos}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}
