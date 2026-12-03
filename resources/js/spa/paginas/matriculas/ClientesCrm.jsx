import { useEffect, useState } from 'react';
import BarraHerramientas from '../../componentes/BarraHerramientas';
import Cargador from '../../componentes/Cargador';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import Insignia from '../../componentes/Insignia';
import Paginacion from '../../componentes/Paginacion';
import TablaDatos from '../../componentes/TablaDatos';
import useListado from '../../hooks/useListado';
import vacioDeLista from '../../componentes/vacioDeLista';
import { formatoFecha } from '../../lib/fechas';

export default function ClientesCrm() {
    const { filas, meta, extras, cargando, aviso, valorDe, filtrar, limpiarFiltros, irAPagina, cambiarTamano, hayFiltros, filtrarVarios } =
        useListado('/clientes-crm');

    const [busqueda, setBusqueda] = useState(valorDe('q'));

    // Depende del texto buscado y no de `valorDe`, que cambia en cada render.
    const buscado = valorDe('q');
    useEffect(() => {
        setBusqueda(buscado);
    }, [buscado]);

    const pildoras = [
        { valor: '', etiqueta: 'Todos' },
        ...(extras?.estados ?? []).map((estado) => ({ valor: estado, etiqueta: estado })),
    ];

    const columnas = [
        { etiqueta: 'Cliente' },
        { etiqueta: 'Contacto' },
        { etiqueta: 'Origen' },
        { etiqueta: 'Registro' },
        { etiqueta: 'Estado en el CRM' },
        { etiqueta: 'En el sistema' },
    ];

    return (
        <section>
            <EncabezadoPagina titulo="Clientes del CRM" />
            <p className="mb-4 text-sm text-(--color-texto-suave)">
                Personas captadas por el CRM, hayan comprado o no. Sus datos se corrigen en el CRM.
            </p>

            <BarraHerramientas
                sugerir={{ ruta: '/clientes-crm', de: (c) => ({ titulo: c.nombre, detalle: c.email, buscar: c.email }) }}
                orden={{ valorDe, filtrarVarios }}
                pildoras={pildoras}
                pildoraActiva={valorDe('estado')}
                alSeleccionarPildora={(val) => filtrar('estado', val)}
                busqueda={busqueda}
                placeholder="Buscar por nombre, correo o documento…"
                alCambiarBusqueda={(val) => {
                    setBusqueda(val);
                }}
                alBuscar={(val) => filtrar('q', val)}
                alLimpiarBusqueda={() => {
                    setBusqueda('');
                    limpiarFiltros();
                }}
            />

            {aviso && (
                <p role="alert" className="superficie mb-4 border-(--color-error) p-3 text-sm text-(--color-error)">
                    {aviso}
                </p>
            )}

            {cargando && <Cargador texto="Cargando" />}

            <TablaDatos
                caption="Listado de clientes del CRM"
                columnas={columnas}
                vacio={!cargando && filas.length === 0}
                vacioIcono="usuarios"
                {...vacioDeLista({
                    filtrado: hayFiltros,
                    quitar: limpiarFiltros,
                    titulo: 'Todavía no hay clientes del CRM',
                    descripcion: 'Los registra el CRM: aparecen aquí cuando los envía.',
                })}
            >
                {filas.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-(--color-superficie-2)/60">
                        <td className="px-6 py-4">
                            <p className="text-sm font-semibold">{c.nombre}</p>
                            <p className="text-xs text-(--color-texto-suave)">
                                {[`Doc. ${c.documento}`, c.profesion, c.ubicacion].filter(Boolean).join(' · ')}
                            </p>
                        </td>
                        <td className="px-6 py-4 text-sm">
                            <p>{c.email ?? '—'}</p>
                            <p className="text-xs text-(--color-texto-suave)">{c.telefono ?? ''}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-(--color-texto-suave)">{c.origen ?? '—'}</td>
                        <td className="px-6 py-4 text-sm text-(--color-texto-suave) whitespace-nowrap tabular-nums">
                            {c.fecha_registro ? formatoFecha(c.fecha_registro) : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm whitespace-nowrap">{c.estado}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                            {c.es_estudiante ? (
                                <Insignia tono="exito">Estudiante</Insignia>
                            ) : (
                                <span className="text-sm text-(--color-texto-suave)">Sin cuenta</span>
                            )}
                        </td>
                    </tr>
                ))}
            </TablaDatos>

            <Paginacion meta={meta} irAPagina={irAPagina} cambiarTamano={cambiarTamano} sustantivo="clientes" />
        </section>
    );
}
