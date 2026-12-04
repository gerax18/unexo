import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import cliente from '../../api/cliente';
import AvisoError from '../../componentes/AvisoError';
import BarraHerramientas from '../../componentes/BarraHerramientas';
import Cargador from '../../componentes/Cargador';
import DialogoConfirmacion from '../../componentes/DialogoConfirmacion';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import Icono from '../../componentes/Icono';
import Paginacion from '../../componentes/Paginacion';
import TablaDatos from '../../componentes/TablaDatos';
import { useToast } from '../../componentes/ToastContext';
import vacioDeLista from '../../componentes/vacioDeLista';
import usePaginaLocal from '../../hooks/usePaginaLocal';
import SelectorBuscable from '../../componentes/SelectorBuscable';
import { ESTADOS_DE_MODULO, filtrarPlan, paginaDePosicion, resumenDelPlan } from '../../lib/programa';
import Ayuda from '../../componentes/Ayuda';
import { AYUDAS } from '../../lib/ayudas';

const ACCION_DE_FILA =
    'rounded-md border-0 bg-transparent p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent';
const ACCION_DE_ORDEN = `${ACCION_DE_FILA} text-(--color-texto-suave) hover:bg-(--color-acento-suave) hover:text-(--color-acento)`;

export default function ProgramaDetalle() {
    const { id } = useParams();
    const { mostrar } = useToast();

    const [programa, setPrograma] = useState(null);
    const [opciones, setOpciones] = useState({ modulos_disponibles: [], modulos_disponibles_total: 0, limites: {} });
    const [aAgregar, setAAgregar] = useState('');
    const [aviso, setAviso] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [porQuitar, setPorQuitar] = useState(null);
    const [agregando, setAgregando] = useState(false);
    // La caja guarda lo escrito; la lista cambia recién al buscar.
    const [texto, setTexto] = useState('');
    const [filtros, setFiltros] = useState({ busqueda: '', estado: '' });
    const plan = programa?.modulos ?? [];
    const modulosVisibles = filtrarPlan(plan, filtros);
    const paginaModulos = usePaginaLocal(modulosVisibles, id);
    const filtrado = Boolean(filtros.busqueda || filtros.estado);
    // Sin módulos no hay nada que ver: el selector aparece ya abierto.
    const panelAbierto = agregando || plan.length === 0;

    const cambiarFiltros = (cambio) => {
        setFiltros((f) => ({ ...f, ...cambio }));
        paginaModulos.irAPagina(1);
    };

    const quitarFiltros = () => {
        setTexto('');
        cambiarFiltros({ busqueda: '', estado: '' });
    };

    // Sigue al módulo cuando el cambio lo deja en otra página.
    const mostrarPosicion = (posicion) => paginaModulos.irAPagina(paginaDePosicion(posicion, paginaModulos.meta.per_page));

    const cargar = useCallback(async () => {
        try {
            const [resP, resO] = await Promise.all([
                cliente.get(`/catalogo/programas/${id}`),
                cliente.get('/catalogo/opciones', { params: { programa: id } }),
            ]);
            setPrograma(resP.data.data);
            setOpciones(resO.data);
            setAviso(null);
        } catch (error) {
            setAviso(error.message);
        } finally {
            setCargando(false);
        }
    }, [id]);

    useEffect(() => {
        cargar();
    }, [cargar]);

    async function operarPlan(peticion) {
        setAviso(null);
        setGuardando(true);
        try {
            const { data } = await peticion();
            mostrar(data.mensaje);
            await cargar();
            return true;
        } catch (error) {
            // Se vuelve a pedir el plan guardado antes de mostrar el motivo.
            await cargar();
            setAviso(error.errores?.modulo_id?.[0] ?? error.message);
            return false;
        } finally {
            setGuardando(false);
        }
    }

    async function mover(modulo, direccion) {
        const posicion = plan.indexOf(modulo) + (direccion === 'subir' ? 0 : 2);
        const hecho = await operarPlan(() => cliente.patch(`/catalogo/programas/${id}/modulos/${modulo.id}/mover`, { direccion }));
        if (hecho) mostrarPosicion(posicion);
    }

    async function agregar() {
        const posicion = plan.length + 1;
        // El panel sigue abierto aunque este sea el primer módulo.
        setAgregando(true);
        const hecho = await operarPlan(() => cliente.post(`/catalogo/programas/${id}/modulos`, { modulo_id: aAgregar }));
        setAAgregar('');

        if (hecho) {
            // Con un filtro puesto, el módulo nuevo podría no verse.
            setTexto('');
            setFiltros({ busqueda: '', estado: '' });
            mostrarPosicion(posicion);
        }
    }

    function quitar() {
        const modulo = porQuitar;
        setPorQuitar(null);
        operarPlan(() => cliente.delete(`/catalogo/programas/${id}/modulos/${modulo.id}`));
    }

    const botonCerrar = plan.length > 0 && (
        <button type="button" onClick={() => setAgregando(false)} className="btn btn-secundario sm:ml-auto">
            Cerrar
        </button>
    );

    if (cargando) return <Cargador texto="Cargando" />;
    if (!programa) {
        return (
            <AvisoError>
                {aviso ?? 'No se encontró el programa.'}
            </AvisoError>
        );
    }

    const limiteSelect = opciones.limites?.opciones_select ?? 100;

    return (
        <section>
            <EncabezadoPagina
                volverA="/programas"
                volverTexto="Volver a programas"
                accionesQueBajan
                titulo={programa.nombre}
                extraTitulo={
                    <span
                        className={
                            'inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ' +
                            (programa.estado_comercial === 'abierto'
                                ? 'bg-(--color-exito-fondo) text-(--color-exito) ring-[color-mix(in_srgb,var(--color-exito)_30%,transparent)]'
                                : 'bg-(--color-superficie-2) text-(--color-texto-suave) ring-(--color-borde)')
                        }
                    >
                        {programa.estado_label}
                    </span>
                }
                subtitulo={
                    <>
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                            <span className="font-bold text-(--color-acento)">{programa.codigo}</span>
                            {[programa.version && `v${programa.version}`, ...resumenDelPlan(plan)]
                                .filter(Boolean)
                                .map((dato) => (
                                    <span key={dato}>· {dato}</span>
                                ))}
                        </span>
                        {programa.descripcion && <span className="mt-1 block max-w-md text-sm">{programa.descripcion}</span>}
                    </>
                }
                acciones={
                    <>
                        <Link to={`/cohortes/nueva?programa_id=${programa.id}`} className="btn btn-primario min-h-9! text-xs">
                            <Icono nombre="mas" className="h-4 w-4" />
                            Nueva edición de este programa
                        </Link>
                        <Link to={`/reportes?r=ediciones&programa_id=${programa.id}`} className="btn btn-secundario min-h-9! text-xs">
                            <Icono nombre="reportes" className="h-4 w-4" />
                            Ver sus ediciones
                        </Link>
                        <Link to={`/programas/${programa.id}`} className="btn btn-secundario min-h-9! text-xs">
                            <Icono nombre="editar" className="h-4 w-4" />
                            Editar
                        </Link>
                    </>
                }
            />

            {aviso && (
                <AvisoError className="my-4">
                    {aviso}
                </AvisoError>
            )}

            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold">Módulos del programa (en orden)</h2>
                    <Ayuda sobre="el plan de estudio" texto={AYUDAS.planDeEstudio} />
                </div>
                {plan.length > 0 && (
                    <button
                        type="button"
                        aria-expanded={panelAbierto}
                        aria-controls="agregar-modulo"
                        onClick={() => setAgregando(true)}
                        className="btn btn-secundario min-h-9! text-xs"
                    >
                        <Icono nombre="mas" className="h-4 w-4" />
                        Agregar módulo
                    </button>
                )}
            </div>

            {panelAbierto && (
                <div
                    id="agregar-modulo"
                    className="mb-4 rounded-xl border border-(--color-borde) bg-(--color-superficie-cabecera) p-5"
                >
                    {opciones.modulos_disponibles.length === 0 ? (
                        <div className="flex flex-wrap items-center gap-2 text-sm text-(--color-texto-suave)">
                            <Icono nombre="alerta" className="h-5 w-5 text-(--color-aviso)" />
                            <span>No quedan módulos por agregar.</span>
                            <Link to="/modulos/nuevo" className="font-medium text-(--color-acento) hover:underline">
                                Crear un módulo nuevo
                            </Link>
                            {botonCerrar}
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <div className="campo-caja max-w-lg flex-1">
                                    <SelectorBuscable
                                        tipo="modulos"
                                        filtros={{ sin_programa: id }}
                                        aria-label="Módulo a agregar"
                                        valor={aAgregar}
                                        opciones={opciones.modulos_disponibles}
                                        texto={(m) => `${m.codigo} • ${m.nombre}`}
                                        placeholder="Elige un módulo para agregar…"
                                        onElegir={(valor) => setAAgregar(valor)}
                                    />
                                    <Icono nombre="chevron" className="campo-flecha" />
                                </div>
                                <button
                                    type="button"
                                    disabled={!aAgregar}
                                    onClick={agregar}
                                    className="btn btn-primario"
                                >
                                    <Icono nombre="mas" className="h-4 w-4" />
                                    Agregar al final
                                </button>
                                {botonCerrar}
                            </div>
                            {!aAgregar && (
                                <p className="mt-2 text-xs text-(--color-texto-suave)">
                                    Elige un módulo para activar el botón.
                                </p>
                            )}
                            {opciones.modulos_disponibles_total > limiteSelect && (
                                <p className="mt-2 text-xs text-(--color-aviso)">
                                    Se muestran los primeros {opciones.modulos_disponibles.length} de{' '}
                                    {opciones.modulos_disponibles_total} módulos disponibles. Escribe para buscar los demás.
                                </p>
                            )}
                        </>
                    )}
                </div>
            )}

            {plan.length > 0 && (
                <BarraHerramientas
                    pildoras={ESTADOS_DE_MODULO}
                    pildoraActiva={filtros.estado}
                    alSeleccionarPildora={(estado) => cambiarFiltros({ estado })}
                    busqueda={texto}
                    placeholder="Buscar módulo por nombre o código…"
                    alCambiarBusqueda={setTexto}
                    alBuscar={(busqueda) => cambiarFiltros({ busqueda })}
                    alLimpiarBusqueda={quitarFiltros}
                />
            )}

            {filtrado && (
                <p className="mb-3 text-xs text-(--color-texto-suave)" role="status">
                    Para cambiar el orden, quita la búsqueda y el filtro.
                </p>
            )}

            <div className="mb-6">
                <TablaDatos
                    caption="Módulos del programa en orden secuencial"
                    columnas={[
                        { etiqueta: '#' },
                        { etiqueta: 'Código' },
                        { etiqueta: 'Módulo' },
                        { etiqueta: 'Horas' },
                        { etiqueta: 'Estado' },
                        { etiqueta: 'Acciones', alinear: 'derecha' },
                    ]}
                    vacio={modulosVisibles.length === 0}
                    vacioIcono="modulos"
                    {...vacioDeLista({
                        filtrado: plan.length > 0,
                        quitar: quitarFiltros,
                        titulo: 'Este programa todavía no tiene módulos',
                        descripcion: 'Agrega módulos desde el selector de arriba para armar el plan de estudios.',
                    })}
                >
                    {paginaModulos.visibles.map((m) => {
                        const i = plan.indexOf(m);

                        return (
                            <tr key={m.id} className="transition-colors hover:bg-(--color-superficie-2)/60">
                                <td className="px-6 py-4 text-sm font-bold text-(--color-texto-suave) whitespace-nowrap tabular-nums">
                                    {m.orden ?? i + 1}
                                </td>
                                <td className="px-6 py-4 text-sm font-medium text-(--color-texto-suave) whitespace-nowrap">
                                    {m.codigo}
                                </td>
                                <td className="px-6 py-4 text-sm font-semibold">
                                    <Link to={`/modulos/${m.id}`} className="hover:text-(--color-acento) hover:underline">
                                        {m.nombre}
                                    </Link>
                                </td>
                                <td className="px-6 py-4 text-sm text-(--color-texto-suave) whitespace-nowrap tabular-nums">
                                    {m.duracion_horas ?? '—'}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span
                                        className={
                                            'inline-flex rounded-md px-2.5 py-1 text-xs font-medium ' +
                                            (m.estado_comercial === 'abierto'
                                                ? 'bg-(--color-exito-fondo) text-(--color-exito)'
                                                : 'bg-(--color-superficie-2) text-(--color-texto-suave)')
                                        }
                                    >
                                        {m.estado_label}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right whitespace-nowrap">
                                    <div className="flex items-center justify-end gap-1.5">
                                        <button
                                            type="button"
                                            title="Subir"
                                            aria-label={`Subir ${m.nombre}`}
                                            disabled={guardando || filtrado || i === 0}
                                            onClick={() => mover(m, 'subir')}
                                            className={ACCION_DE_ORDEN}
                                        >
                                            <Icono nombre="subir" className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            title="Bajar"
                                            aria-label={`Bajar ${m.nombre}`}
                                            disabled={guardando || filtrado || i === plan.length - 1}
                                            onClick={() => mover(m, 'bajar')}
                                            className={ACCION_DE_ORDEN}
                                        >
                                            <Icono nombre="bajar" className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            title="Quitar"
                                            aria-label={`Quitar ${m.nombre}`}
                                            disabled={guardando}
                                            onClick={() => setPorQuitar(m)}
                                            className={`${ACCION_DE_FILA} ml-1 text-(--color-error) hover:bg-(--color-error-fondo)`}
                                        >
                                            <Icono nombre="cerrar" className="h-4 w-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </TablaDatos>

                <Paginacion
                    meta={paginaModulos.meta}
                    irAPagina={paginaModulos.irAPagina}
                    cambiarTamano={paginaModulos.cambiarTamano}
                    sustantivo="módulos"
                />
            </div>

            <DialogoConfirmacion
                abierto={porQuitar !== null}
                titulo="Quitar módulo del programa"
                mensaje={`"${porQuitar?.nombre}" dejará de formar parte del plan de estudio. El módulo no se elimina del sistema.`}
                confirmarTexto="Quitar"
                peligro
                alConfirmar={quitar}
                alCancelar={() => setPorQuitar(null)}
            />
        </section>
    );
}
