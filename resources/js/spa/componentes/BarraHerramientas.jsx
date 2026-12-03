import BuscadorDeLista from './BuscadorDeLista';
import GrupoDeFiltro from './GrupoDeFiltro';
import SelectorOrden from './SelectorOrden';

export default function BarraHerramientas({
    pildoras = [],
    pildoraActiva = '',
    alSeleccionarPildora,
    etiquetaPildoras = 'Estado',
    grupos = [],
    orden = null,
    busqueda = '',
    alCambiarBusqueda,
    alBuscar,
    alLimpiarBusqueda,
    placeholder = 'Buscar…',
    sugerir = null,
}) {
    const hayFiltros = pildoras.length > 0 || grupos.length > 0 || orden;

    return (
        <div className="superficie mb-6 flex flex-col gap-4 rounded-2xl p-4 shadow-sm">
            {alCambiarBusqueda && (
                <BuscadorDeLista
                    valor={busqueda}
                    placeholder={placeholder}
                    alEscribir={alCambiarBusqueda}
                    alBuscar={(texto) => alBuscar?.(texto)}
                    alLimpiar={alLimpiarBusqueda}
                    sugerir={sugerir}
                />
            )}

            {hayFiltros && (
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-(--color-borde) pt-4">
                    {pildoras.length > 0 && (
                        <GrupoDeFiltro
                            etiqueta={etiquetaPildoras}
                            opciones={pildoras.map((p) => ({
                                etiqueta: p.etiqueta,
                                activo: typeof p.activo === 'boolean' ? p.activo : pildoraActiva === p.valor,
                                elegir: () => (p.onClick ? p.onClick() : alSeleccionarPildora?.(p.valor)),
                            }))}
                        />
                    )}
                    {grupos.map((g) => (
                        <GrupoDeFiltro
                            key={g.etiqueta}
                            etiqueta={g.etiqueta}
                            opciones={g.opciones.map(([valor, etiqueta]) => ({
                                etiqueta,
                                activo: g.valor === valor,
                                elegir: () => g.alElegir(valor),
                            }))}
                        />
                    ))}
                    {orden && (
                        <div className="ml-auto">
                            <SelectorOrden {...orden} />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
