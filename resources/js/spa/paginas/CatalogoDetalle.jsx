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

function InformacionDeModulo({ modulo, grupos, rol }) {
    const vacio = !modulo.descripcion && !modulo.prerrequisito && !modulo.pdf_temario_url && grupos.length === 0;

    return (
        <div className="space-y-4">
            {modulo.descripcion && <p className="text-sm leading-relaxed">{modulo.descripcion}</p>}
            {modulo.prerrequisito && (
                <dl>
                    <Dato rotulo="Prerrequisito">{modulo.prerrequisito}</Dato>
                </dl>
            )}
            {modulo.pdf_temario_url && (
                <a
                    href={modulo.pdf_temario_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-(--color-acento) hover:underline"
                >
                    <Icono nombre="documento" className="h-4 w-4" />
                    Temario PDF
                </a>
            )}
            {grupos.map((g) => (
                <GrupoDelModulo key={g.id} grupo={g} rol={rol} />
            ))}
            {vacio && <p className="text-sm text-(--color-texto-suave)">Sin más información registrada.</p>}
        </div>
    );
}

function Modulos({ modulos, rol }) {
    const verbo = rol === 'docente' ? 'Dictas' : 'Cursas';

    return (
        <section aria-labelledby="titulo-modulos">
            <h2 id="titulo-modulos" className="mb-3 text-xl font-bold">
                Módulos
            </h2>
            {modulos.length === 0 ? (
                <p className="superficie rounded-xl p-6 text-sm text-(--color-texto-suave) shadow-sm">
                    Sin módulos abiertos por ahora.
                </p>
            ) : (
                <div className="superficie divide-y divide-(--color-borde) overflow-hidden rounded-xl shadow-sm">
                    {modulos.map((m, indice) => (
                        <details key={m.id} className="group">
                            <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 transition-colors select-none hover:bg-(--color-superficie-2)/60 [&::-webkit-details-marker]:hidden">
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
                            <div className="border-t border-(--color-borde) px-5 py-4">
                                <InformacionDeModulo modulo={m} grupos={m.grupos ?? []} rol={rol} />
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

    useEffect(() => {
        let vigente = true;
        setDatos(null);
        setAviso(null);

        cliente
            .get(`/catalogo-publico/${tipo === 'programa' ? 'programas' : 'modulos'}/${id}`)
            .then(({ data }) => vigente && setDatos(data))
            .catch((e) => vigente && setAviso(e.message));

        return () => {
            vigente = false;
        };
    }, [tipo, id]);

    const volver = (
        <div className="mb-4">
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
            <section>
                {volver}
                {aviso ? <AvisoError>{aviso}</AvisoError> : <Cargador texto="Cargando" />}
            </section>
        );
    }

    const esPrograma = tipo === 'programa';
    const ediciones = datos.ediciones ?? [];

    return (
        <section>
            {volver}

            <div className="superficie mb-8 overflow-hidden rounded-xl shadow-sm">
                <PortadaCatalogo id={datos.id} imagen={datos.imagen_portada_url} className="h-28" />
                <div className="p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <span className="font-mono text-xs font-bold text-(--color-acento)">
                                {datos.codigo}
                                {datos.version ? ` · v${datos.version}` : ''}
                            </span>
                            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{datos.nombre}</h1>
                            <div className="mt-2">
                                <EstadoDeCatalogo pendientePago={datos.pendiente_pago} />
                            </div>
                        </div>
                        {esAdmin && (
                            <div className="flex flex-wrap gap-2">
                                {esPrograma ? (
                                    <>
                                        <Link to={`/cohortes/nueva?programa_id=${datos.id}`} className="btn btn-primario">
                                            <Icono nombre="mas" className="h-4 w-4" />
                                            Nueva edición
                                        </Link>
                                        <Link to={`/programas/${datos.id}/ver`} className="btn btn-secundario">
                                            Gestionar
                                        </Link>
                                    </>
                                ) : (
                                    <Link to={`/grupos/nuevo?modulo_id=${datos.id}`} className="btn btn-primario">
                                        <Icono nombre="mas" className="h-4 w-4" />
                                        Aperturar grupo
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>

                    {esPrograma && (
                        <>
                            {datos.descripcion && <p className="mt-4 text-sm leading-relaxed">{datos.descripcion}</p>}
                            <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
                                <Dato rotulo="Precio">{datos.precio != null && bolivianos(datos.precio)}</Dato>
                                <Dato rotulo="Certificación">{datos.certificado}</Dato>
                                <Dato rotulo="Duración">
                                    {datos.duracion_total_horas > 0 && `${datos.duracion_total_horas} horas`}
                                </Dato>
                                <Dato rotulo={esAdmin ? 'Ediciones vigentes' : 'Tu edición'} className="sm:col-span-3">
                                    {ediciones.length === 0
                                        ? esAdmin
                                            ? 'Sin edición vigente'
                                            : 'Sin edición asignada'
                                        : ediciones.map((e) => (
                                              <span key={e.id} className="mb-1.5 flex flex-wrap items-center gap-2">
                                                  <span className="font-medium">{e.nombre}</span>
                                                  <EstadoDeCatalogo estado={e.estado_label} />
                                                  <span className="text-(--color-texto-suave)">
                                                      Inicia: {formatoFecha(e.fecha_inicio)}
                                                  </span>
                                              </span>
                                          ))}
                                </Dato>
                            </dl>
                        </>
                    )}

                    {!esPrograma && datos.duracion_horas > 0 && (
                        <p className="mt-3 text-sm text-(--color-texto-suave)">Duración: {datos.duracion_horas} horas</p>
                    )}
                </div>
            </div>

            {esPrograma ? (
                <Modulos key={datos.id} modulos={datos.modulos} rol={rol} />
            ) : (
                <div className="superficie rounded-xl p-6 shadow-sm">
                    <InformacionDeModulo modulo={datos} grupos={datos.grupos} rol={rol} />
                    {datos.grupos.length === 0 && esAdmin && (
                        <p className="mt-4 text-sm text-(--color-texto-suave)">Sin grupo abierto.</p>
                    )}
                </div>
            )}
        </section>
    );
}
