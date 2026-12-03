import { useEffect, useState } from 'react';
import BuscadorDeLista from '../../componentes/BuscadorDeLista';
import { claseControl } from '../../componentes/Campo';
import Cargador from '../../componentes/Cargador';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import Insignia, { tonoEstado } from '../../componentes/Insignia';
import Paginacion from '../../componentes/Paginacion';
import TablaDatos from '../../componentes/TablaDatos';
import useListado from '../../hooks/useListado';
import vacioDeLista from '../../componentes/vacioDeLista';
import { ATAJOS_DE_FECHA, atajoAplicado, rangoDeAtajo } from '../../lib/fechas';

const EVENTOS = [
    { valor: '', etiqueta: 'Todos los eventos' },
    { valor: 'login_exitoso', etiqueta: 'Inicio de sesión' },
    { valor: 'login_fallido', etiqueta: 'Intento fallido' },
    { valor: 'logout', etiqueta: 'Cierre de sesión' },
    { valor: 'acceso_recurso', etiqueta: 'Acceso a recurso' },
];

export default function Bitacora() {
    const {
        filas,
        meta,
        cargando,
        aviso,
        valorDe,
        filtrar,
        filtrarVarios,
        limpiarFiltros,
        irAPagina, cambiarTamano,
    } = useListado('/bitacora');

    const [busqueda, setBusqueda] = useState(valorDe('q'));

    // Depende del texto buscado y no de `valorDe`, que cambia en cada render.
    const buscado = valorDe('q');
    useEffect(() => {
        setBusqueda(buscado);
    }, [buscado]);

    const desde = valorDe('desde');
    const hasta = valorDe('hasta');
    const atajo = atajoAplicado(desde, hasta);
    const hayFiltros = Boolean(valorDe('q') || valorDe('evento') || desde || hasta);
    const claseFecha = 'cursor-pointer bg-transparent py-1 text-sm text-(--color-texto) focus:outline-none';

    return (
        <section>
            <EncabezadoPagina
                titulo="Bitácora de auditoría"
                subtitulo="Registro persistente de inicios de sesión, intentos fallidos, IPs y accesos a los recursos."
            />

            <div className="superficie mb-6 flex flex-col gap-3 rounded-xl p-4 shadow-sm">
                <BuscadorDeLista
                    valor={busqueda}
                    placeholder="Recurso, IP o correo"
                    alEscribir={setBusqueda}
                    alBuscar={(texto) => filtrar('q', texto)}
                    alLimpiar={() => {
                        setBusqueda('');
                        filtrar('q', '');
                    }}
                >
                    <select
                        aria-label="Evento"
                        className={`${claseControl} min-h-9! w-auto! rounded-full! py-1! text-sm`}
                        value={valorDe('evento')}
                        onChange={(e) => filtrar('evento', e.target.value)}
                    >
                        {EVENTOS.map((e) => (
                            <option key={e.valor} value={e.valor}>
                                {e.etiqueta}
                            </option>
                        ))}
                    </select>
                </BuscadorDeLista>

                <div className="flex flex-wrap items-center gap-3 text-sm text-(--color-texto-suave)">
                    <div role="group" aria-label="Atajos de fecha" className="flex flex-wrap gap-1 rounded-full bg-(--color-superficie-2) p-1">
                        {ATAJOS_DE_FECHA.map(([dias, etiqueta]) => (
                            <button
                                key={dias}
                                type="button"
                                aria-pressed={atajo === dias}
                                // Pulsar el atajo marcado quita el rango.
                                onClick={() => filtrarVarios(atajo === dias ? { desde: '', hasta: '' } : rangoDeAtajo(dias))}
                                className={`cursor-pointer rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                                    atajo === dias
                                        ? 'bg-(--color-superficie) text-(--color-acento) shadow-sm'
                                        : 'text-(--color-texto-suave) hover:text-(--color-texto)'
                                }`}
                            >
                                {etiqueta}
                            </button>
                        ))}
                    </div>

                    {/* Las dos fechas son un solo control: un rango. */}
                    <div className="flex flex-wrap items-center gap-x-4 rounded-3xl border border-(--color-borde) px-4 py-0.5 focus-within:border-(--color-acento) focus-within:ring-2 focus-within:ring-(--color-realce)/30">
                        <label className="flex items-center gap-2">
                            Desde
                            <input
                                type="date"
                                className={claseFecha}
                                value={desde}
                                max={hasta || undefined}
                                onChange={(e) => filtrar('desde', e.target.value)}
                            />
                        </label>
                        <label className="flex items-center gap-2">
                            Hasta
                            <input
                                type="date"
                                className={claseFecha}
                                value={hasta}
                                min={desde || undefined}
                                onChange={(e) => filtrar('hasta', e.target.value)}
                            />
                        </label>
                    </div>

                    {hayFiltros && (
                        <button
                            type="button"
                            onClick={limpiarFiltros}
                            className="ml-auto cursor-pointer px-2 py-1 font-medium text-(--color-acento) hover:underline"
                        >
                            Quitar filtros
                        </button>
                    )}
                </div>
            </div>

            {aviso && (
                <p role="alert" className="superficie mb-4 border-(--color-error) p-3 text-sm text-(--color-error)">
                    {aviso}
                </p>
            )}

            {cargando && <Cargador texto="Cargando" />}

            <TablaDatos
                caption="Eventos registrados en la bitácora"
                columnas={[
                    { etiqueta: 'Fecha' },
                    { etiqueta: 'Evento' },
                    { etiqueta: 'Usuario' },
                    { etiqueta: 'Recurso' },
                    { etiqueta: 'IP' },
                ]}
                vacio={!cargando && filas.length === 0}
                vacioIcono="candado"
                {...vacioDeLista({
                    filtrado: hayFiltros,
                    quitar: limpiarFiltros,
                    titulo: 'Todavía no hay eventos',
                    descripcion: 'El sistema los anota solo; no se registran a mano.',
                })}
            >
                {filas.map((fila) => (
                    <tr key={fila.id} className="transition-colors hover:bg-(--color-superficie-2)/60">
                        <td className="px-6 py-4 text-sm whitespace-nowrap tabular-nums">{fila.fecha}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                            <Insignia tono={tonoEstado(fila.evento)}>{fila.evento_label}</Insignia>
                        </td>
                        <td className="px-6 py-4 text-sm">{fila.usuario}</td>
                        <td className="px-6 py-4 text-xs break-all text-(--color-texto-suave)">{fila.recurso}</td>
                        <td className="px-6 py-4 text-sm whitespace-nowrap tabular-nums">{fila.ip}</td>
                    </tr>
                ))}
            </TablaDatos>

            <Paginacion meta={meta} irAPagina={irAPagina} cambiarTamano={cambiarTamano} sustantivo="eventos" />
        </section>
    );
}
