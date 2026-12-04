import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { claveCache, guardarCache, leerCache } from '../api/cache';
import cliente from '../api/cliente';
import { useAuth } from '../auth/AuthContext';
import AvisoError from '../componentes/AvisoError';
import BarraHerramientas from '../componentes/BarraHerramientas';
import Cargador from '../componentes/Cargador';
import EncabezadoPagina from '../componentes/EncabezadoPagina';
import EstadoDeCatalogo from '../componentes/EstadoDeCatalogo';
import Icono from '../componentes/Icono';
import Paginacion from '../componentes/Paginacion';
import PortadaCatalogo from '../componentes/PortadaCatalogo';
import TablaDatos from '../componentes/TablaDatos';
import vacioDeLista from '../componentes/vacioDeLista';
import { elementosDelCatalogo, ordenarElementos } from '../lib/catalogo';
import { TAMANOS, paginar } from '../lib/paginar';

const CLAVE_VISTA = 'catalogo-vista';

function vistaGuardada() {
    try {
        return localStorage.getItem(CLAVE_VISTA) === 'lista' ? 'lista' : 'tarjetas';
    } catch {
        return 'tarjetas';
    }
}

const COLUMNAS = [
    { etiqueta: 'Código' },
    { etiqueta: 'Nombre' },
    { etiqueta: 'Tipo' },
    { etiqueta: 'Módulos', alinear: 'derecha' },
    { etiqueta: 'Horas', alinear: 'derecha' },
    { etiqueta: 'Estado' },
];

export default function CatalogoPublico() {
    const { usuario } = useAuth();
    const esAdmin = usuario?.rol === 'administrador';
    const navegar = useNavigate();
    const [parametros, setParametros] = useSearchParams();
    const tab = parametros.get('tab') ?? 'todos';
    const q = parametros.get('q') ?? '';
    const orden = parametros.get('orden') ?? '';
    const pagina = Number(parametros.get('pagina')) || 1;
    const por = TAMANOS.includes(Number(parametros.get('por'))) ? Number(parametros.get('por')) : undefined;

    const [vista, setVista] = useState(vistaGuardada);
    const [textoBusqueda, setTextoBusqueda] = useState(q);
    const cacheInicial = leerCache(claveCache('/catalogo-publico', { q }));
    const [datos, setDatos] = useState(() => cacheInicial ?? { programas: [], modulos: [] });
    const [cargando, setCargando] = useState(() => !cacheInicial);
    const [aviso, setAviso] = useState(null);

    useEffect(() => {
        setTextoBusqueda(q);
    }, [q]);

    const cargar = useCallback(async (busqueda) => {
        const llave = claveCache('/catalogo-publico', { q: busqueda });
        const enCache = leerCache(llave);
        if (enCache) {
            setDatos(enCache);
            setCargando(false);
        } else {
            setCargando(true);
        }
        try {
            const { data } = await cliente.get('/catalogo-publico', { params: { q: busqueda } });
            guardarCache(llave, data);
            setDatos(data);
            setAviso(null);
        } catch (error) {
            if (!enCache) setAviso(error.message);
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        const id = setTimeout(() => cargar(q), 0);
        return () => clearTimeout(id);
    }, [cargar, q]);

    /** Todo cambio de búsqueda, filtro u orden vuelve a la primera página. */
    function cambiar(cambios) {
        const siguiente = new URLSearchParams(parametros);
        Object.entries({ pagina: '', ...cambios }).forEach(([campo, valor]) =>
            valor ? siguiente.set(campo, valor) : siguiente.delete(campo),
        );
        setParametros(siguiente);
    }

    function elegirVista(valor) {
        setVista(valor);
        try {
            localStorage.setItem(CLAVE_VISTA, valor);
        } catch {
            // Sin almacenamiento, la vista dura lo que dura la pantalla.
        }
    }

    const elementos = elementosDelCatalogo(datos);
    const cuantos = (tipo) => elementos.filter((e) => e.tipo === tipo).length;
    const filtrados = ordenarElementos(
        elementos.filter((e) => tab === 'todos' || e.tipo === (tab === 'programas' ? 'programa' : 'modulo')),
        orden,
    );
    const { visibles, meta } = paginar(filtrados, pagina, por);
    // Para volver del detalle con la misma búsqueda, filtro, orden y página.
    const estadoDeEnlace = { catalogo: parametros.toString() };
    // Sin nada propio, quitar los filtros no ayudaría: se explica en su lugar.
    const porLosFiltros = (q !== '' && (esAdmin || datos.hay_propios)) || (tab !== 'todos' && elementos.length > 0);

    return (
        <section>
            <EncabezadoPagina
                titulo={esAdmin ? 'Catálogo Académico' : 'Mis programas y módulos'}
                subtitulo={
                    esAdmin
                        ? 'Oferta abierta de programas y módulos independientes disponibles para inscripción.'
                        : `Solo lo que ${usuario?.rol === 'docente' ? 'dictas en tus grupos' : 'cursas o ya cursaste'}.`
                }
                acciones={
                    esAdmin && (
                        <>
                            <Link to="/programas/nuevo" className="btn btn-primario">
                                <Icono nombre="mas" className="h-4 w-4" />
                                Nuevo programa
                            </Link>
                            <Link to="/matriculas/nueva" className="btn btn-secundario">
                                <Icono nombre="matricula" className="h-4 w-4 text-(--color-acento)" />
                                Registrar matrícula
                            </Link>
                        </>
                    )
                }
            />

            <BarraHerramientas
                etiquetaPildoras="Ver"
                pildoras={[
                    { valor: 'programas', etiqueta: `Programas (${cuantos('programa')})` },
                    { valor: 'modulos', etiqueta: `Módulos (${cuantos('modulo')})` },
                    { valor: 'todos', etiqueta: `Ver Todos (${elementos.length})` },
                ]}
                pildoraActiva={tab}
                alSeleccionarPildora={(valor) => cambiar({ tab: valor })}
                grupos={[
                    {
                        etiqueta: 'Vista',
                        valor: vista,
                        opciones: [
                            ['tarjetas', 'Tarjetas'],
                            ['lista', 'Lista'],
                        ],
                        alElegir: elegirVista,
                    },
                ]}
                orden={{
                    filtrarVarios: cambiar,
                    opciones: [
                        { etiqueta: 'Nombre', parametros: { orden: '' }, activa: orden !== 'inicio' },
                        { etiqueta: 'Fecha de inicio', parametros: { orden: 'inicio' }, activa: orden === 'inicio' },
                    ],
                }}
                busqueda={textoBusqueda}
                placeholder="Buscar en catálogo…"
                alCambiarBusqueda={setTextoBusqueda}
                alBuscar={(valor) => cambiar({ q: valor })}
                alLimpiarBusqueda={() => {
                    setTextoBusqueda('');
                    cambiar({ q: '' });
                }}
            />

            {aviso && <AvisoError className="mb-4">{aviso}</AvisoError>}

            {cargando && <Cargador texto="Cargando" />}

            {!cargando && !aviso && filtrados.length === 0 && (
                <TablaDatos
                    vacio
                    vacioIcono="catalogo"
                    {...vacioDeLista({
                        filtrado: porLosFiltros,
                        quitar: () => cambiar({ q: '', tab: '' }),
                        titulo: esAdmin ? 'No hay oferta abierta' : 'Todavía no tienes programas ni módulos',
                        descripcion: esAdmin
                            ? 'Aparecerán aquí los programas y módulos con estado abierto.'
                            : 'Aparecerán aquí cuando tengas una matrícula o un grupo asignado.',
                    })}
                />
            )}

            {!cargando && filtrados.length > 0 && vista === 'tarjetas' && (
                <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {visibles.map((e) => (
                        <li key={`${e.tipo}-${e.id}`} className="flex">
                            <Link
                                to={e.ruta}
                                state={estadoDeEnlace}
                                className="superficie flex w-full flex-col overflow-hidden rounded-xl no-underline shadow-sm transition-shadow hover:shadow-md"
                            >
                                <PortadaCatalogo id={e.id} imagen={e.imagen} />
                                <span className="flex flex-1 flex-col items-start gap-2 p-5">
                                    <span className="line-clamp-2 text-base leading-snug font-bold text-(--color-texto)">
                                        {e.nombre}
                                    </span>
                                    <span className="text-xs text-(--color-texto-suave)">{e.linea}</span>
                                    <span className="mt-auto pt-1">
                                        <EstadoDeCatalogo estado={e.estado} pendientePago={e.pendientePago} />
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}

            {!cargando && filtrados.length > 0 && vista === 'lista' && (
                <TablaDatos caption="Programas y módulos del catálogo" columnas={COLUMNAS} compacto>
                    {visibles.map((e) => (
                        <tr
                            key={`${e.tipo}-${e.id}`}
                            onClick={() => navegar(e.ruta, { state: estadoDeEnlace })}
                            className="cursor-pointer transition-colors hover:bg-(--color-superficie-2)/60"
                        >
                            <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">{e.codigo}</td>
                            <td className="px-4 py-3.5 text-sm font-medium">
                                <Link
                                    to={e.ruta}
                                    state={estadoDeEnlace}
                                    onClick={(evento) => evento.stopPropagation()}
                                    className="text-(--color-acento) no-underline hover:underline"
                                >
                                    {e.nombre}
                                </Link>
                            </td>
                            <td className="px-4 py-3.5 text-sm">{e.tipo === 'programa' ? 'Programa' : 'Módulo'}</td>
                            <td className="px-4 py-3.5 text-right text-sm tabular-nums">{e.cantidadModulos ?? '—'}</td>
                            <td className="px-4 py-3.5 text-right text-sm tabular-nums">{e.horas ?? '—'}</td>
                            <td className="px-4 py-3.5">
                                <EstadoDeCatalogo estado={e.estado} pendientePago={e.pendientePago} />
                            </td>
                        </tr>
                    ))}
                </TablaDatos>
            )}

            {!cargando && (
                <Paginacion
                    meta={meta}
                    irAPagina={(numero) => cambiar({ pagina: numero > 1 ? String(numero) : '' })}
                    cambiarTamano={(tamano) => cambiar({ por: String(tamano) })}
                    sustantivo="programas y módulos"
                />
            )}
        </section>
    );
}
