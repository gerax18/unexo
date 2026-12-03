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
import { useToast } from '../../componentes/ToastContext';
import usePaginaLocal from '../../hooks/usePaginaLocal';

const REPORTES = [
    {
        clave: 'matriculas',
        etiqueta: 'Matrículas',
        subtitulo: 'Estudiantes matriculados según fecha, programa, edición, estado y origen.',
        fechas: true,
        labelDesde: 'Fecha de matrícula desde',
        programa: true,
        estado: true,
        labelEstado: 'Estado de la matrícula',
        cohorte: true,
        extras: [{ campo: 'origen', etiqueta: 'Origen', opciones: 'origenes' }],
    },
    {
        clave: 'ocupacion',
        etiqueta: 'Grupos',
        subtitulo: 'Grupos según período, edición, estado, tipo y modalidad.',
        fechas: true,
        labelDesde: 'Período desde',
        estado: true,
        labelEstado: 'Estado del grupo',
        cohorte: true,
        extras: [
            { campo: 'tipo', etiqueta: 'Tipo', opciones: 'tipos' },
            { campo: 'modalidad', etiqueta: 'Modalidad', opciones: 'modalidades' },
        ],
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
    },
    {
        clave: 'usuarios',
        etiqueta: 'Usuarios',
        subtitulo: 'Usuarios según rol, estado y fecha de registro.',
        fechas: true,
        labelDesde: 'Registrado desde',
        rol: true,
        estado: true,
        labelEstado: 'Estado del usuario',
    },
];

// Enlaces guardados de reportes que ahora son parte de "Matrículas".
const CLAVES_ANTERIORES = { 'matriculas-nominal': 'matriculas', catalogo: 'matriculas' };

const CAMPOS_FILTRO = ['desde', 'hasta', 'programa_id', 'rol', 'estado', 'cohorte_id', 'origen', 'tipo', 'modalidad'];

const leerFiltros = (parametros) => Object.fromEntries(CAMPOS_FILTRO.map((c) => [c, parametros.get(c) ?? '']));

const ETIQUETA_ESTADO = {
    programado: 'Programado',
    en_curso: 'En curso',
    finalizado: 'Finalizado',
    cancelado: 'Cancelado',
};

/** El total y las descargas usan todas las filas: solo se pagina lo que se ve. */
function SeccionReporte({ seccion, avisoSinDatos }) {
    const pagina = usePaginaLocal(seccion.filas);

    return (
        <section aria-label={seccion.titulo}>
            <TablaDatos
                caption={seccion.titulo}
                columnas={seccion.columnas.map((c) => ({
                    etiqueta: c.titulo,
                    alinear: c.tipo === 'entero' ? 'derecha' : 'izquierda',
                }))}
                vacio={seccion.filas.length === 0}
                vacioIcono="reportes"
                vacioTitulo="Sin filas"
                vacioDescripcion={seccion.vacio ?? avisoSinDatos}
            >
                {pagina.visibles.map((fila, i) => (
                    <tr key={i} className="transition-colors hover:bg-(--color-superficie-2)/60">
                        {fila.map((celda, j) => (
                            <td
                                key={j}
                                className={`px-6 py-4 text-sm ${seccion.columnas[j]?.tipo === 'entero' ? 'text-right tabular-nums' : ''}`}
                            >
                                {celda}
                            </td>
                        ))}
                    </tr>
                ))}
            </TablaDatos>
            <Paginacion meta={pagina.meta} irAPagina={pagina.irAPagina} cambiarTamano={pagina.cambiarTamano} sustantivo="registros" />
        </section>
    );
}

export default function Reportes() {
    const { mostrar } = useToast();
    const [parametros, setParametros] = useSearchParams();
    const pedido = parametros.get('r') ?? 'matriculas';
    const definicion = REPORTES.find((r) => r.clave === (CLAVES_ANTERIORES[pedido] ?? pedido)) ?? REPORTES[0];
    const activo = definicion.clave;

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

                        {(definicion.extras ?? []).map((extra) => (
                            <label key={extra.campo}>
                                <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                    {extra.etiqueta}
                                </span>
                                <select
                                    className={claseControl}
                                    value={borrador[extra.campo]}
                                    onChange={(e) => setBorrador((b) => ({ ...b, [extra.campo]: e.target.value }))}
                                >
                                    <option value="">{extra.campo === 'modalidad' ? 'Todas' : 'Todos'}</option>
                                    {(opciones[extra.opciones] ?? []).map((o) => (
                                        <option key={o.value} value={o.value}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                                {errores[extra.campo] && (
                                    <span className="mt-1 block text-xs text-(--color-error)">{errores[extra.campo]}</span>
                                )}
                            </label>
                        ))}

                        {definicion.cohorte && (
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-(--color-texto-suave)">
                                    Edición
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

            {aviso && (
                <p role="alert" className="superficie mb-6 border-(--color-error) p-4 text-sm text-(--color-error)">
                    {aviso}
                </p>
            )}

            {cargando && <Cargador texto="Cargando" />}

            {!cargando && reporte && (
                <div aria-live="polite" className="space-y-4">
                    <p className="text-sm text-(--color-texto-suave)">
                        {reporte.totales.map((t, i) => (
                            <span key={t.etiqueta}>
                                {i > 0 && ' · '}
                                {t.etiqueta}: <strong className="text-(--color-texto) tabular-nums">{t.valor}</strong>
                            </span>
                        ))}
                    </p>

                    {reporte.sin_datos && (
                        <div
                            role="status"
                            className="rounded-xl border border-[color-mix(in_srgb,var(--color-aviso)_35%,transparent)] bg-(--color-aviso-fondo) px-5 py-4 text-sm font-medium text-(--color-aviso)"
                        >
                            {reporte.aviso_sin_datos}
                        </div>
                    )}

                    {reporte.secciones.map((seccion) => (
                        <SeccionReporte
                            key={`${activo}|${query}|${seccion.titulo}`}
                            seccion={seccion}
                            avisoSinDatos={reporte.aviso_sin_datos}
                        />
                    ))}

                    {puedeDescargar && (
                        <div className="flex flex-wrap items-center justify-end gap-3">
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
            )}
        </section>
    );
}
