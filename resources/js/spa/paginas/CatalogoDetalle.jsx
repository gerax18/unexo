import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import cliente from '../api/cliente';
import { useAuth } from '../auth/AuthContext';
import AvisoError from '../componentes/AvisoError';
import Cargador from '../componentes/Cargador';
import EstadoDeCatalogo from '../componentes/EstadoDeCatalogo';
import Icono from '../componentes/Icono';
import Insignia from '../componentes/Insignia';
import PortadaCatalogo from '../componentes/PortadaCatalogo';
import TemarioDelModulo from '../componentes/TemarioDelModulo';
import { formatoFecha } from '../lib/fechas';

const bolivianos = (monto) =>
    `Bs. ${Number(monto).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Un dato con su rótulo; sin valor no ocupa espacio. */
function Dato({ rotulo, children, className = '' }) {
    if (!children) return null;

    return (
        <div className={className}>
            <dt className="mb-1 text-sm font-medium text-(--color-texto-suave)">{rotulo}</dt>
            <dd className="text-sm">{children}</dd>
        </div>
    );
}

function GrupoDelModulo({ grupo, rol }) {
    const horarios = grupo.horarios ?? [];
    const virtual = grupo.modalidad === 'virtual' || grupo.modalidad === 'mixta';
    const pantalla = { docente: '/mis-grupos', estudiante: '/mis-cursos' }[rol];

    return (
        <div className="rounded-lg border border-(--color-borde) bg-(--color-superficie-cabecera) p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">{grupo.nombre}</h4>
                <EstadoDeCatalogo estado={grupo.fase_etiqueta ?? grupo.estado_label} />
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                <Dato rotulo="Docente">{grupo.docente}</Dato>
                <Dato rotulo="Período">{grupo.periodo_texto}</Dato>
                <Dato rotulo="Modalidad">{[grupo.modalidad_label, grupo.aula].filter(Boolean).join(' · ')}</Dato>
                <Dato rotulo="Horarios">
                    {horarios.length > 0 &&
                        horarios.map((h) => (
                            <span key={`${h.dia_semana}-${h.hora_inicio}`} className="block tabular-nums">
                                {h.dia_label} {h.hora_inicio} – {h.hora_fin}
                            </span>
                        ))}
                </Dato>
            </dl>
            <div className="mt-4 flex flex-wrap items-center gap-3">
                {grupo.enlace_videoconferencia && (
                    <a href={grupo.enlace_videoconferencia} target="_blank" rel="noreferrer" className="btn btn-primario">
                        <Icono nombre="video" className="h-4 w-4" />
                        Entrar a la clase
                    </a>
                )}
                {pantalla && (
                    <Link to={`${pantalla}/${grupo.id}`} className="btn btn-secundario">
                        {rol === 'docente' ? 'Ver mi grupo' : 'Ver mi curso'}
                    </Link>
                )}
            </div>
            {rol === 'estudiante' && virtual && !grupo.enlace_videoconferencia && (
                <p className="mt-3 text-xs text-(--color-texto-suave)">
                    El enlace de la clase estará disponible cuando tu matrícula esté activa y el grupo se encuentre por
                    iniciar o en curso.
                </p>
            )}
        </div>
    );
}

function InformacionDeModulo({ modulo, grupos, rol, alCambiar }) {
    const vacio =
        !modulo.descripcion &&
        !modulo.prerrequisito &&
        !modulo.temario_url &&
        !modulo.puede_editar_temario &&
        grupos.length === 0;

    return (
        <div className="space-y-4">
            {modulo.descripcion && <p className="text-sm leading-relaxed">{modulo.descripcion}</p>}
            {modulo.prerrequisito && (
                <dl>
                    <Dato rotulo="Prerrequisito">{modulo.prerrequisito}</Dato>
                </dl>
            )}
            {(modulo.temario_url || modulo.puede_editar_temario) && (
                <TemarioDelModulo modulo={modulo} alCambiar={alCambiar} />
            )}
            {grupos.map((g) => (
                <GrupoDelModulo key={g.id} grupo={g} rol={rol} />
            ))}
            {vacio && <p className="text-sm text-(--color-texto-suave)">Sin más información registrada.</p>}
        </div>
    );
}

function Modulos({ modulos, rol, alCambiar }) {
    const verbo = rol === 'docente' ? 'Dictas' : 'Cursas';

    return (
        <section aria-labelledby="titulo-modulos">
            <h2 id="titulo-modulos" className="mb-2 text-base font-semibold">
                Módulos
            </h2>
            {modulos.length === 0 ? (
                <p className="superficie rounded-xl p-4 text-sm text-(--color-texto-suave) shadow-sm">
                    Sin módulos abiertos por ahora.
                </p>
            ) : (
                <div className="superficie divide-y divide-(--color-borde) overflow-hidden rounded-xl shadow-sm">
                    {modulos.map((m, indice) => (
                        <details key={m.id} className="group">
                            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 transition-colors select-none hover:bg-(--color-superficie-2)/60 [&::-webkit-details-marker]:hidden">
                                <Icono
                                    nombre="chevron"
                                    className="h-4 w-4 shrink-0 text-(--color-acento) transition-transform group-open:rotate-180"
                                />
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--color-superficie-2) text-xs font-bold text-(--color-texto-suave)">
                                    {indice + 1}
                                </span>
                                <span className="flex flex-1 flex-wrap items-center gap-2 text-sm font-semibold">
                                    {m.nombre}
                                    {m.propio && <Insignia tono="exito">{verbo}</Insignia>}
                                </span>
                                {m.duracion_horas > 0 && (
                                    <span className="shrink-0 text-sm text-(--color-texto-suave) tabular-nums">
                                        {m.duracion_horas} h
                                    </span>
                                )}
                            </summary>
                            <div className="border-t border-(--color-borde) px-4 py-3">
                                <InformacionDeModulo modulo={m} grupos={m.grupos ?? []} rol={rol} alCambiar={alCambiar} />
                            </div>
                        </details>
                    ))}
                </div>
            )}
        </section>
    );
}

/** Detalle de un programa o módulo del catálogo, de solo consulta (spec 027). */
export default function CatalogoDetalle({ tipo }) {
    const { id } = useParams();
    const { usuario } = useAuth();
    const rol = usuario?.rol;
    const esAdmin = rol === 'administrador';
    const busqueda = useLocation().state?.catalogo;
    const [datos, setDatos] = useState(null);
    const [aviso, setAviso] = useState(null);

    const ruta = `/catalogo-publico/${tipo === 'programa' ? 'programas' : 'modulos'}/${id}`;

    // Tras cambiar un temario se vuelven a pedir los datos sin cerrar lo que está abierto.
    const recargar = () =>
        cliente
            .get(ruta)
            .then(({ data }) => setDatos(data))
            .catch((e) => setAviso(e.message));

    useEffect(() => {
        let vigente = true;
        setDatos(null);
        setAviso(null);

        cliente
            .get(ruta)
            .then(({ data }) => vigente && setDatos(data))
            .catch((e) => vigente && setAviso(e.message));

        return () => {
            vigente = false;
        };
    }, [ruta]);

    const volver = (
        <div className="mb-3">
            <Link
                to={busqueda ? `/catalogo?${busqueda}` : '/catalogo'}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-(--color-texto-suave) no-underline transition-colors hover:text-(--color-acento)"
            >
                <Icono nombre="volver" className="h-4 w-4" />
                Volver al catálogo
            </Link>
        </div>
    );

    // `datos` puede ser todavía el del elemento anterior al cambiar de dirección.
    if (aviso || !datos || datos.id !== id) {
        return (
            <section className="mx-auto max-w-4xl">
                {volver}
                {aviso ? <AvisoError>{aviso}</AvisoError> : <Cargador texto="Cargando" />}
            </section>
        );
    }

    const esPrograma = tipo === 'programa';
    const ediciones = datos.ediciones ?? [];
    const horas = esPrograma ? datos.duracion_total_horas : datos.duracion_horas;
    const ficha = [
        ['Precio', datos.precio != null && bolivianos(datos.precio)],
        ['Certificación', datos.certificado],
        ['Duración', horas > 0 && `${horas} horas`],
    ].filter(([, valor]) => valor);

    return (
        <section className="mx-auto max-w-4xl">
            {volver}

            <div className="superficie mb-5 rounded-xl p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="w-14 shrink-0 overflow-hidden rounded-lg">
                        <PortadaCatalogo id={datos.id} imagen={datos.imagen_portada_url} className="h-14" />
                    </div>
                    <div className="min-w-[200px] flex-1">
                        <h1 className="text-xl font-bold tracking-tight">{datos.nombre}</h1>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-(--color-acento)">
                                {datos.codigo}
                                {datos.version ? ` · v${datos.version}` : ''}
                            </span>
                            <EstadoDeCatalogo pendientePago={datos.pendiente_pago} />
                        </div>
                    </div>
                    {esAdmin && (
                        <div className="flex flex-wrap gap-2">
                            {esPrograma ? (
                                <>
                                    <Link to={`/cohortes/nueva?programa_id=${datos.id}`} className="btn btn-primario min-h-9! text-xs">
                                        <Icono nombre="mas" className="h-4 w-4" />
                                        Nueva edición
                                    </Link>
                                    <Link to={`/programas/${datos.id}/ver`} className="btn btn-secundario min-h-9! text-xs">
                                        Gestionar
                                    </Link>
                                </>
                            ) : (
                                <Link to={`/grupos/nuevo?modulo_id=${datos.id}`} className="btn btn-primario min-h-9! text-xs">
                                    <Icono nombre="mas" className="h-4 w-4" />
                                    Aperturar grupo
                                </Link>
                            )}
                        </div>
                    )}
                </div>

                {esPrograma && datos.descripcion && (
                    <p className="mt-3 text-sm text-(--color-texto-suave)">{datos.descripcion}</p>
                )}

                {(ficha.length > 0 || esPrograma) && (
                    <div className="mt-3 space-y-2 border-t border-(--color-borde) pt-3 text-sm">
                        {ficha.length > 0 && (
                            <dl className="flex flex-wrap gap-x-6 gap-y-1">
                                {ficha.map(([rotulo, valor]) => (
                                    <div key={rotulo} className="flex gap-1.5">
                                        <dt className="text-(--color-texto-suave)">{rotulo}:</dt>
                                        <dd className="font-medium">{valor}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                        {esPrograma &&
                            (ediciones.length === 0 ? (
                                <p className="text-(--color-texto-suave)">
                                    {esAdmin ? 'Sin edición vigente' : 'Sin edición asignada'}
                                </p>
                            ) : (
                                ediciones.map((e) => (
                                    <p key={e.id} className="flex flex-wrap items-center gap-2">
                                        <span className="text-(--color-texto-suave)">
                                            {esAdmin ? 'Edición vigente:' : 'Tu edición:'}
                                        </span>
                                        <span className="font-medium">{e.nombre}</span>
                                        <EstadoDeCatalogo estado={e.estado_label} />
                                        <span className="text-(--color-texto-suave)">
                                            Inicia: {formatoFecha(e.fecha_inicio)}
                                        </span>
                                    </p>
                                ))
                            ))}
                    </div>
                )}
            </div>

            {esPrograma ? (
                <Modulos key={datos.id} modulos={datos.modulos} rol={rol} alCambiar={recargar} />
            ) : (
                <div className="superficie rounded-xl p-4 shadow-sm">
                    <InformacionDeModulo modulo={datos} grupos={datos.grupos} rol={rol} alCambiar={recargar} />
                    {datos.grupos.length === 0 && esAdmin && (
                        <p className="mt-4 text-sm text-(--color-texto-suave)">Sin grupo abierto.</p>
                    )}
                </div>
            )}
        </section>
    );
}
