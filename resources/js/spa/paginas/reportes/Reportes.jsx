import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { claveCache, guardarCache, leerCache } from '../../api/cache';
import cliente, { ErrorDeValidacion } from '../../api/cliente';
import AtajosDeFecha from '../../componentes/AtajosDeFecha';
import AvisoError from '../../componentes/AvisoError';
import { claseControl } from '../../componentes/Campo';
import Cargador from '../../componentes/Cargador';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import BarrasRanking from '../../componentes/graficos/BarrasRanking';
import GrupoDeFiltro from '../../componentes/GrupoDeFiltro';
import Icono from '../../componentes/Icono';
import Insignia from '../../componentes/Insignia';
import Paginacion from '../../componentes/Paginacion';
import RangoDeFechas from '../../componentes/RangoDeFechas';
import SelectorBuscable from '../../componentes/SelectorBuscable';
import TablaDatos from '../../componentes/TablaDatos';
import { useToast } from '../../componentes/ToastContext';
import vacioDeLista from '../../componentes/vacioDeLista';
import usePaginaLocal from '../../hooks/usePaginaLocal';
import { PERIODOS, periodoAplicado, rangoDePeriodo } from '../../lib/fechas';
import { graficoDe } from '../../lib/graficoDeReporte';
import { vistaEnPantalla } from '../../lib/reporteEnPantalla';

const REPORTES = [
    {
        clave: 'matriculas',
        etiqueta: 'Matrículas',
        subtitulo: 'Estudiantes matriculados según fecha, programa, edición, módulo, estado, origen y saldo.',
        fechas: true,
        etiquetaFechas: 'Fecha de matrícula',
        programa: true,
        estado: true,
        cohorte: true,
        modulo: true,
        extras: [
            { campo: 'origen', etiqueta: 'Origen', opciones: 'origenes' },
            { campo: 'saldo', etiqueta: 'Saldo', opciones: 'saldos' },
        ],
    },
    {
        clave: 'ocupacion',
        etiqueta: 'Grupos',
        orden: 'Fecha',
        notaPeriodo: 'El período elige los grupos que funcionaron en esas fechas; los inscritos son todos los del grupo.',
        subtitulo: 'Grupos según período, edición, docente, módulo, aula, estado, tipo y modalidad.',
        fechas: true,
        etiquetaFechas: 'Período',
        estado: true,
        cohorte: true,
        docente: true,
        modulo: true,
        aula: true,
        extras: [
            { campo: 'tipo', etiqueta: 'Tipo', opciones: 'tipos' },
            { campo: 'modalidad', etiqueta: 'Modalidad', opciones: 'modalidades' },
        ],
    },
    {
        clave: 'ediciones',
        etiqueta: 'Ediciones',
        orden: 'Programa',
        notaPeriodo: 'El período elige las ediciones que funcionaron en esas fechas; las matrículas son todas las de la edición.',
        subtitulo: 'Ediciones de cada programa con su período, grupos y matrículas.',
        fechas: true,
        etiquetaFechas: 'Período',
        programa: true,
        estado: true,
    },
    {
        clave: 'usuarios',
        etiqueta: 'Usuarios',
        subtitulo: 'Usuarios según rol, estado, fecha de registro y último acceso.',
        fechas: true,
        etiquetaFechas: 'Registro',
        rol: true,
        estado: true,
        sinAcceso: true,
    },
    {
        clave: 'estudiantes-crm',
        etiqueta: 'Estudiantes del CRM',
        subtitulo: 'Estudiantes llegados del CRM según ciudad, profesión, cómo llegó, estado y fecha de registro.',
        fechas: true,
        etiquetaFechas: 'Registro',
        estado: true,
        crm: true,
    },
];

// Enlaces guardados de reportes que ahora son parte de "Matrículas".
const CLAVES_ANTERIORES = { 'matriculas-nominal': 'matriculas', catalogo: 'matriculas' };

const CAMPOS_FILTRO = ['desde', 'hasta', 'programa_id', 'rol', 'estado', 'cohorte_id', 'docente_id', 'modulo_id', 'aula_id',
    'origen', 'saldo', 'ciudad', 'profesion', 'tipo', 'modalidad', 'orden', 'sin_acceso_desde'];

const ETIQUETA_ESTADO = {
    programado: 'Programado',
    en_curso: 'En curso',
    finalizado: 'Finalizado',
    cancelado: 'Cancelado',
};

const claseLista = `${claseControl} min-h-9! w-64! max-w-full rounded-full! py-1! text-sm text-ellipsis`;

/** El total y las descargas usan todas las filas: solo se pagina lo que se ve. */
function SeccionReporte({ clave, seccion, avisoSinDatos }) {
    const vista = vistaEnPantalla(clave, seccion);
    const pagina = usePaginaLocal(vista.filas);

    return (
        <section aria-label={seccion.titulo}>
            <TablaDatos
                caption={seccion.titulo}
                columnas={vista.columnas.map((c) => ({
                    etiqueta: c.titulo,
                    alinear: c.numerica ? 'derecha' : 'izquierda',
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
                                className={`px-4 py-3.5 text-sm ${vista.columnas[j].numerica ? 'text-right tabular-nums' : ''}`}
                            >
                                <span className="inline-flex flex-wrap items-center gap-2">
                                    {celda.texto}
                                    {celda.insignia && <Insignia tono={celda.insignia.tono}>{celda.insignia.texto}</Insignia>}
                                </span>
                                {celda.barra !== undefined && (
                                    // El valor ya está escrito arriba: la barra solo ayuda a comparar.
                                    <span
                                        aria-hidden="true"
                                        className="mt-1 block h-1.5 w-24 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--color-acento)_12%,transparent)]"
                                    >
                                        <span
                                            className="block h-full rounded-full bg-(--color-acento)"
                                            style={{ width: `${celda.barra * 100}%` }}
                                        />
                                    </span>
                                )}
                                {celda.detalle && (
                                    <span className={`block text-xs text-(--color-texto-suave) ${celda.detalleFijo ? 'whitespace-pre' : ''}`}>
                                        {celda.detalle}
                                    </span>
                                )}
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

    function filtrarVarios(cambios) {
        const siguiente = new URLSearchParams(parametros);
        siguiente.set('r', activo);
        for (const [campo, valor] of Object.entries(cambios)) {
            if (valor) siguiente.set(campo, valor);
            else siguiente.delete(campo);
        }
        setParametros(siguiente);
    }

    const filtrar = (campo, valor) => filtrarVarios({ [campo]: valor });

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

    const grafico = reporte && graficoDe(activo, reporte.secciones[0]);
    const puedeDescargar = !cargando && reporte && !aviso && Object.keys(errores).length === 0;
    const filtro = (campo) => parametros.get(campo) ?? '';

    const porNombre = (lista) => (lista ?? []).map((o) => [String(o.id), o.nombre]);

    const porValor = (lista) => (lista ?? []).map((o) => [o.value, o.label]);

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
        definicion.docente && {
            campo: 'docente_id',
            etiqueta: 'Docente',
            todos: 'Todos los docentes',
            opciones: porNombre(opciones.docentes),
        },
        definicion.modulo && {
            campo: 'modulo_id',
            etiqueta: 'Módulo',
            todos: 'Todos los módulos',
            opciones: porNombre(opciones.modulos),
        },
        definicion.aula && {
            campo: 'aula_id',
            etiqueta: 'Aula',
            todos: 'Todas las aulas',
            opciones: porNombre(opciones.aulas),
        },
        ...(definicion.crm
            ? [
                  { campo: 'ciudad', etiqueta: 'Ciudad', todos: 'Todas las ciudades', opciones: porValor(opciones.ciudades) },
                  { campo: 'profesion', etiqueta: 'Profesión', todos: 'Todas las profesiones', opciones: porValor(opciones.profesiones) },
                  // Con muchos valores posibles, mejor una lista que una fila de botones.
                  { campo: 'origen', etiqueta: 'Cómo llegó', todos: 'Cómo llegó: todos', opciones: porValor(opciones.origenes) },
              ]
            : []),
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
        definicion.orden && {
            campo: 'orden',
            etiqueta: 'Orden',
            todos: definicion.orden,
            opciones: (opciones.ordenes ?? []).map((o) => [o.value, o.label]),
        },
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
            <EncabezadoPagina
                titulo="Reportes"
                subtitulo={definicion.subtitulo}
                acciones={[
                    ['pdf', 'PDF', 'documento'],
                    ['excel', 'Excel', 'guardar'],
                ].map(([formato, nombre, icono]) => (
                    <button
                        key={formato}
                        type="button"
                        disabled={!puedeDescargar || descargando !== null}
                        onClick={() => descargar(formato)}
                        className="btn btn-secundario"
                    >
                        <Icono nombre={icono} className="h-4 w-4 opacity-70" />
                        {descargando === formato ? `Generando ${nombre}…` : `Descargar ${nombre}`}
                    </button>
                ))}
            />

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
                        <AtajosDeFecha
                            etiqueta="Períodos"
                            opciones={PERIODOS}
                            activo={periodoAplicado(filtro('desde'), filtro('hasta'))}
                            rangoDe={rangoDePeriodo}
                            alElegir={filtrarVarios}
                        />
                    )}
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
                            <SelectorBuscable
                                aria-label={l.etiqueta}
                                aria-invalid={errores[l.campo] ? true : undefined}
                                className={claseLista}
                                valor={filtro(l.campo)}
                                opciones={l.opciones.map(([id, etiqueta]) => ({ id, etiqueta }))}
                                texto={(o) => o.etiqueta}
                                vacio={l.todos}
                                onElegir={(id) => filtrar(l.campo, id)}
                            />
                            {errorDe(l.campo)}
                        </div>
                    ))}
                    {definicion.sinAcceso && (
                        <div className="max-w-full">
                            <label className="flex flex-wrap items-center gap-2 rounded-3xl border border-(--color-borde) px-4 py-0.5 text-sm text-(--color-texto-suave) focus-within:border-(--color-acento) focus-within:ring-2 focus-within:ring-(--color-realce)/30">
                                <span className="font-medium">Sin ingresar desde</span>
                                <input
                                    type="date"
                                    className="cursor-pointer bg-transparent py-1 text-sm text-(--color-texto) focus:outline-none"
                                    value={filtro('sin_acceso_desde')}
                                    onChange={(e) => filtrar('sin_acceso_desde', e.target.value)}
                                />
                            </label>
                            {errorDe('sin_acceso_desde')}
                        </div>
                    )}
                </div>

                {definicion.notaPeriodo && (filtro('desde') || filtro('hasta')) && (
                    <p className="flex items-start gap-2 text-xs text-(--color-texto-suave)">
                        <Icono nombre="info" className="h-4 w-4 shrink-0" />
                        <span>{definicion.notaPeriodo}</span>
                    </p>
                )}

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
                    {reporte.sin_datos ? (
                        <TablaDatos
                            vacio
                            vacioIcono="reportes"
                            {...vacioDeLista({
                                filtrado: query !== '',
                                quitar: quitarFiltros,
                                titulo: 'Todavía no hay registros',
                                descripcion: 'El reporte se llenará cuando existan datos.',
                            })}
                        />
                    ) : (
                        <p className="text-sm text-(--color-texto-suave)">
                            {reporte.totales.map((t, i) => (
                                <span key={t.etiqueta}>
                                    {i > 0 && ' · '}
                                    {t.etiqueta}: <strong className="text-(--color-texto) tabular-nums">{t.valor}</strong>
                                </span>
                            ))}
                        </p>
                    )}

                    {grafico && <BarrasRanking {...grafico} />}

                    {reporte.secciones.map((seccion) => (
                        <SeccionReporte
                            key={`${activo}|${query}|${seccion.titulo}`}
                            clave={activo}
                            seccion={seccion}
                            avisoSinDatos={reporte.aviso_sin_datos}
                        />
                    ))}

                </div>
            )}
        </section>
    );
}
