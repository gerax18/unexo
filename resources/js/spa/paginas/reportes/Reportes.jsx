import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { claveCache, guardarCache, leerCache } from '../../api/cache';
import cliente, { ErrorDeValidacion } from '../../api/cliente';
import AvisoError from '../../componentes/AvisoError';
import { claseControl } from '../../componentes/Campo';
import Cargador from '../../componentes/Cargador';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import GrupoDeFiltro from '../../componentes/GrupoDeFiltro';
import Icono from '../../componentes/Icono';
import Paginacion from '../../componentes/Paginacion';
import RangoDeFechas from '../../componentes/RangoDeFechas';
import TablaDatos from '../../componentes/TablaDatos';
import { useToast } from '../../componentes/ToastContext';
import usePaginaLocal from '../../hooks/usePaginaLocal';

const REPORTES = [
    {
        clave: 'matriculas',
        etiqueta: 'Matrículas',
        subtitulo: 'Estudiantes matriculados según fecha, programa, edición, estado y origen.',
        fechas: true,
        etiquetaFechas: 'Fecha de matrícula',
        programa: true,
        estado: true,
        cohorte: true,
        extras: [{ campo: 'origen', etiqueta: 'Origen', opciones: 'origenes' }],
    },
    {
        clave: 'ocupacion',
        etiqueta: 'Grupos',
        subtitulo: 'Grupos según período, edición, estado, tipo y modalidad.',
        fechas: true,
        etiquetaFechas: 'Período',
        estado: true,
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
        etiquetaFechas: 'Período',
        programa: true,
        estado: true,
    },
    {
        clave: 'usuarios',
        etiqueta: 'Usuarios',
        subtitulo: 'Usuarios según rol, estado y fecha de registro.',
        fechas: true,
        etiquetaFechas: 'Registro',
        rol: true,
        estado: true,
    },
];

// Enlaces guardados de reportes que ahora son parte de "Matrículas".
const CLAVES_ANTERIORES = { 'matriculas-nominal': 'matriculas', catalogo: 'matriculas' };

const CAMPOS_FILTRO = ['desde', 'hasta', 'programa_id', 'rol', 'estado', 'cohorte_id', 'origen', 'tipo', 'modalidad'];

const ETIQUETA_ESTADO = {
    programado: 'Programado',
    en_curso: 'En curso',
    finalizado: 'Finalizado',
    cancelado: 'Cancelado',
};

const claseLista = `${claseControl} min-h-9! w-auto! max-w-full sm:max-w-72! rounded-full! py-1! text-sm`;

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

    const [reporte, setReporte] = useState(null);
    const [opciones, setOpciones] = useState({});
    const [errores, setErrores] = useState({});
    const [aviso, setAviso] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [descargando, setDescargando] = useState(null);

    const consulta = new URLSearchParams();
    for (const campo of CAMPOS_FILTRO) {
        const valor = parametros.get(campo);
        if (valor) consulta.set(campo, valor);
    }
    const query = consulta.toString();

    // Al filtrar seguido, una respuesta vieja no debe pisar a la última.
    const turno = useRef(0);

    const cargar = useCallback(async (clave, q) => {
        const mio = ++turno.current;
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
            if (mio !== turno.current) return;
            setReporte(data);
            if (data.opciones) setOpciones(data.opciones);
        } catch (error) {
            if (mio !== turno.current) return;
            if (!enCache) setReporte(null);
            if (error instanceof ErrorDeValidacion) {
                // Se muestran junto a su filtro, sin repetirlos en un aviso general.
                setErrores(Object.fromEntries(Object.entries(error.errores).map(([c, l]) => [c, l[0]])));
            } else if (!enCache) {
                setAviso(error.message);
            }
        } finally {
            if (mio === turno.current) setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar(activo, query);
    }, [cargar, activo, query]);

    function filtrar(campo, valor) {
        const siguiente = new URLSearchParams(parametros);
        siguiente.set('r', activo);
        if (valor) siguiente.set(campo, valor);
        else siguiente.delete(campo);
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

    const puedeDescargar = !cargando && reporte && !aviso && Object.keys(errores).length === 0;
    const filtro = (campo) => parametros.get(campo) ?? '';

    const listas = [
        definicion.programa && {
            campo: 'programa_id',
            etiqueta: 'Programa',
            todos: 'Todos los programas',
            opciones: (opciones.programas ?? []).map((p) => [String(p.id), p.nombre]),
        },
        definicion.cohorte && {
            campo: 'cohorte_id',
            etiqueta: 'Edición',
            todos: 'Todas las ediciones',
            opciones: (opciones.cohortes ?? []).map((c) => [
                String(c.id),
                c.programa?.nombre ? `${c.programa.nombre} · ${c.nombre}` : c.nombre,
            ]),
        },
    ].filter(Boolean);

    const grupos = [
        definicion.rol && {
            campo: 'rol',
            etiqueta: 'Rol',
            opciones: (opciones.roles ?? []).map((o) => [o.value, o.label]),
        },
        definicion.estado && {
            campo: 'estado',
            etiqueta: 'Estado',
            opciones: (opciones.estados ?? []).map((o) =>
                typeof o === 'string' ? [o, ETIQUETA_ESTADO[o] ?? o] : [o.value, o.label],
            ),
        },
        ...(definicion.extras ?? []).map((extra) => ({
            campo: extra.campo,
            etiqueta: extra.etiqueta,
            todos: extra.campo === 'modalidad' ? 'Todas' : 'Todos',
            opciones: (opciones[extra.opciones] ?? []).map((o) => [o.value, o.label]),
        })),
    ].filter(Boolean);

    const errorDe = (campo) =>
        errores[campo] && (
            <p className="campo-error">
                <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errores[campo]}</span>
            </p>
        );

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

            <div className="superficie mb-6 flex flex-col gap-4 rounded-2xl p-4 shadow-sm">
                <div className="flex flex-wrap items-start gap-3">
                    {definicion.fechas && (
                        <div className="max-w-full">
                            <RangoDeFechas
                                etiqueta={definicion.etiquetaFechas}
                                desde={filtro('desde')}
                                hasta={filtro('hasta')}
                                alCambiar={filtrar}
                            />
                            {errorDe('desde')}
                            {errorDe('hasta')}
                        </div>
                    )}
                    {listas.map((l) => (
                        <div key={l.campo} className="max-w-full">
                            <select
                                aria-label={l.etiqueta}
                                aria-invalid={errores[l.campo] ? true : undefined}
                                className={claseLista}
                                value={filtro(l.campo)}
                                onChange={(e) => filtrar(l.campo, e.target.value)}
                            >
                                <option value="">{l.todos}</option>
                                {l.opciones.map(([valor, etiqueta]) => (
                                    <option key={valor} value={valor}>
                                        {etiqueta}
                                    </option>
                                ))}
                            </select>
                            {errorDe(l.campo)}
                        </div>
                    ))}
                </div>

                {grupos.length > 0 && (
                    <div className="flex flex-wrap items-start gap-x-8 gap-y-3 border-t border-(--color-borde) pt-4">
                        {/* Van directo en la fila: cada control se mide contra ella. */}
                        {grupos.map((g) => (
                            <GrupoDeFiltro
                                key={`${activo}-${g.campo}`}
                                etiqueta={g.etiqueta}
                                opciones={[['', g.todos ?? 'Todos'], ...g.opciones].map(([valor, etiqueta]) => ({
                                    etiqueta,
                                    activo: filtro(g.campo) === valor,
                                    elegir: () => filtrar(g.campo, valor),
                                }))}
                            />
                        ))}
                        {query && (
                            <button
                                type="button"
                                onClick={quitarFiltros}
                                className="ml-auto cursor-pointer px-2 py-1.5 text-sm font-medium text-(--color-acento) hover:underline"
                            >
                                Quitar filtros
                            </button>
                        )}
                        {grupos.some((g) => errores[g.campo]) && (
                            <div className="w-full">
                                {grupos.map((g) => (
                                    <div key={g.campo}>{errorDe(g.campo)}</div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {aviso && (
                <AvisoError className="mb-6">
                    {aviso}
                </AvisoError>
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
